/**
 * Admin API (P1.3) against the configured database: role matrix, KYC review, block/unblock, prices,
 * surcharges, services, zones, and the audit log. Restores anything it changes.
 */
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';

const ADMIN_EMAILS = [
  'p13-ops@example.test',
  'p13-support@example.test',
  'p13-finance@example.test',
];
const MECH_PHONES = ['+916000000501', '+916000000502'];
const CUSTOMER_PHONE = '+916000000503';

describe.skipIf(!process.env.DATABASE_URL)('admin API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;
  const auth: Record<'ops' | 'support' | 'finance', string> = { ops: '', support: '', finance: '' };
  let surat = '';
  const createdZones: string[] = [];
  const createdServices: string[] = [];

  const cleanup = async () => {
    const users = await prisma.user.findMany({
      where: { phone: { in: [...MECH_PHONES, CUSTOMER_PHONE] } },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);
    await prisma.subscriptionPayment.deleteMany({ where: { mechanicId: { in: ids } } });
    await prisma.mechanicSubscription.deleteMany({ where: { mechanicId: { in: ids } } });
    await prisma.mechanicDocument.deleteMany({ where: { mechanicId: { in: ids } } });
    await prisma.mechanicProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.customerProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    const admins = await prisma.adminUser.findMany({
      where: { email: { in: ADMIN_EMAILS } },
      select: { id: true },
    });
    const adminIds = admins.map((a) => a.id);
    await prisma.adminAuditLog.deleteMany({ where: { adminId: { in: adminIds } } });
    await prisma.refreshToken.deleteMany({ where: { adminId: { in: adminIds } } });
    await prisma.adminUser.deleteMany({ where: { id: { in: adminIds } } });
    if (createdServices.length) {
      await prisma.serviceRequiredSkill.deleteMany({
        where: { serviceId: { in: createdServices } },
      });
      await prisma.service.deleteMany({ where: { id: { in: createdServices } } });
    }
    if (createdZones.length) await prisma.zone.deleteMany({ where: { id: { in: createdZones } } });
  };

  const submittedMechanic = async (phone: string) => {
    const u = await prisma.user.create({
      data: {
        role: 'mechanic',
        phone,
        phoneVerifiedAt: new Date(),
        name: 'Queue Mechanic',
        mechanicProfile: { create: { kycStatus: 'submitted' } },
      },
    });
    // Paid before KYC, as the app requires.
    const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { code: 'monthly' } });
    await prisma.mechanicSubscription.create({
      data: {
        mechanicId: u.id,
        planId: plan.id,
        status: 'paid_awaiting_kyc',
        price: plan.price,
        payments: {
          create: {
            mechanicId: u.id,
            amount: plan.price,
            gateway: 'mock',
            status: 'captured',
            idempotencyKey: `admin-e2e-${u.id}`,
            capturedAt: new Date(),
          },
        },
      },
    });
    for (const docType of ['aadhaar', 'driving_licence', 'selfie']) {
      await prisma.mechanicDocument.create({
        data: {
          mechanicId: u.id,
          docType,
          fileKey: `kyc/${u.id}/${docType}.jpg`,
          docNumberMasked: docType === 'selfie' ? null : '1234',
        },
      });
    }
    return u.id;
  };

  beforeAll(async () => {
    process.env.REDIS_URL = '';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('v1');
    await app.init();
    prisma = app.get(PrismaService);
    tokens = app.get(TokensService);
    await cleanup();
    for (const [i, role] of (['ops', 'support', 'finance'] as const).entries()) {
      const a = await prisma.adminUser.create({
        data: { email: ADMIN_EMAILS[i] ?? '', passwordHash: 'x', role },
      });
      auth[role] =
        `Bearer ${(await tokens.issueForLogin({ typ: 'admin', sub: a.id, role })).accessToken}`;
    }
    surat = (await prisma.zone.findFirstOrThrow({ where: { name: 'Surat City' } })).id;
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('approves a mechanic when every document is approved, and audits it', async () => {
    const id = await submittedMechanic(MECH_PHONES[0] ?? '');
    const queue = await http()
      .get('/v1/admin/mechanics?kycStatus=submitted&pageSize=100')
      .set('Authorization', auth.ops)
      .expect(200);
    expect(queue.body.items.some((m: { id: string }) => m.id === id)).toBe(true);

    const detail = await http()
      .get(`/v1/admin/mechanics/${id}`)
      .set('Authorization', auth.ops)
      .expect(200);
    expect(detail.body.documents).toHaveLength(3);
    expect(detail.body.documents[0].url).toMatch(/\/v1\/storage\/local\?key=kyc%2F/);

    // finance can't review KYC
    const decisions = detail.body.documents.map((d: { id: string }) => ({
      documentId: d.id,
      status: 'approved',
    }));
    await http()
      .post(`/v1/admin/mechanics/${id}/kyc`)
      .set('Authorization', auth.finance)
      .send({ decisions })
      .expect(403);

    const approved = await http()
      .post(`/v1/admin/mechanics/${id}/kyc`)
      .set('Authorization', auth.ops)
      .send({ decisions })
      .expect(201);
    expect(approved.body.kycStatus).toBe('approved');
    expect(approved.body.kycReviewedAt).toBeTruthy();
    const log = await prisma.adminAuditLog.findFirst({
      where: { entityId: id, action: 'kyc.decide' },
    });
    expect(log?.after).toMatchObject({ kycStatus: 'approved', subscriptionStarted: true });

    // The plan paid before review starts its 30 days at approval.
    const sub = await prisma.mechanicSubscription.findFirstOrThrow({ where: { mechanicId: id } });
    expect(sub.status).toBe('active');
    const days = (sub.endsAt!.getTime() - sub.startsAt!.getTime()) / 86_400_000;
    expect(days).toBe(30);
    expect(Math.abs(sub.startsAt!.getTime() - Date.now())).toBeLessThan(60_000);
    const profile = await prisma.mechanicProfile.findUniqueOrThrow({ where: { userId: id } });
    expect(profile.subscriptionActiveUntil?.getTime()).toBe(sub.endsAt!.getTime());

    // a decided mechanic is no longer in review
    await http()
      .post(`/v1/admin/mechanics/${id}/kyc`)
      .set('Authorization', auth.ops)
      .send({ decisions })
      .expect(409);
  });

  it('rejects with a reason the mechanic sees; a rejection without a reason is refused', async () => {
    const id = await submittedMechanic(MECH_PHONES[1] ?? '');
    const detail = await http()
      .get(`/v1/admin/mechanics/${id}`)
      .set('Authorization', auth.ops)
      .expect(200);
    const licence = detail.body.documents.find(
      (d: { docType: string }) => d.docType === 'driving_licence',
    );
    await http()
      .post(`/v1/admin/mechanics/${id}/kyc`)
      .set('Authorization', auth.ops)
      .send({ decisions: [{ documentId: licence.id, status: 'rejected' }] })
      .expect(400);
    const res = await http()
      .post(`/v1/admin/mechanics/${id}/kyc`)
      .set('Authorization', auth.ops)
      .send({
        decisions: [{ documentId: licence.id, status: 'rejected', reason: 'Photo is blurry' }],
      })
      .expect(201);
    expect(res.body.kycStatus).toBe('rejected');
    const mechAuth = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: id, role: 'mechanic' })).accessToken}`;
    const profile = await http()
      .get('/v1/mechanic/profile')
      .set('Authorization', mechAuth)
      .expect(200);
    expect(
      profile.body.documents.find((d: { docType: string }) => d.docType === 'driving_licence'),
    ).toMatchObject({
      status: 'rejected',
      rejectionReason: 'Photo is blurry',
    });
  });

  it('support blocks a customer, which ends their sessions; finance cannot', async () => {
    const c = await prisma.user.create({
      data: { role: 'customer', phone: CUSTOMER_PHONE, phoneVerifiedAt: new Date() },
    });
    const session = await tokens.issueForLogin({ typ: 'user', sub: c.id, role: 'customer' });
    const list = await http()
      .get(`/v1/admin/customers?q=${encodeURIComponent(CUSTOMER_PHONE)}`)
      .set('Authorization', auth.support)
      .expect(200);
    expect(list.body.items[0]).toMatchObject({ id: c.id, phoneVerified: true, status: 'active' });

    await http()
      .patch(`/v1/admin/users/${c.id}/status`)
      .set('Authorization', auth.finance)
      .send({ status: 'blocked' })
      .expect(403);
    await http()
      .patch(`/v1/admin/users/${c.id}/status`)
      .set('Authorization', auth.support)
      .send({ status: 'blocked' })
      .expect(200);
    await http().post('/v1/auth/refresh').send({ refreshToken: session.refreshToken }).expect(401);
    await http()
      .patch(`/v1/admin/users/${c.id}/status`)
      .set('Authorization', auth.support)
      .send({ status: 'active' })
      .expect(200);
  });

  it('edits Surat prices in paise (finance allowed, support not), and restores them', async () => {
    const before = await http()
      .get(`/v1/admin/prices?zoneId=${surat}`)
      .set('Authorization', auth.finance)
      .expect(200);
    expect(before.body).toHaveLength(15);
    const tyre = before.body.find(
      (p: { serviceName: string; vehicleType: string }) =>
        p.serviceName === 'Tyre puncture' && p.vehicleType === '2W',
    );
    const row = (visitFee: number, labourMin = tyre.labourMin, labourMax = tyre.labourMax) => ({
      serviceId: tyre.serviceId,
      zoneId: surat,
      vehicleType: '2W',
      visitFee,
      labourMin,
      labourMax,
      perKmFee: tyre.perKmFee,
      commissionPct: tyre.commissionPct,
    });

    await http()
      .put('/v1/admin/prices')
      .set('Authorization', auth.support)
      .send([row(24900)])
      .expect(403);
    await http()
      .put('/v1/admin/prices')
      .set('Authorization', auth.finance)
      .send([row(24900, 50000, 10000)])
      .expect(400);
    await http()
      .put('/v1/admin/prices')
      .set('Authorization', auth.finance)
      .send([row(249.5)])
      .expect(400); // paise are integers
    const saved = await http()
      .put('/v1/admin/prices')
      .set('Authorization', auth.finance)
      .send([row(24900)])
      .expect(200);
    expect(saved.body.find((p: { id: string }) => p.id === tyre.id).visitFee).toBe(24900);
    expect(
      await prisma.adminAuditLog.count({ where: { entityId: tyre.id, action: 'price.update' } }),
    ).toBe(1);

    await http()
      .put('/v1/admin/prices')
      .set('Authorization', auth.finance)
      .send([row(tyre.visitFee)])
      .expect(200);
  });

  it('creates a night surcharge (needs a window) and deletes it', async () => {
    await http()
      .post('/v1/admin/surcharges')
      .set('Authorization', auth.ops)
      .send({ type: 'night', amount: 10000 })
      .expect(400);
    await http()
      .post('/v1/admin/surcharges')
      .set('Authorization', auth.ops)
      .send({ type: 'highway', amount: 100, percent: 5 })
      .expect(400);
    const s = await http()
      .post('/v1/admin/surcharges')
      .set('Authorization', auth.ops)
      .send({ type: 'night', amount: 10000, startsAt: '22:00', endsAt: '06:00', zoneId: surat })
      .expect(201);
    expect(s.body).toMatchObject({ startsAt: '22:00', endsAt: '06:00', amount: 10000 });
    await http()
      .delete(`/v1/admin/surcharges/${s.body.id}`)
      .set('Authorization', auth.ops)
      .expect(200);
  });

  it('draws a zone saved to PostGIS, rejects a self-crossing outline, activates it', async () => {
    const ring: [number, number][] = [
      [72.8, 21.1],
      [72.85, 21.1],
      [72.85, 21.15],
      [72.8, 21.15],
      [72.8, 21.1],
    ];
    const bowtie: [number, number][] = [
      [72.8, 21.1],
      [72.85, 21.15],
      [72.85, 21.1],
      [72.8, 21.15],
      [72.8, 21.1],
    ];
    await http()
      .post('/v1/admin/zones')
      .set('Authorization', auth.ops)
      .send({
        city: 'Surat',
        name: 'P13 Bowtie',
        boundary: { type: 'MultiPolygon', coordinates: [[bowtie]] },
      })
      .expect(400);
    const z = await http()
      .post('/v1/admin/zones')
      .set('Authorization', auth.ops)
      .send({
        city: 'Surat',
        name: 'P13 Test Zone',
        boundary: { type: 'MultiPolygon', coordinates: [[ring]] },
      })
      .expect(201);
    createdZones.push(z.body.id);
    expect(z.body).toMatchObject({ isActive: false, matchRadiusM: 5000 });
    expect(z.body.areaKm2).toBeGreaterThan(25);
    const on = await http()
      .patch(`/v1/admin/zones/${z.body.id}`)
      .set('Authorization', auth.ops)
      .send({ isActive: true })
      .expect(200);
    expect(on.body.isActive).toBe(true);
    await http()
      .patch(`/v1/admin/zones/${z.body.id}`)
      .set('Authorization', auth.finance)
      .send({ isActive: false })
      .expect(403);
  });

  it('creates and edits a service', async () => {
    const skills = await http()
      .get('/v1/catalogue/options')
      .set(
        'Authorization',
        `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: (await prisma.user.findFirstOrThrow({ where: { phone: MECH_PHONES[0] } })).id, role: 'mechanic' })).accessToken}`,
      )
      .expect(200);
    const s = await http()
      .post('/v1/admin/services')
      .set('Authorization', auth.ops)
      .send({
        code: 'p13_test_service',
        name: 'Test service',
        skillIds: [skills.body.skills[0].id],
      })
      .expect(201);
    createdServices.push(s.body.id);
    expect(s.body).toMatchObject({ isActive: false, code: 'p13_test_service' });
    await http()
      .post('/v1/admin/services')
      .set('Authorization', auth.ops)
      .send({ code: 'p13_test_service', name: 'Dup', skillIds: [skills.body.skills[0].id] })
      .expect(409);
    const edited = await http()
      .patch(`/v1/admin/services/${s.body.id}`)
      .set('Authorization', auth.ops)
      .send({ isActive: true, name: 'Renamed' })
      .expect(200);
    expect(edited.body).toMatchObject({ isActive: true, name: 'Renamed' });
  });

  it('refuses app users and anonymous callers', async () => {
    await http().get('/v1/admin/me').expect(401);
    const c = await prisma.user.findFirstOrThrow({ where: { phone: CUSTOMER_PHONE } });
    const user = `Bearer ${(await tokens.issueForLogin({ typ: 'user', sub: c.id, role: 'customer' })).accessToken}`;
    await http().get('/v1/admin/me').set('Authorization', user).expect(403);
    const me = await http().get('/v1/admin/me').set('Authorization', auth.support).expect(200);
    expect(me.body.role).toBe('support');
  });
});
