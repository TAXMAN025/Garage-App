import { NotFoundException } from '@nestjs/common';
import type { JobStatus } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../database/prisma.service.js';
import { FakeClock } from '../auth/testing.js';
import { JobEventsService } from './job-events.service.js';
import { JobStateMachine, JobTransitionException } from './job-state-machine.js';

interface Row {
  id: string;
  status: JobStatus;
  customer_id: string;
  mechanic_id: string | null;
}

/** Minimal stand-in for the Prisma calls the state machine makes. */
function setup(row: Row | null, opts: { mechanicFree?: boolean } = {}) {
  const writes: { job: unknown[]; events: unknown[]; mechanics: unknown[] } = {
    job: [],
    events: [],
    mechanics: [],
  };
  const tx = {
    $queryRaw: vi.fn(async (strings: TemplateStringsArray, id: string) => {
      expect(strings.join('?')).toMatch(/FOR UPDATE/);
      return row && row.id === id ? [{ ...row }] : [];
    }),
    job: { update: vi.fn(async (a: unknown) => void writes.job.push(a)) },
    mechanicProfile: {
      updateMany: vi.fn(async (a: { where: { activeJobId: string | null } }) => {
        writes.mechanics.push(a);
        return { count: a.where.activeJobId === null && opts.mechanicFree === false ? 0 : 1 };
      }),
    },
    jobStatusEvent: { create: vi.fn(async (a: unknown) => void writes.events.push(a)) },
  };
  const prisma = {
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
  } as unknown as PrismaService;
  const events = new JobEventsService();
  const published: unknown[] = [];
  events.subscribe((e) => void published.push(e));
  const machine = new JobStateMachine(prisma, events, new FakeClock(Date.UTC(2026, 11, 10, 10)));
  return { machine, writes, published, tx };
}

const row = (status: JobStatus, mechanic_id: string | null = 'mech-1'): Row => ({
  id: 'job-1',
  status,
  customer_id: 'cust-1',
  mechanic_id,
});

describe('JobStateMachine.transition', () => {
  it('locks the row, updates the job, writes the event, then publishes', async () => {
    const { machine, writes, published, tx } = setup(row('accepted'));
    const res = await machine.transition(
      'job-1',
      'arrived',
      { type: 'mechanic', id: 'mech-1' },
      { note: 'At the gate', distanceM: 120 },
    );
    expect(res).toMatchObject({ jobId: 'job-1', from: 'accepted', to: 'arrived' });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(writes.job).toEqual([
      { where: { id: 'job-1' }, data: expect.objectContaining({ status: 'arrived' }) },
    ]);
    expect(writes.events).toEqual([
      {
        data: expect.objectContaining({
          fromStatus: 'accepted',
          toStatus: 'arrived',
          actorType: 'mechanic',
          actorId: 'mech-1',
          note: 'At the gate',
          meta: { distanceM: 120 },
        }),
      },
    ]);
    expect(published).toEqual([
      expect.objectContaining({
        jobId: 'job-1',
        from: 'accepted',
        to: 'arrived',
        customerId: 'cust-1',
        mechanicId: 'mech-1',
      }),
    ]);
  });

  it('accept: marks the mechanic busy and reports them on the event', async () => {
    const { machine, writes, published } = setup(row('searching', null));
    await machine.transition('job-1', 'accepted', { type: 'mechanic', id: 'mech-7' });
    expect(writes.mechanics).toEqual([
      { where: { userId: 'mech-7', activeJobId: null }, data: { activeJobId: 'job-1' } },
    ]);
    expect(writes.events[0]).toEqual({
      data: expect.objectContaining({ note: null, meta: undefined, actorId: 'mech-7' }),
    });
    expect(published[0]).toMatchObject({ mechanicId: 'mech-7' });
  });

  it('accept: refuses a mechanic who is already on a job, and publishes nothing', async () => {
    const { machine, published } = setup(row('searching', null), { mechanicFree: false });
    await expect(
      machine.transition('job-1', 'accepted', { type: 'mechanic', id: 'mech-7' }),
    ).rejects.toMatchObject({ status: 409 });
    expect(published).toEqual([]);
  });

  it('cancel: frees the mechanic and keeps the reason as the note', async () => {
    const { machine, writes } = setup(row('arrived'));
    await machine.transition(
      'job-1',
      'cancelled',
      { type: 'customer', id: 'cust-1' },
      { reason: 'Found help nearby' },
    );
    expect(writes.mechanics).toEqual([
      { where: { userId: 'mech-1', activeJobId: 'job-1' }, data: { activeJobId: null } },
    ]);
    expect(writes.events[0]).toEqual({
      data: expect.objectContaining({ note: 'Found help nearby', actorType: 'customer' }),
    });
  });

  it('runs caller effects inside the transaction with the plan', async () => {
    const { machine } = setup(row('quote_pending'));
    const effects = vi.fn(async () => undefined);
    await machine.transition(
      'job-1',
      'in_progress',
      { type: 'customer', id: 'cust-1' },
      {},
      effects,
    );
    expect(effects).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ from: 'quote_pending', to: 'in_progress' }),
    );
  });

  it('publishes nothing when an effect fails (the transaction rolls back)', async () => {
    const { machine, published } = setup(row('quote_pending'));
    await expect(
      machine.transition(
        'job-1',
        'in_progress',
        { type: 'customer', id: 'cust-1' },
        {},
        async () => {
          throw new Error('quote vanished');
        },
      ),
    ).rejects.toThrow('quote vanished');
    expect(published).toEqual([]);
  });

  it('records system changes with no actor id (search exhausted → no_mechanic)', async () => {
    const { machine, writes, published } = setup(row('searching', null));
    await machine.transition('job-1', 'no_mechanic', { type: 'system' }, { radiusM: 15000 });
    expect(writes.events[0]).toEqual({
      data: expect.objectContaining({
        actorType: 'system',
        actorId: null,
        meta: { radiusM: 15000 },
      }),
    });
    expect(writes.mechanics).toEqual([]);
    expect(published[0]).toMatchObject({ to: 'no_mechanic', mechanicId: null });
  });

  it('404s an unknown job', async () => {
    const { machine } = setup(null);
    await expect(machine.transition('job-x', 'arrived', { type: 'system' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([
    ['illegal_transition', 409, row('paid'), 'arrived', { type: 'admin', id: 'a' }],
    ['actor_not_allowed', 403, row('accepted'), 'arrived', { type: 'customer', id: 'cust-1' }],
    ['not_your_job', 404, row('accepted'), 'arrived', { type: 'mechanic', id: 'mech-2' }],
    ['missing_meta', 400, row('searching', null), 'accepted', { type: 'mechanic' }],
  ] as const)('refuses with a typed %s error (%i)', async (code, status, r, to, actor) => {
    const { machine, writes, published } = setup(r);
    const err = await machine.transition('job-1', to, actor).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(JobTransitionException);
    expect(err).toMatchObject({ code, status });
    expect(writes.job).toEqual([]);
    expect(published).toEqual([]);
  });
});
