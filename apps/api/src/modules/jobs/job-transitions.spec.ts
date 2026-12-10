import type { JobStatus } from '../../generated/prisma/client.js';
import {
  type Actor,
  type ActorType,
  CANCELLABLE,
  type JobSnapshot,
  planTransition,
  RELEASES_MECHANIC,
  TransitionError,
  TRANSITIONS,
} from './job-transitions.js';

const NOW = new Date('2026-12-10T10:00:00Z');
const ALL: JobStatus[] = [
  'searching',
  'no_mechanic',
  'accepted',
  'arrived',
  'in_diagnosis',
  'quote_pending',
  'in_progress',
  'completed',
  'paid',
  'cancelled',
  'escalated',
];
const ACTORS: ActorType[] = ['customer', 'mechanic', 'admin', 'system'];

const job = (
  status: JobStatus,
  mechanicId: string | null = status === 'searching' ? null : 'mech-1',
): JobSnapshot => ({
  id: 'job-1',
  status,
  customerId: 'cust-1',
  mechanicId,
});
const actorOf = (type: ActorType): Actor =>
  type === 'customer'
    ? { type, id: 'cust-1' }
    : type === 'mechanic'
      ? { type, id: 'mech-1' }
      : type === 'admin'
        ? { type, id: 'adm-1' }
        : { type };

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    if (e instanceof TransitionError) return e.code;
    throw e;
  }
  return 'ok';
};

describe('transition table (docs/ARCHITECTURE.md)', () => {
  const allowed = Object.entries(TRANSITIONS).flatMap(([from, tos]) =>
    Object.entries(tos ?? {}).flatMap(([to, actors]) =>
      (actors ?? []).map((a) => [from, to, a] as [JobStatus, JobStatus, ActorType]),
    ),
  );

  it('matches the documented edges', () => {
    const edges = [...new Set(allowed.map(([f, t]) => `${f}→${t}`))].sort();
    expect(edges).toEqual(
      [
        'searching→accepted',
        'searching→no_mechanic',
        'accepted→arrived',
        'arrived→in_diagnosis',
        'in_diagnosis→quote_pending',
        'quote_pending→in_progress',
        'quote_pending→in_diagnosis',
        'in_progress→escalated',
        'in_diagnosis→escalated',
        'in_progress→completed',
        'completed→paid',
        ...CANCELLABLE.map((s) => `${s}→cancelled`),
      ].sort(),
    );
  });

  it.each(allowed)('%s → %s by %s is allowed', (from, to, actor) => {
    const plan = planTransition(job(from), to, actorOf(actor), { reason: 'r' }, NOW);
    expect(plan).toMatchObject({ from, to, patch: { status: to } });
  });

  it('rejects every pair not in the table', () => {
    for (const from of ALL) {
      for (const to of ALL) {
        if (TRANSITIONS[from]?.[to]) continue;
        expect(code(() => planTransition(job(from), to, actorOf('admin'), {}, NOW))).toBe(
          'illegal_transition',
        );
      }
    }
  });

  it('has no way out of paid, cancelled, no_mechanic or escalated', () => {
    for (const s of ['paid', 'cancelled', 'no_mechanic', 'escalated'] as JobStatus[])
      expect(TRANSITIONS[s]).toBeUndefined();
  });

  it('rejects actors not listed for a step', () => {
    for (const [from, tos] of Object.entries(TRANSITIONS) as [
      JobStatus,
      Record<string, ActorType[]>,
    ][]) {
      for (const [to, actors] of Object.entries(tos) as [JobStatus, ActorType[]][]) {
        for (const a of ACTORS.filter((x) => !actors.includes(x))) {
          expect(code(() => planTransition(job(from), to, actorOf(a), {}, NOW))).toBe(
            'actor_not_allowed',
          );
        }
      }
    }
  });
});

describe('ownership', () => {
  it("refuses a customer acting on someone else's job", () => {
    expect(
      code(() =>
        planTransition(job('searching'), 'cancelled', { type: 'customer', id: 'other' }, {}, NOW),
      ),
    ).toBe('not_your_job');
  });

  it('refuses a mechanic who is not assigned', () => {
    expect(
      code(() =>
        planTransition(job('accepted'), 'arrived', { type: 'mechanic', id: 'mech-2' }, {}, NOW),
      ),
    ).toBe('not_your_job');
  });

  it('lets any mechanic accept a searching job (nobody is assigned yet)', () => {
    expect(
      planTransition(job('searching'), 'accepted', { type: 'mechanic', id: 'mech-9' }, {}, NOW)
        .occupyMechanic,
    ).toBe('mech-9');
  });
});

describe('side effects of each step', () => {
  it('accepted: assigns the mechanic, stamps accepted_at, marks them busy (meta wins over actor id)', () => {
    const p = planTransition(
      job('searching'),
      'accepted',
      { type: 'mechanic', id: 'mech-1' },
      { mechanicId: 'mech-1' },
      NOW,
    );
    expect(p.patch).toEqual({ status: 'accepted', mechanicId: 'mech-1', acceptedAt: NOW });
    expect(p.occupyMechanic).toBe('mech-1');
    expect(p.releaseMechanic).toBeNull();
  });

  it('accepted: needs a mechanic id', () => {
    expect(
      code(() => planTransition(job('searching'), 'accepted', { type: 'mechanic' }, {}, NOW)),
    ).toBe('missing_meta');
  });

  it('arrived / completed stamp their times', () => {
    expect(
      planTransition(job('accepted'), 'arrived', actorOf('mechanic'), {}, NOW).patch.arrivedAt,
    ).toBe(NOW);
    expect(
      planTransition(job('in_progress'), 'completed', actorOf('mechanic'), {}, NOW).patch
        .completedAt,
    ).toBe(NOW);
  });

  it('in_diagnosis: started_at only when starting with the OTP, not after a rejected quote', () => {
    expect(
      planTransition(job('arrived'), 'in_diagnosis', actorOf('mechanic'), {}, NOW).patch.startedAt,
    ).toBe(NOW);
    expect(
      planTransition(job('quote_pending'), 'in_diagnosis', actorOf('customer'), {}, NOW).patch
        .startedAt,
    ).toBeUndefined();
  });

  it('cancelled: who, when and why; reason optional', () => {
    expect(
      planTransition(
        job('accepted'),
        'cancelled',
        actorOf('customer'),
        { reason: 'Booked by mistake' },
        NOW,
      ).patch,
    ).toEqual({
      status: 'cancelled',
      cancelledAt: NOW,
      cancelledBy: 'customer',
      cancelReason: 'Booked by mistake',
    });
    expect(
      planTransition(job('searching'), 'cancelled', actorOf('system'), {}, NOW).patch.cancelReason,
    ).toBeNull();
  });

  it('frees the mechanic on paid, cancelled and escalated only', () => {
    expect(RELEASES_MECHANIC).toEqual(['paid', 'cancelled', 'escalated']);
    expect(
      planTransition(job('completed'), 'paid', actorOf('system'), {}, NOW).releaseMechanic,
    ).toBe('mech-1');
    expect(
      planTransition(job('in_progress'), 'escalated', actorOf('admin'), {}, NOW).releaseMechanic,
    ).toBe('mech-1');
    expect(
      planTransition(job('arrived'), 'cancelled', actorOf('mechanic'), {}, NOW).releaseMechanic,
    ).toBe('mech-1');
    expect(
      planTransition(job('searching'), 'cancelled', actorOf('customer'), {}, NOW).releaseMechanic,
    ).toBeNull();
    expect(
      planTransition(job('accepted'), 'arrived', actorOf('mechanic'), {}, NOW).releaseMechanic,
    ).toBeNull();
    expect(
      planTransition(job('in_diagnosis'), 'quote_pending', actorOf('mechanic'), {}, NOW).patch,
    ).toEqual({ status: 'quote_pending' });
  });
});
