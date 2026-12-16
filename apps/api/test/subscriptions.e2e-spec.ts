/**
 * Mechanic subscription (P3.2) with the mock gateway: buy before KYC, the 30 days start at
 * approval, online only while active, expiry sweep takes the mechanic offline, renewal, reminders,
 * and the admin list / extend / refund / revenue endpoints.
 */
import { type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/database/prisma.service.js';
import { TokensService } from '../src/modules/auth/tokens.service.js';
import { activateOnKycApproval } from '../src/modules/subscriptions/subscription-store.js';
import { SubscriptionsService } from '../src/modules/subscriptions/subscriptions.service.js';

const PREFIX = '+91750000'; // test numbers +917500000xxx
let seq = 100;
const phone = () => `${PREFIX}${String(seq++).padStart(4, '0')}`;
const ADMIN_EMAIL = 'p32-finance@example.test';
const DAY = 86_400_000;
const ADAJAN = { lat: 21.1959, lng: 72.7933 };

describe.skipIf(!process.env.DATABASE_URL)('mechanic subscription (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokens: TokensService;
  let subs: SubscriptionsService;
  let finance = '';

  const cleanup = async () => {
    const ids = (
      await prisma.user.findMany({ where: { phone: { startsWith: PREFIX } }, select: { id: true } })
    ).map((u) => u.id);
    const where = { mechanicId: { in: ids } };
    await prisma.subscriptionPayment.deleteMany({ where });
    await prisma.mechanicSubscription.deleteMany({ where });
    await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
    await prisma.mechanicProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    const admin = await prisma.adminUser.findUnique({ where: { email: ADMIN_EMAIL } });
    if (admin) {
      await prisma.adminAuditLog.deleteMany({ where: { adminId: admin.id } });
      await prisma.refreshToken.deleteMany({ where: { adminId: admin.id } });
      await prisma.adminUser.delete({ where: { id: admin.id } });
    }
  };

  beforeAll(async () => {
    process.env.REDIS_URL = '';
    process.env.SUBSCRIPTION_PAYMENT_MODE = 'mock';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.setGlobalPrefix('v1');
    await app.init();
    prisma = app.get(PrismaService);
    tokens = app.get(TokensService);
    subs = app.get(SubscriptionsService);
    await cleanup();
    const a = await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: 'x', role: 'finance' },
    });
    finance = `Bearer ${(await tokens.issueForLogin({ typ: 'admin', sub: a.id, role: 'finance' })).accessToken}`;
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  const newMechanic = async () => {
    const u = await prisma.user.create({
      data: {
        role: 'mechanic',
        phone: phone(),
        phoneVerifiedAt: new Date(),
        name: 'Plan Mechanic',
        mechanicProfile: { create: {} },
      },
    });
    const t = await tokens.issueForLogin({ typ: 'user', sub: u.id, role: 'mechanic' });
    return { id: u.id, auth: `Bearer ${t.accessToken}` };
  };

  const buy = (auth: string, key: string) =>
    http()
      .post('/v1/mechanic/subscription/purchase')
      .set('Authorization', auth)
      .send({ idempotencyKey: key });
  const view = async (auth: string) =>
    (await http().get('/v1/mechanic/subscription').set('Authorization', auth).expect(200)).body;
  const goOnline = (auth: string) =>
    http()
      .put('/v1/mechanic/availability')
      .set('Authorization', auth)
      .send({ online: true, location: ADAJAN });

  const approve = async (id: string) => {
    await prisma.$transaction(async (tx) => {
      await tx.mechanicProfile.update({ where: { userId: id }, data: { kycStatus: 'approved' } });
      await activateOnKycApproval(tx, id, new Date());
    });
  };

  /** Move every period of a mechanic back so it ended a minute ago. */
  const endNow = async (id: string) => {
    const end = new Date(Date.now() - 60_000);
    await prisma.mechanicSubscription.updateMany({
      where: { mechanicId: id, status: 'active' },
      data: { startsAt: new Date(end.getTime() - 30 * DAY), endsAt: end },
    });
  };

  it('buy before KYC → paid, the 30 days start at approval → online', async () => {
    const m = await newMechanic();
    expect(await view(m.auth)).toMatchObject({
      status: 'none',
      canPurchase: true,
      active: false,
      paymentMode: 'mock',
      plan: { code: 'monthly', price: 79900, periodDays: 30 },
    });

    const first = await buy(m.auth, `p32-${m.id}-1`).expect(200);
    expect(first.body.payment).toMatchObject({
      status: 'captured',
      amount: 79900,
      gateway: 'mock',
    });
    expect(first.body.subscription).toMatchObject({
      status: 'paid_awaiting_kyc',
      startsAt: null,
      canPurchase: false,
    });

    // A double tap with the same key is the same payment; a second purchase is refused.
    const again = await buy(m.auth, `p32-${m.id}-1`).expect(200);
    expect(again.body.payment.id).toBe(first.body.payment.id);
    expect((await buy(m.auth, `p32-${m.id}-2`).expect(409)).body.code).toBe('already_paid');
    expect(await prisma.subscriptionPayment.count({ where: { mechanicId: m.id } })).toBe(1);

    // Paid but not approved: still can't go online.
    expect((await goOnline(m.auth).expect(403)).body.code).toBe('kyc_not_approved');

    await approve(m.id);
    const active = await view(m.auth);
    expect(active).toMatchObject({
      status: 'active',
      active: true,
      daysLeft: 30,
      canPurchase: false,
    });
    expect(Date.parse(active.endsAt) - Date.parse(active.startsAt)).toBe(30 * DAY);
    expect((await buy(m.auth, `p32-${m.id}-3`).expect(409)).body.code).toBe('too_early');
    await goOnline(m.auth).expect(200);
  });

  it('expiry takes a free mechanic offline and blocks going online; renewing starts 30 days from now', async () => {
    const m = await newMechanic();
    await buy(m.auth, `p32-${m.id}-1`).expect(200);
    await approve(m.id);
    await goOnline(m.auth).expect(200);

    await endNow(m.id);
    const r = await subs.sweep();
    expect(r.expired).toBeGreaterThanOrEqual(1);
    const p = await prisma.mechanicProfile.findUniqueOrThrow({ where: { userId: m.id } });
    expect(p.isOnline).toBe(false);
    expect(p.subscriptionActiveUntil).toBeNull();
    expect(await view(m.auth)).toMatchObject({
      status: 'expired',
      active: false,
      canPurchase: true,
    });
    expect((await goOnline(m.auth).expect(403)).body.code).toBe('subscription_inactive');

    const renewed = await buy(m.auth, `p32-${m.id}-2`).expect(200);
    expect(renewed.body.subscription).toMatchObject({ status: 'active', daysLeft: 30 });
    expect(Math.abs(Date.parse(renewed.body.subscription.startsAt) - Date.now())).toBeLessThan(
      60_000,
    );
    await goOnline(m.auth).expect(200);
  });

  it('a mechanic on a job stays online past the end and goes offline once free', async () => {
    const m = await newMechanic();
    await buy(m.auth, `p32-${m.id}-1`).expect(200);
    await approve(m.id);
    await goOnline(m.auth).expect(200);
    // Stand-in for a job in progress (no FK on active_job_id).
    await prisma.mechanicProfile.update({
      where: { userId: m.id },
      data: { activeJobId: '0190a000-0000-7000-8000-00000000abcd' },
    });
    await endNow(m.id);
    await subs.sweep();
    expect(
      (await prisma.mechanicProfile.findUniqueOrThrow({ where: { userId: m.id } })).isOnline,
    ).toBe(true);
    await prisma.mechanicProfile.update({ where: { userId: m.id }, data: { activeJobId: null } });
    await subs.sweep();
    expect(
      (await prisma.mechanicProfile.findUniqueOrThrow({ where: { userId: m.id } })).isOnline,
    ).toBe(false);
  });

  it('renewing in the last 7 days stacks on the current end; reminders go out once', async () => {
    const m = await newMechanic();
    await buy(m.auth, `p32-${m.id}-1`).expect(200);
    await approve(m.id);
    // 2.5 days left: the 3-day reminder is due.
    const end = new Date(Date.now() + 2.5 * DAY);
    await prisma.mechanicSubscription.updateMany({
      where: { mechanicId: m.id, status: 'active' },
      data: { startsAt: new Date(end.getTime() - 30 * DAY), endsAt: end },
    });
    await prisma.mechanicProfile.update({
      where: { userId: m.id },
      data: { subscriptionActiveUntil: end },
    });
    await subs.sweep();
    await subs.sweep();
    const notes = await prisma.notification.findMany({ where: { userId: m.id } });
    expect(notes).toHaveLength(1);
    expect(notes[0]?.title).toBe('Your plan ends in 3 days');

    expect((await view(m.auth)).canPurchase).toBe(true);
    const renewed = await buy(m.auth, `p32-${m.id}-2`).expect(200);
    expect(Date.parse(renewed.body.subscription.endsAt)).toBe(end.getTime() + 30 * DAY);
    // With a renewal stacked, nothing is "ending": no 1-day reminder for the old period.
    await prisma.mechanicSubscription.updateMany({
      where: { mechanicId: m.id, endsAt: end },
      data: { endsAt: new Date(Date.now() + 0.5 * DAY) },
    });
    await subs.sweep();
    expect(await prisma.notification.count({ where: { userId: m.id } })).toBe(1);
  });

  it('admin: list, extend (audited), refund only before KYC, revenue', async () => {
    const waiting = await newMechanic();
    await buy(waiting.auth, `p32-${waiting.id}-1`).expect(200);
    const active = await newMechanic();
    await buy(active.auth, `p32-${active.id}-1`).expect(200);
    await approve(active.id);

    const list = await http()
      .get('/v1/admin/subscriptions?status=paid_awaiting_kyc&pageSize=100')
      .set('Authorization', finance)
      .expect(200);
    const row = list.body.items.find((r: { mechanicId: string }) => r.mechanicId === waiting.id);
    expect(row).toMatchObject({ status: 'paid_awaiting_kyc', gateway: 'mock', price: 79900 });

    const activeSub = await prisma.mechanicSubscription.findFirstOrThrow({
      where: { mechanicId: active.id },
    });
    const extended = await http()
      .post(`/v1/admin/subscriptions/${activeSub.id}/extend`)
      .set('Authorization', finance)
      .send({ days: 5, reason: 'App outage' })
      .expect(200);
    expect(Date.parse(extended.body.endsAt)).toBe(activeSub.endsAt!.getTime() + 5 * DAY);
    expect(extended.body.extendedBy).toBe(ADMIN_EMAIL);
    expect(
      await prisma.adminAuditLog.count({
        where: { entityId: activeSub.id, action: 'subscription.extend' },
      }),
    ).toBe(1);

    await http()
      .post(`/v1/admin/subscriptions/${activeSub.id}/refund`)
      .set('Authorization', finance)
      .send({ reason: 'Test' })
      .expect(409);
    const refunded = await http()
      .post(`/v1/admin/subscriptions/${row.id}/refund`)
      .set('Authorization', finance)
      .send({ reason: 'KYC rejected, mechanic left' })
      .expect(200);
    expect(refunded.body.status).toBe('refunded');
    expect(await view(waiting.auth)).toMatchObject({ status: 'refunded', canPurchase: true });

    const revenue = await http()
      .get('/v1/admin/subscriptions/revenue')
      .set('Authorization', finance)
      .expect(200);
    expect(revenue.body.mockCaptured).toBeGreaterThanOrEqual(79900);
    expect(revenue.body.activeSubscriptions).toBeGreaterThanOrEqual(1);

    // Mechanics can't reach the admin routes.
    await http().get('/v1/admin/subscriptions').set('Authorization', active.auth).expect(403);
  });
});
