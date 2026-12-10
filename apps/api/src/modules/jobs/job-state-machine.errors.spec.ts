import type { PrismaService } from '../../database/prisma.service.js';
import { FakeClock } from '../auth/testing.js';
import { JobEventsService } from './job-events.service.js';
import { JobStateMachine } from './job-state-machine.js';

// Unexpected errors from the rules (bugs) must surface as-is, not as a 4xx.
vi.mock('./job-transitions.js', () => ({
  planTransition: () => {
    throw new TypeError('boom');
  },
  TransitionError: class TransitionError extends Error {},
}));

describe('JobStateMachine (unexpected errors)', () => {
  it('rethrows errors that are not transition refusals', async () => {
    const tx = {
      $queryRaw: async () => [
        { id: 'job-1', status: 'accepted', customer_id: 'c', mechanic_id: 'm' },
      ],
    };
    const prisma = {
      $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    } as unknown as PrismaService;
    const machine = new JobStateMachine(prisma, new JobEventsService(), new FakeClock());
    await expect(machine.transition('job-1', 'arrived', { type: 'system' })).rejects.toBeInstanceOf(
      TypeError,
    );
  });
});
