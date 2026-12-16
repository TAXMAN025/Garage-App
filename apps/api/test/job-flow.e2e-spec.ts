/**
 * Live tracking and the job flow (P2.5): accepted → arrived (only within 200 m) → in_diagnosis
 * (customer's start code), with the mechanic's position streamed to the customer's job room.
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
const north = (m: number) => ({ lat: ADAJAN.lat + m / 111_000, lng: ADAJAN.lng });
const PREFIX = '+91730000'; // test numbers +917300000xxx (100+)
let seq = 100;
const phone = () => `${PREFIX}${String(seq++).padStart(4, '0')}`;
// Smallest valid JPEG header bytes are enough for the local storage driver.
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);

describe.skipIf(!process.env.DATABASE_URL)('job flow and live tracking (e2e)', () => {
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
    await prisma.jobMedia.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.jobLocationTrail.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.mechanicProfile.updateMany({
      where: { userId: { in: ids } },
      data: { activeJobId: null },
    });
    await prisma.job.deleteMany({ where: { id: { in: jobIds } } });
    await prisma.vehicle.deleteMany({ where: { customerId: { in: ids } } });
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
  const http = () => request(app.getHttpServer());

  const connect = (token: string) =>
    new Promise<Socket>((resolve, reject) => {
      const s = io(url, { auth: { token }, transports: ['websocket'], reconnection: false });
      sockets.push(s);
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

  beforeAll(async () => {
    process.env.REDIS_URL = '';
    process.env.OFFER_TTL_SECONDS = '30';
    process.env.LOCATION_PERSIST_SECONDS = '1';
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
    // Other suites' mechanics must not take this job.
    await prisma.mechanicProfile.updateMany({
      where: { isOnline: true },
      data: { isOnline: false },
    });
  });

  afterEach(() => {
    for (const s of sockets.splice(0)) s.disconnect();
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('runs searching → accepted → arrived → in_diagnosis with live tracking and the start code', async () => {
    // Mechanic: approved, online ~1 km north of the pickup.
    const m = await prisma.user.create({
      data: {
        role: 'mechanic',
        phone: phone(),
        phoneVerifiedAt: new Date(),
        name: 'Flow Mechanic',
        mechanicProfile: {
          create: {
            kycStatus: 'approved',
            subscriptionActiveUntil: new Date(Date.now() + 30 * 86_400_000),
          },
        },
      },
    });
    await prisma.mechanicSkill.create({ data: { mechanicId: m.id, skillId: tyreRepair } });
    await prisma.mechanicVehicleType.create({ data: { mechanicId: m.id, vehicleType: 'two_w' } });
    const mTok = await bearer(m.id, 'mechanic');
    const mAuth = `Bearer ${mTok}`;
    const ms = await connect(mTok);
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', mAuth)
      .send({ online: true, location: north(1000) })
      .expect(200);

    // Customer books.
    const c = await prisma.user.create({
      data: { role: 'customer', phone: phone(), phoneVerifiedAt: new Date() },
    });
    const cTok = await bearer(c.id, 'customer');
    const cAuth = `Bearer ${cTok}`;
    const v = await prisma.vehicle.create({
      data: {
        customerId: c.id,
        type: 'two_w',
        brand: 'Honda',
        model: 'Activa',
        plateNumber: 'GJ05FL0001',
      },
    });
    const est = await http()
      .post('/v1/customer/estimates')
      .set('Authorization', cAuth)
      .send({ serviceId: tyreService, vehicleType: '2W', location: ADAJAN })
      .expect(200);
    const offerP = next<{ id: string }>(ms, 'job:offer');
    const created = await http()
      .post('/v1/customer/jobs')
      .set('Authorization', cAuth)
      .send({
        priceSnapshotId: est.body.priceSnapshotId,
        serviceId: tyreService,
        vehicleId: v.id,
        location: ADAJAN,
        address: 'Adajan flow test',
      })
      .expect(201);
    const jobId = created.body.id as string;
    expect(created.body.startOtp).toBeNull(); // not while searching

    // Mechanic has no current job yet; accepts the offer.
    const none = await http()
      .get('/v1/mechanic/jobs/active')
      .set('Authorization', mAuth)
      .expect(200);
    expect(none.body).toEqual({});
    const offer = await offerP;
    const cs = await connect(cTok);
    const statusP = next<{ to: string }>(cs, 'job:status');
    await http()
      .post(`/v1/mechanic/offers/${offer.id}/accept`)
      .set('Authorization', mAuth)
      .expect(200);
    expect((await statusP).to).toBe('accepted');

    // Customer: start code and the mechanic's position, distance and ETA.
    const seen = await http()
      .get(`/v1/customer/jobs/${jobId}`)
      .set('Authorization', cAuth)
      .expect(200);
    expect(seen.body.status).toBe('accepted');
    expect(seen.body.startOtp).toMatch(/^\d{4}$/);
    expect(seen.body.distanceM).toBeGreaterThan(900);
    expect(seen.body.distanceM).toBeLessThan(1100);
    expect(seen.body.etaMinutes).toBe(4);
    expect(seen.body.mechanicLocation.lat).toBeCloseTo(north(1000).lat, 5);
    const code = seen.body.startOtp as string;

    // The mechanic's view never has the code.
    const mine = await http()
      .get('/v1/mechanic/jobs/active')
      .set('Authorization', mAuth)
      .expect(200);
    expect(mine.body).toMatchObject({ id: jobId, status: 'accepted', startOtp: null });

    // Job rooms: strangers can't join; the customer gets live positions.
    const strangerUser = await prisma.user.create({ data: { role: 'customer', phone: phone() } });
    const stranger = await connect(await bearer(strangerUser.id, 'customer'));
    expect(await stranger.emitWithAck('job:subscribe', { jobId })).toEqual({ ok: false });
    expect(await cs.emitWithAck('job:subscribe', { jobId })).toEqual({ ok: true });
    const locP = next<{ jobId: string; distanceM: number; etaMinutes: number }>(
      cs,
      'job:mechanic_location',
    );
    expect(await ms.emitWithAck('mechanic:location', { ...north(600), heading: 180 })).toEqual({
      ok: true,
    });
    expect(await locP).toMatchObject({ jobId, etaMinutes: 2 });

    // Too far to arrive.
    const far = await http()
      .post(`/v1/mechanic/jobs/${jobId}/arrived`)
      .set('Authorization', mAuth)
      .expect(409);
    expect(far.body).toMatchObject({ code: 'too_far' });
    expect(far.body.distanceM).toBeGreaterThan(500);

    // Within 200 m: arrived. Positions stop going to the customer.
    await new Promise((r) => setTimeout(r, 1100)); // next fix is a Postgres copy (trail)
    expect(await ms.emitWithAck('mechanic:location', north(120))).toEqual({ ok: true });
    const arrived = await http()
      .post(`/v1/mechanic/jobs/${jobId}/arrived`)
      .set('Authorization', mAuth)
      .expect(200);
    expect(arrived.body.status).toBe('arrived');
    expect(await prisma.jobLocationTrail.count({ where: { jobId } })).toBeGreaterThan(0);
    const stillCode = await http()
      .get(`/v1/customer/jobs/${jobId}`)
      .set('Authorization', cAuth)
      .expect(200);
    expect(stillCode.body.startOtp).toBe(code);

    // Wrong code, then the right one.
    const wrong = code === '0000' ? '1111' : '0000';
    const bad = await http()
      .post(`/v1/mechanic/jobs/${jobId}/start`)
      .set('Authorization', mAuth)
      .send({ code: wrong })
      .expect(400);
    expect(bad.body).toMatchObject({ code: 'wrong_code', triesLeft: 4 });
    const started = await http()
      .post(`/v1/mechanic/jobs/${jobId}/start`)
      .set('Authorization', mAuth)
      .send({ code })
      .expect(200);
    expect(started.body.status).toBe('in_diagnosis');
    const after = await http()
      .get(`/v1/customer/jobs/${jobId}`)
      .set('Authorization', cAuth)
      .expect(200);
    expect(after.body.startOtp).toBeNull();
    expect(after.body.events.map((e: { to: string }) => e.to)).toEqual([
      'searching',
      'accepted',
      'arrived',
      'in_diagnosis',
    ]);

    // Diagnosis notes and a photo.
    const up = await http()
      .post(`/v1/mechanic/jobs/${jobId}/uploads`)
      .set('Authorization', mAuth)
      .send({ contentType: 'image/jpeg' })
      .expect(200);
    const u = new URL(up.body.url);
    await http()
      .put(`${u.pathname}${u.search}`)
      .set('Content-Type', 'image/jpeg')
      .send(JPEG)
      .expect(200);
    await http()
      .put(`/v1/mechanic/jobs/${jobId}/diagnosis`)
      .set('Authorization', mAuth)
      .send({
        notes: 'Tube torn near the valve',
        media: [{ fileKey: 'job-media/someone-else/x.jpg' }],
      })
      .expect(403);
    const diag = await http()
      .put(`/v1/mechanic/jobs/${jobId}/diagnosis`)
      .set('Authorization', mAuth)
      .send({ notes: 'Tube torn near the valve', media: [{ fileKey: up.body.key }] })
      .expect(200);
    expect(diag.body.diagnosisNotes).toBe('Tube torn near the valve');
    expect(await prisma.jobMedia.count({ where: { jobId, kind: 'diagnosis_photo' } })).toBe(1);

    // Clean finish for the next suite.
    await http()
      .post(`/v1/customer/jobs/${jobId}/cancel`)
      .set('Authorization', cAuth)
      .send({ reason: 'test over' })
      .expect(200);
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', mAuth)
      .send({ online: false })
      .expect(200);
  });

  it('locks the start code after five wrong tries', async () => {
    const m = await prisma.user.create({
      data: {
        role: 'mechanic',
        phone: phone(),
        phoneVerifiedAt: new Date(),
        mechanicProfile: {
          create: {
            kycStatus: 'approved',
            subscriptionActiveUntil: new Date(Date.now() + 30 * 86_400_000),
          },
        },
      },
    });
    await prisma.mechanicSkill.create({ data: { mechanicId: m.id, skillId: tyreRepair } });
    await prisma.mechanicVehicleType.create({ data: { mechanicId: m.id, vehicleType: 'two_w' } });
    const mAuth = `Bearer ${await bearer(m.id, 'mechanic')}`;
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', mAuth)
      .send({ online: true, location: north(50) })
      .expect(200);
    const c = await prisma.user.create({
      data: { role: 'customer', phone: phone(), phoneVerifiedAt: new Date() },
    });
    const cAuth = `Bearer ${await bearer(c.id, 'customer')}`;
    const v = await prisma.vehicle.create({
      data: {
        customerId: c.id,
        type: 'two_w',
        brand: 'TVS',
        model: 'Jupiter',
        plateNumber: 'GJ05FL0002',
      },
    });
    const est = await http()
      .post('/v1/customer/estimates')
      .set('Authorization', cAuth)
      .send({ serviceId: tyreService, vehicleType: '2W', location: ADAJAN })
      .expect(200);
    const job = await http()
      .post('/v1/customer/jobs')
      .set('Authorization', cAuth)
      .send({
        priceSnapshotId: est.body.priceSnapshotId,
        serviceId: tyreService,
        vehicleId: v.id,
        location: ADAJAN,
        address: 'Lock test',
      })
      .expect(201);
    const jobId = job.body.id as string;
    let offerId = '';
    for (let i = 0; i < 40 && !offerId; i++) {
      const o = await http().get('/v1/mechanic/offers/current').set('Authorization', mAuth);
      offerId = (o.body as { id?: string }).id ?? '';
      if (!offerId) await new Promise((r) => setTimeout(r, 150));
    }
    await http()
      .post(`/v1/mechanic/offers/${offerId}/accept`)
      .set('Authorization', mAuth)
      .expect(200);
    await http().post(`/v1/mechanic/jobs/${jobId}/arrived`).set('Authorization', mAuth).expect(200);
    const code = (await http().get(`/v1/customer/jobs/${jobId}`).set('Authorization', cAuth)).body
      .startOtp as string;
    const wrong = code === '0000' ? '1111' : '0000';
    for (let i = 0; i < 5; i++)
      await http()
        .post(`/v1/mechanic/jobs/${jobId}/start`)
        .set('Authorization', mAuth)
        .send({ code: wrong })
        .expect(400);
    // Locked: even the right code waits.
    await http()
      .post(`/v1/mechanic/jobs/${jobId}/start`)
      .set('Authorization', mAuth)
      .send({ code })
      .expect(429);
    await http()
      .post(`/v1/customer/jobs/${jobId}/cancel`)
      .set('Authorization', cAuth)
      .send({ reason: 'test over' })
      .expect(200);
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', mAuth)
      .send({ online: false })
      .expect(200);
  });
});
