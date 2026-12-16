import type { Prisma } from '../../generated/prisma/client.js';
import {
  type DbSubscriptionStatus,
  lastPaidEnd,
  periodFromApproval,
  type SubRow,
} from './subscription-rules.js';

type Tx = Prisma.TransactionClient;

/** A mechanic's subscription rows in the shape the pure rules take. */
export const loadRows = async (
  tx: Pick<Tx, 'mechanicSubscription'>,
  mechanicId: string,
): Promise<SubRow[]> => {
  const rows = await tx.mechanicSubscription.findMany({
    where: { mechanicId },
    orderBy: { createdAt: 'asc' },
    select: { status: true, startsAt: true, endsAt: true, createdAt: true },
  });
  return rows.map((r) => ({ ...r, status: r.status as DbSubscriptionStatus }));
};

/**
 * Keep mechanic_profiles.subscription_active_until (read by matching and the online check) equal
 * to the end of the furthest active period. Call in the same transaction as any subscription change.
 */
export const syncActiveUntil = async (tx: Tx, mechanicId: string): Promise<Date | null> => {
  const end = lastPaidEnd(await loadRows(tx, mechanicId));
  await tx.mechanicProfile.updateMany({
    where: { userId: mechanicId },
    data: { subscriptionActiveUntil: end },
  });
  return end;
};

/**
 * KYC approved: a subscription paid before review starts its period now. Runs inside the KYC
 * decision transaction. Returns false when nothing was waiting (the mechanic buys from home).
 */
export const activateOnKycApproval = async (
  tx: Tx,
  mechanicId: string,
  now: Date,
): Promise<boolean> => {
  const waiting = await tx.mechanicSubscription.findFirst({
    where: { mechanicId, status: 'paid_awaiting_kyc' },
    include: { plan: { select: { periodDays: true } } },
  });
  if (!waiting) return false;
  const period = periodFromApproval(now, waiting.plan.periodDays);
  await tx.mechanicSubscription.update({
    where: { id: waiting.id },
    data: { status: 'active', ...period },
  });
  await syncActiveUntil(tx, mechanicId);
  return true;
};

/** Paid and usable for KYC: waiting for approval, or already active (resubmitting). */
export const hasPaidForKyc = async (
  tx: Pick<Tx, 'mechanicSubscription'>,
  mechanicId: string,
): Promise<boolean> =>
  (await tx.mechanicSubscription.count({
    where: { mechanicId, status: { in: ['paid_awaiting_kyc', 'active'] } },
  })) > 0;
