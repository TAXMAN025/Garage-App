import {
  addDays,
  canPurchase,
  currentState,
  DAY_MS,
  daysLeft,
  dueReminder,
  periodFromApproval,
  planPurchase,
  type SubRow,
} from './subscription-rules.js';

const NOW = new Date(Date.UTC(2026, 11, 16, 6, 0, 0));
const at = (days: number) => addDays(NOW, days);
const row = (r: Partial<SubRow> & Pick<SubRow, 'status'>): SubRow => ({
  startsAt: null,
  endsAt: null,
  createdAt: at(-60),
  ...r,
});

describe('daysLeft', () => {
  it('rounds up partial days and is 0 once ended', () => {
    expect(daysLeft(new Date(NOW.getTime() + 23 * 60 * 60 * 1000), NOW)).toBe(1);
    expect(daysLeft(at(30), NOW)).toBe(30);
    expect(daysLeft(NOW, NOW)).toBe(0);
    expect(daysLeft(at(-1), NOW)).toBe(0);
    expect(daysLeft(null, NOW)).toBe(0);
  });
});

describe('planPurchase', () => {
  const base = { now: NOW, periodDays: 30 };

  it('before KYC approval: paid, the 30 days wait for approval', () => {
    for (const kycStatus of ['pending', 'submitted', 'rejected'] as const) {
      expect(planPurchase({ ...base, kycStatus, rows: [] })).toEqual({
        ok: true,
        status: 'paid_awaiting_kyc',
        startsAt: null,
        endsAt: null,
      });
    }
  });

  it('refuses a second payment while one waits for KYC or for the gateway', () => {
    for (const status of ['paid_awaiting_kyc', 'pending_payment'] as const) {
      expect(planPurchase({ ...base, kycStatus: 'submitted', rows: [row({ status })] })).toEqual({
        ok: false,
        reason: 'already_paid',
      });
    }
  });

  it('refuses a suspended mechanic', () => {
    expect(planPurchase({ ...base, kycStatus: 'suspended', rows: [] })).toEqual({
      ok: false,
      reason: 'kyc_suspended',
    });
  });

  it('approved with nothing or an expired plan: 30 days from now', () => {
    const expired = row({ status: 'expired', startsAt: at(-40), endsAt: at(-10) });
    for (const rows of [[], [expired]]) {
      expect(planPurchase({ ...base, kycStatus: 'approved', rows })).toEqual({
        ok: true,
        status: 'active',
        startsAt: NOW,
        endsAt: at(30),
      });
    }
  });

  it('an active row past its end (not swept yet) counts as expired', () => {
    const stale = row({ status: 'active', startsAt: at(-31), endsAt: at(-1) });
    expect(planPurchase({ ...base, kycStatus: 'approved', rows: [stale] })).toMatchObject({
      startsAt: NOW,
      endsAt: at(30),
    });
  });

  it('renewing in the last 7 days stacks 30 days on the current end', () => {
    const current = row({ status: 'active', startsAt: at(-25), endsAt: at(5) });
    expect(planPurchase({ ...base, kycStatus: 'approved', rows: [current] })).toEqual({
      ok: true,
      status: 'active',
      startsAt: at(5),
      endsAt: at(35),
    });
  });

  it('refuses renewing earlier than the last 7 days, or twice', () => {
    const current = row({ status: 'active', startsAt: at(-10), endsAt: at(20) });
    expect(planPurchase({ ...base, kycStatus: 'approved', rows: [current] })).toEqual({
      ok: false,
      reason: 'too_early',
    });
    const renewed = [
      row({ status: 'active', startsAt: at(-25), endsAt: at(5) }),
      row({ status: 'active', startsAt: at(5), endsAt: at(35) }),
    ];
    expect(planPurchase({ ...base, kycStatus: 'approved', rows: renewed })).toEqual({
      ok: false,
      reason: 'too_early',
    });
  });
});

describe('currentState', () => {
  it('none when nothing was bought', () => {
    expect(currentState([], NOW)).toMatchObject({ status: 'none', active: false, daysLeft: 0 });
  });

  it('waiting for KYC', () => {
    expect(currentState([row({ status: 'paid_awaiting_kyc' })], NOW)).toMatchObject({
      status: 'paid_awaiting_kyc',
      active: false,
      endsAt: null,
    });
  });

  it('active shows the covering period start and the furthest end', () => {
    const rows = [
      row({ status: 'expired', startsAt: at(-55), endsAt: at(-25) }),
      row({ status: 'active', startsAt: at(-25), endsAt: at(5) }),
      row({ status: 'active', startsAt: at(5), endsAt: at(35) }),
    ];
    expect(currentState(rows, NOW)).toEqual({
      status: 'active',
      startsAt: at(-25),
      endsAt: at(35),
      active: true,
      daysLeft: 35,
    });
  });

  it('expired after the end, even before the sweep marks it', () => {
    const rows = [row({ status: 'active', startsAt: at(-31), endsAt: at(-1) })];
    expect(currentState(rows, NOW)).toMatchObject({
      status: 'expired',
      active: false,
      endsAt: at(-1),
    });
  });

  it('refunded when the last one was refunded', () => {
    expect(currentState([row({ status: 'refunded' })], NOW)).toMatchObject({
      status: 'refunded',
    });
  });

  it('ends exactly now = not active', () => {
    const rows = [row({ status: 'active', startsAt: at(-30), endsAt: NOW })];
    expect(currentState(rows, NOW).active).toBe(false);
  });
});

describe('canPurchase', () => {
  const state = (rows: SubRow[]) => currentState(rows, NOW);
  it('can buy when nothing, expired or refunded; not while waiting for KYC', () => {
    expect(canPurchase(state([]), 'pending')).toBe(true);
    expect(
      canPurchase(
        state([row({ status: 'expired', startsAt: at(-40), endsAt: at(-10) })]),
        'approved',
      ),
    ).toBe(true);
    expect(canPurchase(state([row({ status: 'refunded' })]), 'rejected')).toBe(true);
    expect(canPurchase(state([row({ status: 'paid_awaiting_kyc' })]), 'submitted')).toBe(false);
  });

  it('active: only in the last 7 days; never when suspended', () => {
    expect(
      canPurchase(state([row({ status: 'active', startsAt: at(-23), endsAt: at(7) })]), 'approved'),
    ).toBe(true);
    expect(
      canPurchase(state([row({ status: 'active', startsAt: at(-22), endsAt: at(8) })]), 'approved'),
    ).toBe(false);
    expect(canPurchase(state([]), 'suspended')).toBe(false);
  });
});

describe('periodFromApproval', () => {
  it('starts at approval and lasts the plan period', () => {
    expect(periodFromApproval(NOW, 30)).toEqual({ startsAt: NOW, endsAt: at(30) });
  });
});

describe('dueReminder', () => {
  const none = { reminded3dAt: null, reminded1dAt: null };
  it('3 days before, then 1 day before, each once', () => {
    expect(dueReminder(at(4), NOW, none)).toBeNull();
    expect(dueReminder(at(3), NOW, none)).toBe(3);
    expect(dueReminder(at(2), NOW, { ...none, reminded3dAt: NOW })).toBeNull();
    expect(dueReminder(at(1), NOW, { ...none, reminded3dAt: NOW })).toBe(1);
    expect(dueReminder(at(1), NOW, { reminded3dAt: NOW, reminded1dAt: NOW })).toBeNull();
  });

  it('skips straight to the 1-day reminder if the 3-day one was missed', () => {
    expect(dueReminder(new Date(NOW.getTime() + 0.5 * DAY_MS), NOW, none)).toBe(1);
  });

  it('nothing after the end', () => {
    expect(dueReminder(NOW, NOW, none)).toBeNull();
  });
});
