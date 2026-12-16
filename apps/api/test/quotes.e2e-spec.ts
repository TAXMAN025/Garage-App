/**
 * Revised quotes and escalation (P3.1): approve → in_progress with final_amount; reject →
 * in_diagnosis, then re-quote or close with the visit fee only; versioned quotes with one approved
 * per job; escalate → child towing job (parent_job_id) in searching.
 */
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';

const ADAJAN = { lat: 21.1959, lng: 72.7933 };
const NEAR = { lat: ADAJAN.lat + 50 / 111_000, lng: ADAJAN.lng };
const PREFIX = '+91740000'; // test numbers +917400000xxx
let seq = 100;
const phone = () => `${PREFIX}${String(seq++).padStart(4, '0')}`;

describe.skipIf(!process.env.DATABASE_URL)('quotes and escalation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;
  let tyreRepair = '';
  let tyreService = '';

  const cleanup = async () => {
    const ids = (
      await prisma.user.findMany({ where: { phone: { startsWith: PREFIX } }, select: { id: true } })
    ).map((u) => u.id);
    const jobs = await prisma.job.findMany({
      where: { OR: [{ customerId: { in: ids } }, { mechanicId: { in: ids } }] },
      select: { id: true, parentJobId: true },
    });
    const jobIds = jobs.map((j) => j.id);
    await prisma.jobOffer.deleteMany({
      where: { OR: [{ jobId: { in: jobIds } }, { mechanicId: { in: ids } }] },
    });
    await prisma.jobStatusEvent.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.quoteItem.deleteMany({ where: { quote: { jobId: { in: jobIds } } } });
    await prisma.quote.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.jobMedia.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.jobLocationTrail.deleteMany({ where: { jobId: { in: jobIds } } });
    await prisma.mechanicProfile.updateMany({
      where: { userId: { in: ids } },
      data: { activeJobId: null },
    });
    // Children first (parent_job_id).
    await prisma.job.deleteMany({ where: { id: { in: jobIds }, parentJobId: { not: null } } });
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
    `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub, role })).accessToken}`;
  const http = () => request(app.getHttpServer());

  /** A job in in_diagnosis with saved notes, plus both parties' auth. */
  const diagnosing = async () => {
    const m = await prisma.user.create({
      data: {
        role: 'mechanic',
        phone: phone(),
        phoneVerifiedAt: new Date(),
        name: 'Quote Mechanic',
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
    const mAuth = await bearer(m.id, 'mechanic');
    await http()
      .put('/v1/mechanic/availability')
      .set('Authorization', mAuth)
      .send({ online: true, location: NEAR })
      .expect(200);
    const c = await prisma.user.create({
      data: { role: 'customer', phone: phone(), phoneVerifiedAt: new Date() },
    });
    const cAuth = await bearer(c.id, 'customer');
    const v = await prisma.vehicle.create({
      data: {
        customerId: c.id,
        type: 'two_w',
        brand: 'Honda',
        model: 'Activa',
        plateNumber: `GJ05QT${String(seq).padStart(4, '0')}`,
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
        address: 'Quote test',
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
    await http()
      .post(`/v1/mechanic/jobs/${jobId}/start`)
      .set('Authorization', mAuth)
      .send({ code })
      .expect(200);
    return { jobId, mId: m.id, mAuth, cAuth, visitFee: Number(est.body.visitFee) };
  };

  const saveDiagnosis = (jobId: string, mAuth: string) =>
    http()
      .put(`/v1/mechanic/jobs/${jobId}/diagnosis`)
      .set('Authorization', mAuth)
      .send({ notes: 'Tube torn near the valve', media: [] })
      .expect(200);

  const quote = (jobId: string, mAuth: string, labour = 15000) =>
    http()
      .post(`/v1/mechanic/jobs/${jobId}/quotes`)
      .set('Authorization', mAuth)
      .send({ labour, parts: [{ description: 'Tube 90/100-10', quantity: 1, unitPrice: 28000 }] });

  const status = async (jobId: string) =>
    (await prisma.job.findUniqueOrThrow({ where: { id: jobId } })).status;

  beforeAll(async () => {
    process.env.REDIS_URL = '';
    process.env.OFFER_TTL_SECONDS = '30';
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

  // Each test's mechanic must be the only one near the pickup.
  beforeEach(async () => {
    await prisma.mechanicProfile.updateMany({
      where: { isOnline: true },
      data: { isOnline: false },
    });
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('approve: quote v2 with the booking visit fee → quote_pending → in_progress with final amount', async () => {
    const { jobId, mAuth, cAuth, visitFee } = await diagnosing();
    // Diagnosis first.
    expect((await quote(jobId, mAuth)).status).toBe(400);
    await saveDiagnosis(jobId, mAuth);
    // Surcharges must come from the booking.
    await http()
      .post(`/v1/mechanic/jobs/${jobId}/quotes`)
      .set('Authorization', mAuth)
      .send({
        labour: 0,
        surcharges: [{ id: '0190a000-0000-7000-8000-000000000001', amount: 100 }],
      })
      .expect(400);

    const sent = await quote(jobId, mAuth);
    expect(sent.status).toBe(201);
    expect(sent.body).toMatchObject({
      version: 2,
      status: 'sent',
      diagnosisNotes: 'Tube torn near the valve',
    });
    expect(sent.body.items[0]).toMatchObject({ itemType: 'visit_fee', amount: visitFee });
    expect(sent.body.total).toBe(visitFee + 15000 + 28000);
    expect(await status(jobId)).toBe('quote_pending');

    // Both sides see it; strangers don't.
    const seen = await http()
      .get(`/v1/customer/jobs/${jobId}/quotes/latest`)
      .set('Authorization', cAuth)
      .expect(200);
    expect(seen.body.id).toBe(sent.body.id);
    await http()
      .get(`/v1/mechanic/jobs/${jobId}/quotes/latest`)
      .set('Authorization', mAuth)
      .expect(200);

    const ok = await http()
      .post(`/v1/customer/jobs/${jobId}/quotes/latest/approve`)
      .set('Authorization', cAuth)
      .expect(200);
    expect(ok.body.status).toBe('approved');
    const job = await prisma.job.findUniqueOrThrow({ where: { id: jobId } });
    expect(job.status).toBe('in_progress');
    expect(Number(job.finalAmount)).toBe(sent.body.total);
    // Nothing left to answer, and no second approval.
    await http()
      .post(`/v1/customer/jobs/${jobId}/quotes/latest/approve`)
      .set('Authorization', cAuth)
      .expect(409);
  });

  it('reject → in_diagnosis, re-quote (v3), approve; only one approved quote', async () => {
    const { jobId, mAuth, cAuth } = await diagnosing();
    await saveDiagnosis(jobId, mAuth);
    expect((await quote(jobId, mAuth, 30000)).status).toBe(201);
    await http()
      .post(`/v1/customer/jobs/${jobId}/quotes/latest/reject`)
      .set('Authorization', cAuth)
      .send({ reason: 'Too expensive' })
      .expect(200);
    expect(await status(jobId)).toBe('in_diagnosis');
    const v3 = await quote(jobId, mAuth, 10000);
    expect(v3.body.version).toBe(3);
    // Answering the quote you saw: an old id is refused, the current one works.
    const v2 = await prisma.quote.findFirstOrThrow({ where: { jobId, version: 2 } });
    const stale = await http()
      .post(`/v1/customer/jobs/${jobId}/quotes/latest/approve`)
      .set('Authorization', cAuth)
      .send({ quoteId: v2.id })
      .expect(409);
    expect(stale.body.code).toBe('quote_changed');
    await http()
      .post(`/v1/customer/jobs/${jobId}/quotes/latest/approve`)
      .set('Authorization', cAuth)
      .expect(200);
    const quotes = await prisma.quote.findMany({ where: { jobId }, orderBy: { version: 'asc' } });
    expect(quotes.map((q) => [q.version, q.status])).toEqual([
      [2, 'rejected'],
      [3, 'approved'],
    ]);
    const events = await prisma.jobStatusEvent.findMany({
      where: { jobId },
      orderBy: { createdAt: 'asc' },
    });
    expect(events.map((e) => e.toStatus)).toEqual([
      'searching',
      'accepted',
      'arrived',
      'in_diagnosis',
      'quote_pending',
      'in_diagnosis',
      'quote_pending',
      'in_progress',
    ]);
    expect(events[5]?.note).toBe('Too expensive');
  });

  it('reject → close with the visit fee only frees the mechanic', async () => {
    const { jobId, mId, mAuth, cAuth, visitFee } = await diagnosing();
    await saveDiagnosis(jobId, mAuth);
    // Not before a rejection.
    await http()
      .post(`/v1/mechanic/jobs/${jobId}/close-visit-fee`)
      .set('Authorization', mAuth)
      .expect(409);
    await quote(jobId, mAuth);
    await http()
      .post(`/v1/customer/jobs/${jobId}/quotes/latest/reject`)
      .set('Authorization', cAuth)
      .send({ reason: "I'll get it fixed elsewhere" })
      .expect(200);
    await http()
      .post(`/v1/mechanic/jobs/${jobId}/close-visit-fee`)
      .set('Authorization', mAuth)
      .expect(204);
    const job = await prisma.job.findUniqueOrThrow({ where: { id: jobId } });
    expect(job.status).toBe('cancelled');
    expect(Number(job.finalAmount)).toBe(visitFee);
    expect(job.cancelledBy).toBe('mechanic');
    expect(
      (await prisma.mechanicProfile.findUniqueOrThrow({ where: { userId: mId } })).activeJobId,
    ).toBeNull();
  });

  it('escalate: job → escalated, child towing job (parent_job_id) searching, mechanic freed', async () => {
    const { jobId, mId, mAuth, cAuth } = await diagnosing();
    const drop = { lat: 21.17, lng: 72.83 };
    const r = await http()
      .post(`/v1/mechanic/jobs/${jobId}/escalate`)
      .set('Authorization', mAuth)
      .send({
        reason: 'Engine seized, needs a workshop',
        dropLocation: drop,
        dropAddress: 'City Motors, Majura Gate',
      })
      .expect(200);
    const childId = r.body.childJobId as string;
    expect(await status(jobId)).toBe('escalated');
    const child = await prisma.job.findUniqueOrThrow({
      where: { id: childId },
      include: { service: true },
    });
    expect(child).toMatchObject({
      parentJobId: jobId,
      status: expect.stringMatching(/searching|no_mechanic/),
    });
    expect(child.service.code).toBe('towing');
    expect(child.dropAddress).toBe('City Motors, Majura Gate');
    expect(Number(child.estimateMin)).toBeGreaterThan(0);
    expect(
      (await prisma.mechanicProfile.findUniqueOrThrow({ where: { userId: mId } })).activeJobId,
    ).toBeNull();
    // The customer's current job is now the tow.
    const active = await http()
      .get('/v1/customer/jobs/active')
      .set('Authorization', cAuth)
      .expect(200);
    expect(active.body).toMatchObject({ id: childId, parentJobId: jobId });
    // No second escalation.
    await http()
      .post(`/v1/mechanic/jobs/${jobId}/escalate`)
      .set('Authorization', mAuth)
      .send({ reason: 'Again please', dropLocation: drop, dropAddress: 'City Motors' })
      .expect(409);
  });
});
