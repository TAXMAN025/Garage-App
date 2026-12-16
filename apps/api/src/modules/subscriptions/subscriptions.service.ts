import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  NotImplementedException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type {
  AdminSubscriptionRevenue,
  AdminSubscriptionRow,
  KycStatus,
  MechanicSubscription,
  Page,
  SubscriptionPurchaseResult,
} from '@garage/shared-types';
import type {
  AdminSubscriptionsQuery,
  SubscriptionExtendInput,
  SubscriptionPurchaseInput,
  SubscriptionRefundInput,
} from '@garage/validation';
import { CLOCK, type Clock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../admin/audit.service.js';
import { PushService } from '../dispatch/push.service.js';
import { LOCATION_STORE, type LocationStore } from '../location/location-store.js';
import {
  addDays,
  canPurchase,
  currentState,
  DAY_MS,
  dueReminder,
  planPurchase,
  type PurchaseRefusal,
} from './subscription-rules.js';
import { loadRows, syncActiveUntil } from './subscription-store.js';

const REFUSALS: Record<PurchaseRefusal, string> = {
  already_paid: 'Your subscription is already paid. It starts when your profile is approved.',
  kyc_suspended: 'Your account is suspended. Contact support.',
  too_early: 'You can renew in the last 7 days of your plan.',
};

/**
 * The mechanic's ₹799/month subscription. In SUBSCRIPTION_PAYMENT_MODE=mock a purchase is recorded
 * as a captured 'mock' payment straight away; the payment row and the subscription move in one
 * transaction either way, and the server is the only one that decides a payment succeeded.
 */
@Injectable()
export class SubscriptionsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Subscriptions');
  private timer: NodeJS.Timeout | null = null;
  private sweeping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly push: PushService,
    @Inject(LOCATION_STORE) private readonly store: LocationStore,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit(): void {
    if (this.env.NODE_ENV === 'test') return; // tests call sweep() themselves
    // Every write in the sweep is conditional, so overlapping runs on several instances are safe.
    this.timer = setInterval(
      () => void this.runSweep(),
      this.env.SUBSCRIPTION_SWEEP_SECONDS * 1000,
    );
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private now(): Date {
    return new Date(this.clock.now());
  }

  private async plan(code = 'monthly') {
    const plan = await this.prisma.subscriptionPlan.findFirst({ where: { code, isActive: true } });
    if (!plan) throw new NotFoundException('That plan is not available');
    return plan;
  }

  // ── Mechanic ───────────────────────────────────────────────────────────────

  async view(mechanicId: string): Promise<MechanicSubscription> {
    const profile = await this.prisma.mechanicProfile.findUnique({
      where: { userId: mechanicId },
      select: { kycStatus: true },
    });
    if (!profile) throw new NotFoundException('Mechanic profile not found');
    const [rows, plan] = await Promise.all([loadRows(this.prisma, mechanicId), this.plan()]);
    const state = currentState(rows, this.now());
    return {
      status: state.status,
      plan: {
        code: plan.code,
        name: plan.name,
        price: Number(plan.price),
        periodDays: plan.periodDays,
      },
      startsAt: state.startsAt?.toISOString() ?? null,
      endsAt: state.endsAt?.toISOString() ?? null,
      daysLeft: state.daysLeft,
      active: state.active,
      canPurchase: canPurchase(state, profile.kycStatus as KycStatus),
      paymentMode: this.env.SUBSCRIPTION_PAYMENT_MODE,
    };
  }

  async purchase(
    mechanicId: string,
    input: SubscriptionPurchaseInput,
  ): Promise<SubscriptionPurchaseResult> {
    if (this.env.SUBSCRIPTION_PAYMENT_MODE !== 'mock') {
      // Razorpay checkout (order + verified webhook) replaces the mock before launch (P4.3).
      throw new NotImplementedException({
        message: 'Online payment is not available yet',
        code: 'payment_unavailable',
      });
    }
    const plan = await this.plan(input.planCode);

    const paymentId = await this.prisma.$transaction(async (tx) => {
      // Same key again (double tap, retry after a timeout) → the payment already made.
      const repeat = await tx.subscriptionPayment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (repeat) {
        if (repeat.mechanicId !== mechanicId)
          throw new ConflictException('That payment key was already used');
        return repeat.id;
      }

      // One purchase at a time per mechanic: lock their profile row.
      const locked = await tx.$queryRaw<{ kyc_status: string }[]>`
        SELECT kyc_status FROM mechanic_profiles WHERE user_id = ${mechanicId}::uuid FOR UPDATE`;
      const kycStatus = locked[0]?.kyc_status as KycStatus | undefined;
      if (!kycStatus) throw new NotFoundException('Mechanic profile not found');

      const now = this.now();
      const outcome = planPurchase({
        kycStatus,
        rows: await loadRows(tx, mechanicId),
        now,
        periodDays: plan.periodDays,
      });
      if (!outcome.ok) {
        const Err = outcome.reason === 'kyc_suspended' ? ForbiddenException : ConflictException;
        throw new Err({ message: REFUSALS[outcome.reason], code: outcome.reason });
      }

      const sub = await tx.mechanicSubscription.create({
        data: {
          mechanicId,
          planId: plan.id,
          status: outcome.status,
          price: plan.price,
          startsAt: outcome.startsAt,
          endsAt: outcome.endsAt,
        },
      });
      const payment = await tx.subscriptionPayment.create({
        data: {
          subscriptionId: sub.id,
          mechanicId,
          amount: plan.price,
          gateway: 'mock',
          status: 'captured',
          idempotencyKey: input.idempotencyKey,
          capturedAt: now,
          rawResponse: { mock: true, note: 'SUBSCRIPTION_PAYMENT_MODE=mock: no money moved' },
        },
      });
      await syncActiveUntil(tx, mechanicId);
      return payment.id;
    });

    const payment = await this.prisma.subscriptionPayment.findUniqueOrThrow({
      where: { id: paymentId },
    });
    return {
      subscription: await this.view(mechanicId),
      payment: {
        id: payment.id,
        status: payment.status as SubscriptionPurchaseResult['payment']['status'],
        amount: Number(payment.amount),
        gateway: payment.gateway as 'mock' | 'razorpay',
      },
    };
  }

  // ── Sweep: expiry, auto-offline, reminders ─────────────────────────────────

  private async runSweep(): Promise<void> {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      await this.sweep();
    } catch (e) {
      this.logger.error(`Subscription sweep failed: ${String(e)}`);
    } finally {
      this.sweeping = false;
    }
  }

  /**
   * Marks ended periods expired, takes free mechanics without an active subscription offline (one
   * on a job keeps it and goes offline after), and sends the 3-day and 1-day renewal reminders.
   */
  async sweep(): Promise<{ expired: number; offline: number; reminders: number }> {
    const now = this.now();

    const ended = await this.prisma.mechanicSubscription.findMany({
      where: { status: 'active', endsAt: { lte: now } },
      select: { id: true, mechanicId: true },
    });
    let expired = 0;
    for (const s of ended) {
      expired += await this.prisma.$transaction(async (tx) => {
        const r = await tx.mechanicSubscription.updateMany({
          where: { id: s.id, status: 'active', endsAt: { lte: now } },
          data: { status: 'expired' },
        });
        await syncActiveUntil(tx, s.mechanicId);
        return r.count;
      });
    }

    const lapsed = await this.prisma.mechanicProfile.findMany({
      where: {
        isOnline: true,
        activeJobId: null,
        OR: [{ subscriptionActiveUntil: null }, { subscriptionActiveUntil: { lte: now } }],
      },
      select: { userId: true },
    });
    let offline = 0;
    for (const m of lapsed) {
      const r = await this.prisma.mechanicProfile.updateMany({
        where: {
          userId: m.userId,
          isOnline: true,
          activeJobId: null,
          OR: [{ subscriptionActiveUntil: null }, { subscriptionActiveUntil: { lte: now } }],
        },
        data: { isOnline: false },
      });
      if (r.count) {
        offline++;
        await this.store.remove(m.userId);
      }
    }

    // Reminders only for the furthest period (a stacked renewal means nothing is ending).
    const ending = await this.prisma.mechanicSubscription.findMany({
      where: { status: 'active', endsAt: { gt: now, lte: addDays(now, 3) } },
      include: {
        mechanic: { select: { mechanicProfile: { select: { subscriptionActiveUntil: true } } } },
      },
    });
    let reminders = 0;
    for (const s of ending) {
      const furthest = s.mechanic.mechanicProfile?.subscriptionActiveUntil;
      if (!s.endsAt || !furthest || furthest.getTime() !== s.endsAt.getTime()) continue;
      const due = dueReminder(s.endsAt, now, s);
      if (!due) continue;
      const field = due === 3 ? 'reminded3dAt' : 'reminded1dAt';
      const claimed = await this.prisma.mechanicSubscription.updateMany({
        where: { id: s.id, [field]: null },
        data: { [field]: now },
      });
      if (!claimed.count) continue; // another instance sent it
      reminders++;
      await this.remind(s.mechanicId, due, s.endsAt);
    }
    return { expired, offline, reminders };
  }

  private async remind(mechanicId: string, days: 3 | 1, endsAt: Date): Promise<void> {
    const title = days === 1 ? 'Your plan ends tomorrow' : 'Your plan ends in 3 days';
    const body = 'Renew for ₹799 to keep getting jobs.';
    await this.prisma.notification.create({
      data: {
        userId: mechanicId,
        channel: 'push',
        title,
        body,
        data: { type: 'subscription_reminder', endsAt: endsAt.toISOString() },
        status: 'sent',
        sentAt: this.now(),
      },
    });
    try {
      await this.push.sendToUser(mechanicId, {
        highPriority: false,
        ttlSeconds: 12 * 60 * 60,
        data: { type: 'subscription_reminder', title, body, endsAt: endsAt.toISOString() },
      });
    } catch (e) {
      this.logger.warn(`Reminder push failed for ${mechanicId}: ${String(e)}`);
    }
  }

  // ── Admin ──────────────────────────────────────────────────────────────────

  private static readonly adminInclude = {
    mechanic: {
      select: { name: true, phone: true, mechanicProfile: { select: { kycStatus: true } } },
    },
    plan: { select: { code: true } },
    extendedBy: { select: { name: true, email: true } },
    payments: {
      where: { status: { in: ['captured', 'refunded'] } },
      select: { gateway: true },
      take: 1,
    },
  } satisfies Prisma.MechanicSubscriptionInclude;

  private toRow(
    s: Prisma.MechanicSubscriptionGetPayload<{ include: typeof SubscriptionsService.adminInclude }>,
  ): AdminSubscriptionRow {
    return {
      id: s.id,
      mechanicId: s.mechanicId,
      mechanicName: s.mechanic.name,
      mechanicPhone: s.mechanic.phone,
      kycStatus: (s.mechanic.mechanicProfile?.kycStatus ?? 'pending') as KycStatus,
      status: s.status as AdminSubscriptionRow['status'],
      planCode: s.plan.code,
      price: Number(s.price),
      startsAt: s.startsAt?.toISOString() ?? null,
      endsAt: s.endsAt?.toISOString() ?? null,
      gateway: (s.payments[0]?.gateway as AdminSubscriptionRow['gateway']) ?? null,
      extendedBy: s.extendedBy ? (s.extendedBy.name ?? s.extendedBy.email) : null,
      createdAt: s.createdAt.toISOString(),
    };
  }

  async adminList(q: AdminSubscriptionsQuery): Promise<Page<AdminSubscriptionRow>> {
    const now = this.now();
    const where: Prisma.MechanicSubscriptionWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.expiringInDays
        ? { status: 'active', endsAt: { gt: now, lte: addDays(now, q.expiringInDays) } }
        : {}),
      ...(q.q
        ? {
            mechanic: {
              OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { phone: { contains: q.q } }],
            },
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.mechanicSubscription.findMany({
        where,
        include: SubscriptionsService.adminInclude,
        orderBy: q.expiringInDays ? { endsAt: 'asc' } : { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.mechanicSubscription.count({ where }),
    ]);
    return { items: rows.map((r) => this.toRow(r)), total, page: q.page, pageSize: q.pageSize };
  }

  /** This calendar month in India (UTC+5:30, no daylight saving). */
  async revenue(): Promise<AdminSubscriptionRevenue> {
    const now = this.now();
    const ist = new Date(now.getTime() + 330 * 60 * 1000);
    const monthStart = new Date(
      Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - 330 * 60 * 1000,
    );
    const nextMonth = new Date(
      Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1) - 330 * 60 * 1000,
    );
    const captured = await this.prisma.subscriptionPayment.groupBy({
      by: ['gateway'],
      where: { status: 'captured', capturedAt: { gte: monthStart, lt: nextMonth } },
      _sum: { amount: true },
      _count: true,
    });
    const sum = (g: string) => Number(captured.find((c) => c.gateway === g)?._sum.amount ?? 0);
    const [activeSubscriptions, expiringIn7Days] = await Promise.all([
      this.prisma.mechanicProfile.count({ where: { subscriptionActiveUntil: { gt: now } } }),
      this.prisma.mechanicProfile.count({
        where: { subscriptionActiveUntil: { gt: now, lte: new Date(now.getTime() + 7 * DAY_MS) } },
      }),
    ]);
    return {
      month: `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`,
      captured: sum('razorpay'),
      mockCaptured: sum('mock'),
      payments: captured.reduce((n, c) => n + c._count, 0),
      activeSubscriptions,
      expiringIn7Days,
    };
  }

  /**
   * Add days to an active subscription (goodwill, an outage). An expired one restarts from now;
   * one still waiting for KYC can't be extended (its period hasn't started).
   */
  async extend(
    adminId: string,
    id: string,
    input: SubscriptionExtendInput,
  ): Promise<AdminSubscriptionRow> {
    await this.prisma.$transaction(async (tx) => {
      const s = await tx.mechanicSubscription.findUnique({ where: { id } });
      if (!s) throw new NotFoundException('Subscription not found');
      if (s.status !== 'active' && s.status !== 'expired')
        throw new ConflictException(`A ${s.status} subscription can't be extended`);
      const now = this.now();
      const from = s.endsAt && s.endsAt > now ? s.endsAt : now;
      const endsAt = addDays(from, input.days);
      await tx.mechanicSubscription.update({
        where: { id },
        data: {
          status: 'active',
          startsAt: s.startsAt ?? now,
          endsAt,
          extendedById: adminId,
          reminded3dAt: null,
          reminded1dAt: null,
        },
      });
      await syncActiveUntil(tx, s.mechanicId);
      await this.audit.record(tx, {
        adminId,
        action: 'subscription.extend',
        entity: 'mechanic_subscription',
        entityId: id,
        before: { status: s.status, endsAt: s.endsAt },
        after: { status: 'active', endsAt, days: input.days, reason: input.reason },
      });
    });
    return this.adminRow(id);
  }

  /**
   * Refund a subscription whose period never started (KYC rejected and the mechanic gives up).
   * Mock payments are only marked refunded; Razorpay refunds come with real payments.
   */
  async refund(
    adminId: string,
    id: string,
    input: SubscriptionRefundInput,
  ): Promise<AdminSubscriptionRow> {
    await this.prisma.$transaction(async (tx) => {
      const s = await tx.mechanicSubscription.findUnique({
        where: { id },
        include: { payments: { where: { status: 'captured' } } },
      });
      if (!s) throw new NotFoundException('Subscription not found');
      if (s.status !== 'paid_awaiting_kyc')
        throw new ConflictException('Only a subscription still waiting for KYC can be refunded');
      if (s.payments.some((p) => p.gateway !== 'mock'))
        throw new NotImplementedException('Razorpay refunds are not available yet');
      await tx.subscriptionPayment.updateMany({
        where: { subscriptionId: id, status: 'captured' },
        data: { status: 'refunded' },
      });
      await tx.mechanicSubscription.update({ where: { id }, data: { status: 'refunded' } });
      await syncActiveUntil(tx, s.mechanicId);
      await this.audit.record(tx, {
        adminId,
        action: 'subscription.refund',
        entity: 'mechanic_subscription',
        entityId: id,
        before: { status: s.status },
        after: { status: 'refunded', reason: input.reason },
      });
    });
    return this.adminRow(id);
  }

  private async adminRow(id: string): Promise<AdminSubscriptionRow> {
    return this.toRow(
      await this.prisma.mechanicSubscription.findUniqueOrThrow({
        where: { id },
        include: SubscriptionsService.adminInclude,
      }),
    );
  }
}
