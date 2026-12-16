/**
 * Matching and offers (P2.3) against the seeded Surat zone: eligibility, nearest first, radius
 * widening, expiry, no_mechanic, and three mechanics racing to accept (exactly one wins).
 */
import { randomUUID } from 'node:crypto';
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { setMechanicLocation } from '../src/database/geo.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';

const ADAJAN = { lat: 21.1959, lng: 72.7933 };
/** ~km north of the pickup. */
const north = (km: number) => ({ lat: ADAJAN.lat + km / 111, lng: ADAJAN.lng });
const PREFIX = '+91700000'; // test numbers +917000001xx
let seq = 100;
const phone = () => `${PREFIX}${String(seq++).padStart(4, '0')}`;

describe.skipIf(!process.env.DATABASE_URL)('matching and offers (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;
  let tyreRepair = '';
  let tyreService = '';

  const cleanup = async () => {
    const users = await prisma.user.findMany({
      where: { phone: { startsWith: PREFIX } },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    const jobs = await prisma.job.findMany({
      where: { OR: [{ customerId: { in: ids } }, { mechanicId: { in: ids } }] },
      select: { id: true },
    });
    const jobIds = jobs.map((j) => j.id);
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
    for (const t of ['mechanicSkill', 'mechanicVehicleType', 'mechanicEquipment'] as const) {
      await (prisma[t] as unknown as { deleteMany: (a: object) => Promise<unknown> }).deleteMany({
        where: { mechanicId: { in: ids } },
      });
    }
    await prisma.mechanicProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  };

  /** An online, approved, free mechanic with tyre skills for 2W at `at`; override to break eligibility. */
  const mechanic = async (
    at: { lat: number; lng: number },
    o: {
      online?: boolean;
      kyc?: string;
      skill?: boolean;
      vehicle?: 'two_w' | 'four_w';
      staleMinutes?: number;
      busy?: boolean;
      /** Plan ended a minute ago. */
      planEnded?: boolean;
    } = {},
  ) => {
    const u = await prisma.user.create({
      data: {
        role: 'mechanic',
        phone: phone(),
        phoneVerifiedAt: new Date(),
        name: 'Test Mechanic',
        mechanicProfile: {
          create: {
            kycStatus: o.kyc ?? 'approved',
            isOnline: o.online ?? true,
            activeJobId: o.busy ? randomUUID() : null,
            subscriptionActiveUntil: o.planEnded
              ? new Date(Date.now() - 60_000)
              : new Date(Date.now() + 30 * 86_400_000),
          },
        },
      },
    });
    if (o.skill !== false)
      await prisma.mechanicSkill.create({ data: { mechanicId: u.id, skillId: tyreRepair } });
    await prisma.mechanicVehicleType.create({
      data: { mechanicId: u.id, vehicleType: o.vehicle ?? 'two_w' },
    });
    await setMechanicLocation(
      prisma,
      u.id,
      at,
      new Date(Date.now() - (o.staleMinutes ?? 0) * 60_000),
    );
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: u.id, role: 'mechanic' })).accessToken}`;
    return { id: u.id, auth };
  };

  /** A customer books a 2W tyre puncture in Adajan through the API; matching starts by itself. */
  const book = async () => {
    const u = await prisma.user.create({
      data: { role: 'customer', phone: phone(), phoneVerifiedAt: new Date() },
    });
    const auth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: u.id, role: 'customer' })).accessToken}`;
    const v = await prisma.vehicle.create({
      data: {
        customerId: u.id,
        type: 'two_w',
        brand: 'Honda',
        model: 'Activa',
        plateNumber: 'GJ05MT0001',
      },
    });
    const est = await request(app.getHttpServer())
      .post('/v1/customer/estimates')
      .set('Authorization', auth)
      .send({ serviceId: tyreService, vehicleType: '2W', location: ADAJAN })
      .expect(200);
    const job = await request(app.getHttpServer())
      .post('/v1/customer/jobs')
      .set('Authorization', auth)
      .send({
        priceSnapshotId: est.body.priceSnapshotId,
        serviceId: tyreService,
        vehicleId: v.id,
        location: ADAJAN,
        address: 'Adajan test spot',
      })
      .expect(201);
    return { jobId: job.body.id as string, auth };
  };

  const until = async <T>(
    fn: () => Promise<T | null | undefined | false>,
    ms = 8000,
  ): Promise<T> => {
    const end = Date.now() + ms;
    for (;;) {
      const v = await fn();
      if (v) return v;
      if (Date.now() > end) throw new Error('Timed out waiting');
      await new Promise((r) => setTimeout(r, 150));
    }
  };
  const statusOf = async (jobId: string) =>
    (await prisma.job.findUniqueOrThrow({ where: { id: jobId } })).status;

  beforeAll(async () => {
    process.env.REDIS_URL = '';
    process.env.OFFER_TTL_SECONDS = '2';
    process.env.SEARCH_TIMEOUT_MINUTES = '0'; // these cases expect an immediate give-up
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('v1');
    await app.init();
    prisma = app.get(PrismaService);
    tokens = app.get(TokensService);
    tyreRepair = (await prisma.skill.findUniqueOrThrow({ where: { code: 'tyre_repair' } })).id;
    tyreService = (await prisma.service.findUniqueOrThrow({ where: { code: 'tyre_puncture' } })).id;
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  // Each test sets up its own mechanics: take earlier ones offline so they can't be matched.
  beforeEach(async () => {
    await prisma.mechanicProfile.updateMany({
      where: { user: { phone: { startsWith: PREFIX } } },
      data: { isOnline: false },
    });
  });

  const http = () => request(app.getHttpServer());

  it('offers to the nearest eligible mechanics; three race to accept and exactly one wins', async () => {
    const ms = [await mechanic(north(3)), await mechanic(north(1)), await mechanic(north(2))];
    const { jobId, auth } = await book();
    const offers = await until(async () => {
      const o = await prisma.jobOffer.findMany({ where: { jobId }, orderBy: { distanceM: 'asc' } });
      return o.length === 3 ? o : null;
    });
    expect(offers.map((o) => o.mechanicId)).toEqual([ms[1]!.id, ms[2]!.id, ms[0]!.id]); // nearest first
    expect(offers.every((o) => o.attempt === 1 && o.response === null)).toBe(true);
    expect(Number(offers[0]!.estEarning)).toBe(29900); // ₹199 + ₹100, no commission (subscription model)

    const current = await http()
      .get('/v1/mechanic/offers/current')
      .set('Authorization', ms[0]!.auth)
      .expect(200);
    expect(current.body).toMatchObject({
      job: { id: jobId, service: { code: 'tyre_puncture' } },
      estEarning: 29900,
    });

    const byMechanic = new Map(offers.map((o) => [o.mechanicId, o.id]));
    const results = await Promise.all(
      ms.map((m) =>
        http()
          .post(`/v1/mechanic/offers/${byMechanic.get(m.id)}/accept`)
          .set('Authorization', m.auth),
      ),
    );
    const winners = results.filter((r) => r.status === 200);
    const losers = results.filter((r) => r.status === 409);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(2);
    expect(
      losers.every(
        (r) =>
          r.body.code === 'offer_taken' ||
          r.body.code === 'offer_expired' ||
          r.body.code === 'mechanic_busy',
      ),
    ).toBe(true);

    const winnerId = winners[0]!.body.mechanic.id as string;
    const job = await prisma.job.findUniqueOrThrow({
      where: { id: jobId },
      include: { offers: true, statusEvents: { orderBy: { createdAt: 'asc' } } },
    });
    expect(job).toMatchObject({ status: 'accepted', mechanicId: winnerId });
    expect(job.acceptedAt).toBeTruthy();
    expect(
      job.offers.map((o) => (o.mechanicId === winnerId ? 'accepted' : o.response)).sort(),
    ).toEqual(['accepted', 'lost', 'lost']);
    expect(job.offers.find((o) => o.mechanicId === winnerId)?.response).toBe('accepted');
    expect(job.statusEvents.map((e) => e.toStatus)).toEqual(['searching', 'accepted']);
    const profiles = await prisma.mechanicProfile.findMany({
      where: { userId: { in: ms.map((m) => m.id) } },
    });
    expect(profiles.filter((p) => p.activeJobId === jobId).map((p) => p.userId)).toEqual([
      winnerId,
    ]);

    // the customer sees their mechanic
    const mine = await http()
      .get(`/v1/customer/jobs/${jobId}`)
      .set('Authorization', auth)
      .expect(200);
    expect(mine.body.mechanic).toMatchObject({ id: winnerId, name: 'Test Mechanic' });
    // and nobody has an open offer any more
    await http()
      .get('/v1/mechanic/offers/current')
      .set('Authorization', losers.length ? ms.find((m) => m.id !== winnerId)!.auth : '')
      .expect(200, '');
  });

  it('skips ineligible mechanics, widens to 10 km, and gives up with no_mechanic after a rejection', async () => {
    // all within 3 km but each fails one rule
    await mechanic(north(1), { online: false });
    await mechanic(north(1.2), { skill: false });
    await mechanic(north(1.4), { vehicle: 'four_w' });
    await mechanic(north(1.6), { staleMinutes: 10 });
    await mechanic(north(1.8), { kyc: 'submitted' });
    await mechanic(north(2), { busy: true });
    await mechanic(north(2.2), { planEnded: true });
    const far = await mechanic(north(8));

    const { jobId } = await book();
    const offer = await until(() => prisma.jobOffer.findFirst({ where: { jobId } }));
    expect(offer).toMatchObject({ mechanicId: far.id, attempt: 2 });
    expect(await prisma.jobOffer.count({ where: { jobId } })).toBe(1);
    expect((await prisma.job.findUniqueOrThrow({ where: { id: jobId } })).searchRadiusM).toBe(
      10000,
    );

    await http()
      .post(`/v1/mechanic/offers/${offer.id}/reject`)
      .set('Authorization', far.auth)
      .expect(204);
    await until(async () => (await statusOf(jobId)) === 'no_mechanic');
    const events = await prisma.jobStatusEvent.findMany({
      where: { jobId },
      orderBy: { createdAt: 'asc' },
    });
    expect(events.map((e) => `${e.toStatus}:${e.actorType}`)).toEqual([
      'searching:customer',
      'no_mechanic:system',
    ]);
  });

  it('expires unanswered offers after the window and widens', async () => {
    const m = await mechanic(north(1));
    const { jobId } = await book();
    const offer = await until(() =>
      prisma.jobOffer.findFirst({ where: { jobId, mechanicId: m.id } }),
    );
    expect(offer.attempt).toBe(1);
    await until(async () => (await statusOf(jobId)) === 'no_mechanic', 10_000);
    expect((await prisma.jobOffer.findUniqueOrThrow({ where: { id: offer.id } })).response).toBe(
      'expired',
    );
    // accepting after expiry is refused
    const late = await http()
      .post(`/v1/mechanic/offers/${offer.id}/accept`)
      .set('Authorization', m.auth);
    expect(late.status).toBe(409);
  });

  it('closes open offers when the customer cancels', async () => {
    const m = await mechanic(north(1));
    const { jobId, auth } = await book();
    const offer = await until(() =>
      prisma.jobOffer.findFirst({ where: { jobId, mechanicId: m.id } }),
    );
    await http()
      .post(`/v1/customer/jobs/${jobId}/cancel`)
      .set('Authorization', auth)
      .send({ reason: 'Found help nearby' })
      .expect(200);
    await until(
      async () =>
        (await prisma.jobOffer.findUniqueOrThrow({ where: { id: offer.id } })).response ===
        'expired',
    );
    await http()
      .post(`/v1/mechanic/offers/${offer.id}/accept`)
      .set('Authorization', m.auth)
      .expect(409);
  });
});
