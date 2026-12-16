import type { MechanicSubscription, SubscriptionPurchaseResult } from '@garage/shared-types';
import { create } from 'zustand';

const DAY = 24 * 60 * 60 * 1000;

export const mockPlan: MechanicSubscription['plan'] = {
  code: 'monthly',
  name: 'Garage Pro monthly',
  price: 79900,
  periodDays: 30,
};

const none: MechanicSubscription = {
  status: 'none',
  plan: mockPlan,
  startsAt: null,
  endsAt: null,
  daysLeft: 0,
  active: false,
  canPurchase: true,
  paymentMode: 'mock',
};

/** An approved mechanic's plan with `days` left (the mock approved account starts here). */
export const activeSubscription = (days = 24, now = Date.now()): MechanicSubscription => ({
  ...none,
  status: 'active',
  startsAt: new Date(now - (30 - days) * DAY).toISOString(),
  endsAt: new Date(now + days * DAY).toISOString(),
  daysLeft: days,
  active: true,
  canPurchase: days <= 7,
});

/**
 * Mock subscription state, so buying in the mock app changes what the screens show. Keyed by
 * nothing: there is one mock mechanic at a time (the dev role switch).
 */
interface MockSubscriptionState {
  sub: MechanicSubscription | null;
  set: (sub: MechanicSubscription | null) => void;
}

export const useMockSubscription = create<MockSubscriptionState>((set) => ({
  sub: null,
  set: (sub) => set({ sub }),
}));

/** What GET /mechanic/subscription returns in mock mode for a mechanic in this KYC state. */
export function mockSubscriptionFor(approved: boolean): MechanicSubscription {
  const stored = useMockSubscription.getState().sub;
  // Like the server: approval starts a plan that was paid before review.
  if (approved && stored?.status === 'paid_awaiting_kyc') {
    const started = activeSubscription(30);
    useMockSubscription.getState().set(started);
    return started;
  }
  return stored ?? (approved ? activeSubscription() : none);
}

/** Mock purchase: before approval the period waits for KYC; after, 30 days (stacked on renewals). */
export function mockPurchase(approved: boolean): SubscriptionPurchaseResult {
  const current = mockSubscriptionFor(approved);
  const now = Date.now();
  let sub: MechanicSubscription;
  if (!approved) {
    sub = { ...none, status: 'paid_awaiting_kyc', canPurchase: false };
  } else {
    const from = current.active && current.endsAt ? Date.parse(current.endsAt) : now;
    const endsAt = from + 30 * DAY;
    const daysLeft = Math.ceil((endsAt - now) / DAY);
    sub = {
      ...none,
      status: 'active',
      startsAt: current.active ? current.startsAt : new Date(now).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
      daysLeft,
      active: true,
      canPurchase: daysLeft <= 7,
    };
  }
  useMockSubscription.getState().set(sub);
  return {
    subscription: sub,
    payment: { id: `mock-pay-${now}`, status: 'captured', amount: mockPlan.price, gateway: 'mock' },
  };
}
