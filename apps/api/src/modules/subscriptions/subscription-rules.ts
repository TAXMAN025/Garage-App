import type { KycStatus, SubscriptionStatus } from '@garage/shared-types';

/**
 * Pure date and state rules for the mechanic subscription (docs/ARCHITECTURE.md "Business model
 * and payments"). Everything here is a function of its inputs, so it is unit-tested without a
 * database; SubscriptionsService applies the results in a transaction.
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
/** An active subscription can be renewed once this many days or fewer are left. */
export const RENEW_WINDOW_DAYS = 7;
/** Reminder pushes go out this many days before the end. */
export const REMINDER_DAYS = [3, 1] as const;

export type DbSubscriptionStatus = Exclude<SubscriptionStatus, 'none'>;

export interface SubRow {
  status: DbSubscriptionStatus;
  startsAt: Date | null;
  endsAt: Date | null;
  createdAt: Date;
}

export const addDays = (d: Date, days: number): Date => new Date(d.getTime() + days * DAY_MS);

/** Whole days left, rounded up (23 h left = 1 day); 0 once ended. */
export const daysLeft = (endsAt: Date | null, now: Date): number =>
  endsAt && endsAt > now ? Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS) : 0;

/** End of the furthest paid period (current plus any renewal stacked on it), or null. */
export const lastPaidEnd = (rows: SubRow[]): Date | null =>
  rows
    .filter((r) => r.status === 'active' && r.endsAt)
    .reduce<Date | null>((max, r) => (!max || r.endsAt! > max ? r.endsAt! : max), null);

export interface SubscriptionState {
  status: SubscriptionStatus;
  startsAt: Date | null;
  endsAt: Date | null;
  active: boolean;
  daysLeft: number;
}

/** What the mechanic currently has, from all their rows. */
export const currentState = (rows: SubRow[], now: Date): SubscriptionState => {
  const end = lastPaidEnd(rows);
  if (end && end > now) {
    // The period covering now (a stacked renewal starts later); fall back to the earliest one.
    const covering =
      rows.find(
        (r) => r.status === 'active' && r.startsAt && r.startsAt <= now && r.endsAt! > now,
      ) ?? rows.filter((r) => r.status === 'active' && r.endsAt! > now).at(0);
    return {
      status: 'active',
      startsAt: covering?.startsAt ?? null,
      endsAt: end,
      active: true,
      daysLeft: daysLeft(end, now),
    };
  }
  const open = rows.find((r) => r.status === 'paid_awaiting_kyc' || r.status === 'pending_payment');
  if (open)
    return { status: open.status, startsAt: null, endsAt: null, active: false, daysLeft: 0 };

  const latest = [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  if (!latest) return { status: 'none', startsAt: null, endsAt: null, active: false, daysLeft: 0 };
  if (latest.status === 'refunded')
    return { status: 'refunded', startsAt: null, endsAt: null, active: false, daysLeft: 0 };
  // An active row past its end that the sweep hasn't marked yet is already expired.
  const lastEnded = rows
    .filter((r) => (r.status === 'active' || r.status === 'expired') && r.endsAt)
    .sort((a, b) => b.endsAt!.getTime() - a.endsAt!.getTime())[0];
  return {
    status: 'expired',
    startsAt: lastEnded?.startsAt ?? null,
    endsAt: lastEnded?.endsAt ?? null,
    active: false,
    daysLeft: 0,
  };
};

export type PurchaseRefusal = 'already_paid' | 'kyc_suspended' | 'too_early';

export type PurchasePlan =
  | { ok: true; status: 'paid_awaiting_kyc'; startsAt: null; endsAt: null }
  | { ok: true; status: 'active'; startsAt: Date; endsAt: Date }
  | { ok: false; reason: PurchaseRefusal };

/**
 * What a captured payment buys. Before KYC approval the period waits for approval; once approved,
 * a renewal stacks on the current end (within the renew window) or starts now after expiry.
 */
export const planPurchase = (input: {
  kycStatus: KycStatus;
  rows: SubRow[];
  now: Date;
  periodDays: number;
}): PurchasePlan => {
  const { kycStatus, rows, now, periodDays } = input;
  if (kycStatus === 'suspended') return { ok: false, reason: 'kyc_suspended' };
  if (rows.some((r) => r.status === 'paid_awaiting_kyc' || r.status === 'pending_payment'))
    return { ok: false, reason: 'already_paid' };

  if (kycStatus !== 'approved')
    return { ok: true, status: 'paid_awaiting_kyc', startsAt: null, endsAt: null };

  const end = lastPaidEnd(rows);
  if (end && end > now) {
    if (daysLeft(end, now) > RENEW_WINDOW_DAYS) return { ok: false, reason: 'too_early' };
    return { ok: true, status: 'active', startsAt: end, endsAt: addDays(end, periodDays) };
  }
  return { ok: true, status: 'active', startsAt: now, endsAt: addDays(now, periodDays) };
};

/** Whether the app should offer Buy / Renew for this state. */
export const canPurchase = (state: SubscriptionState, kycStatus: KycStatus): boolean => {
  if (kycStatus === 'suspended') return false;
  if (state.status === 'active') return state.daysLeft <= RENEW_WINDOW_DAYS;
  return state.status === 'none' || state.status === 'expired' || state.status === 'refunded';
};

/** Period that starts when KYC is approved for a subscription paid before review. */
export const periodFromApproval = (now: Date, periodDays: number) => ({
  startsAt: now,
  endsAt: addDays(now, periodDays),
});

/** Which reminder (3 or 1 days) is due for a subscription ending at endsAt, if any. */
export const dueReminder = (
  endsAt: Date,
  now: Date,
  sent: { reminded3dAt: Date | null; reminded1dAt: Date | null },
): 3 | 1 | null => {
  if (endsAt <= now) return null;
  const left = endsAt.getTime() - now.getTime();
  if (left <= 1 * DAY_MS && !sent.reminded1dAt) return 1;
  if (left <= 3 * DAY_MS && left > 1 * DAY_MS && !sent.reminded3dAt) return 3;
  return null;
};
