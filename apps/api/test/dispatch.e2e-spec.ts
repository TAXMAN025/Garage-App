/**
 * Mechanic availability, live location and the Socket.io gateway (P2.4): going online needs KYC
 * approval, fixes are dropped while offline, sockets authenticate with the access token, and an
 * offer reaches the mechanic over the socket the moment a customer books.
 */
import type { AddressInfo } from 'node:net';
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';

const ADAJAN = { lat: 21.1959, lng: 72.7933 };
const NEAR = { lat: ADAJAN.lat + 0.5 / 111, lng: ADAJAN.lng }; // ~500 m north
const PREFIX = '+91710000'; // test numbers +917100000xxx
let seq = 100;
const phone = () => `${PREFIX}${String(seq++).padStart(4, '0')}`;

describe.skipIf(!process.env.DATABASE_URL)('availability, location and sockets (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;
  let url = '';
  let tyreRepair = '';
  let tyreService = '';
  const sockets: Socket[] = [];

  const cleanup = async () => {
    const ids = (
      await prisma.user.findMany({ where: { phone: { startsWith: PREFIX } }, select: { id: true } })
    ).map((u) => u.id);
    const jobIds = (
      await prisma.job.findMany({
        where: { OR: [{ customerId: { in: ids } }, { mechanicId: { in: ids } }] },
        select: { id: true },
      })
    ).map((j) => j.id);
    await prisma.jobOffer.deleteMany({
      where: { OR: [{ jobId: { in: jobIds } }, { mechanicId: { in: ids } }] },
    });
    await prisma.jobStatusEvent.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.mechanicProfile.updateMany({
      where: { userId: { in: ids } },
      data: { activeJobId: null },
    });
    await prisma.job.deleteMany({ where: { id: { in: jobIds } } });
    await prisma.vehicle.deleteMany({ where: { customerId: { in: ids } } });
    await prisma.userDevice.deleteMany({ where: { userId: { in: ids } } });
    for (const t of ['mechanicSkill', 'mechanicVehicleType'] as const) {
      await (prisma[t] as unknown as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({
        where: { mechanicId: { in: ids } },
      });
    }
    await prisma.mechanicProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  const bearer = async (sub: string, role: 'customer' | 'mechanic') =>
    (await tokens.issueForLogin({ typ: 'user', sub, role })).accessToken;

  /** An offline mechanic with tyre skills for 2W. */
  const mechanic = async (kyc = 'approved') => {
    const u = await prisma.user.create({
      data: {
        role: 'mechanic',
        phone: phone(),
        phoneVerifiedAt: new Date(),
        name: 'Socket Mechanic',
        mechanicProfile: {
          create: {
            kycStatus: kyc,
            isOnline: false,
            subscriptionActiveUntil: new Date(Date.now() + 30 * 86_400_000),
          },
        },
      },
    });
    await prisma.mechanicSkill.create({ data: { mechanicId: u.id, skillId: tyreRepair } });
    await prisma.mechanicVehicleType.create({ data: { mechanicId: u.id, vehicleType: 'two_w' } });
    const token = await bearer(u.id, 'mechanic');
    return { id: u.id, token, auth: `Bearer ${token}` };
  };

  const connect = (token: string) =>
    new Promise<Socket>((resolve, reject) => {
      const s = io(url, { auth: { token }, transports: ['websocket'], reconnection: false });
      sockets.push(s);
      s.once('auth_error', () => reject(new Error('auth_error')));
      // The server joins the room after verifying the token; give it a beat after 'connect'.
      s.once('connect', () => setTimeout(() => resolve(s), 150));
      s.once('connect_error', reject);
    });

  const next = <T>(s: Socket, event: string, ms = 8000) =>
    new Promise<T>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`No ${event}`)), ms);
      s.once(event, (v: T) => {
        clearTimeout(t);
        resolve(v);
      });
    });

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.REDIS_URL = '';
    process.env.OFFER_TTL_SECONDS = '20';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('v1');
    await app.listen(0);
    url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    prisma = app.get(PrismaService);
    tokens = app.get(TokensService);
    tyreRepair = (await prisma.skill.findUniqueOrThrow({ where: { code: 'tyre_repair' } })).id;
    tyreService = (await prisma.service.findUniqueOrThrow({ where: { code: 'tyre_puncture' } })).id;
    await cleanup();
  });

  afterEach(() => {
    for (const s of sockets.splice(0)) s.disconnect();
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('goes online only once approved; location over HTTP is refused while offline', async () => {
    const pending = await mechanic('submitted');
    const r = await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', pending.auth)
      .send({ online: true })
      .expect(403);
    expect(r.body.code).toBe('kyc_not_approved');

    const m = await mechanic();
    await http().post('/v1/mechanic/location').set('Authorization', m.auth).send(NEAR).expect(409);
    const on = await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', m.auth)
      .send({ online: true, location: NEAR })
      .expect(200);
    expect(on.body.online).toBe(true);
    expect(on.body.locationUpdatedAt).not.toBeNull();
    await http()
      .post('/v1/mechanic/location')
      .set('Authorization', m.auth)
      .send({ ...NEAR, accuracyM: 8, heading: 90, speedMps: 0 })
      .expect(204);
    // Bad fixes and customers are refused.
    await http()
      .post('/v1/mechanic/location')
      .set('Authorization', m.auth)
      .send({ lat: 200, lng: 0 })
      .expect(400);
    const c = await prisma.user.create({ data: { role: 'customer', phone: phone() } });
    await http()
      .post('/v1/mechanic/location')
      .set('Authorization', `Bearer ${await bearer(c.id, 'customer')}`)
      .send(NEAR)
      .expect(403);

    const off = await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', m.auth)
      .send({ online: false })
      .expect(200);
    expect(off.body.online).toBe(false);
    await http().post('/v1/mechanic/location').set('Authorization', m.auth).send(NEAR).expect(409);
    const got = await http()
      .get('/v1/mechanic/availability')
      .set('Authorization', m.auth)
      .expect(200);
    expect(got.body.online).toBe(false);
  });

  it('authenticates sockets and acks mechanic:location only while online', async () => {
    await expect(connect('not-a-token')).rejects.toThrow();
    const m = await mechanic();
    const s = await connect(m.token);
    expect(await s.emitWithAck('mechanic:location', NEAR)).toEqual({
      ok: false,
      error: 'not_online',
    });
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', m.auth)
      .send({ online: true })
      .expect(200);
    expect(await s.emitWithAck('mechanic:location', NEAR)).toEqual({ ok: true });
    expect(await s.emitWithAck('mechanic:location', { lat: 'x' })).toEqual({
      ok: false,
      error: 'invalid',
    });
    const p = await prisma.mechanicProfile.findUniqueOrThrow({ where: { userId: m.id } });
    expect(p.locationUpdatedAt).not.toBeNull();

    const c = await prisma.user.create({ data: { role: 'customer', phone: phone() } });
    const cs = await connect(await bearer(c.id, 'customer'));
    expect(await cs.emitWithAck('mechanic:location', NEAR)).toEqual({
      ok: false,
      error: 'forbidden',
    });
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', m.auth)
      .send({ online: false })
      .expect(200);
  });

  it('delivers job:offer over the socket on booking, and job:offer_closed + job:status on cancel', async () => {
    // Nobody else near this test's pickup should win the offer slots: take other test mechanics offline.
    const m = await mechanic();
    const ms = await connect(m.token);
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', m.auth)
      .send({ online: true, location: NEAR })
      .expect(200);

    const c = await prisma.user.create({
      data: { role: 'customer', phone: phone(), phoneVerifiedAt: new Date() },
    });
    const cAuth = `Bearer ${await bearer(c.id, 'customer')}`;
    const cs = await connect(await bearer(c.id, 'customer'));
    const v = await prisma.vehicle.create({
      data: {
        customerId: c.id,
        type: 'two_w',
        brand: 'Honda',
        model: 'Activa',
        plateNumber: 'GJ05SK0001',
      },
    });
    const est = await http()
      .post('/v1/customer/estimates')
      .set('Authorization', cAuth)
      .send({ serviceId: tyreService, vehicleType: '2W', location: ADAJAN })
      .expect(200);
    const offerP = next<{
      id: string;
      job: { id: string };
      photoUrls: string[];
      distanceM: number;
    }>(ms, 'job:offer');
    const job = await http()
      .post('/v1/customer/jobs')
      .set('Authorization', cAuth)
      .send({
        priceSnapshotId: est.body.priceSnapshotId,
        serviceId: tyreService,
        vehicleId: v.id,
        location: ADAJAN,
        address: 'Adajan socket test',
      })
      .expect(201);
    const offer = await offerP;
    expect(offer.job.id).toBe(job.body.id);
    expect(offer.photoUrls).toEqual([]);
    expect(offer.distanceM).toBeGreaterThan(300);
    expect(offer.distanceM).toBeLessThan(800);

    const closedP = next<{ offerId: string; reason: string }>(ms, 'job:offer_closed');
    const statusP = next<{ jobId: string; to: string }>(cs, 'job:status');
    await http()
      .post(`/v1/customer/jobs/${job.body.id as string}/cancel`)
      .set('Authorization', cAuth)
      .send({ reason: 'Fixed it myself' })
      .expect(200);
    expect(await closedP).toMatchObject({ offerId: offer.id, reason: 'cancelled' });
    expect(await statusP).toMatchObject({ jobId: job.body.id, to: 'cancelled' });
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', m.auth)
      .send({ online: false })
      .expect(200);
  });

  it('registers and removes FCM device tokens', async () => {
    const m = await mechanic();
    const fcmToken = `test-fcm-token-${m.id}`;
    await http()
      .post('/v1/me/devices')
      .set('Authorization', m.auth)
      .send({ fcmToken, platform: 'android', appVersion: '0.0.1' })
      .expect(204);
    expect(await prisma.userDevice.count({ where: { userId: m.id } })).toBe(1);
    await http()
      .delete(`/v1/me/devices/${encodeURIComponent(fcmToken)}`)
      .set('Authorization', m.auth)
      .expect(204);
    expect(await prisma.userDevice.count({ where: { userId: m.id } })).toBe(0);
  });
});
