import type { JobStatus } from '../../generated/prisma/client.js';

/**
 * The job status rules from docs/ARCHITECTURE.md ("Job status engine"), as data. Pure: no I/O.
 * JobStateMachine is the only code that applies them.
 */

export type ActorType = 'customer' | 'mechanic' | 'admin' | 'system';

export interface Actor {
  type: ActorType;
  /** User or admin id; absent for the system. */
  id?: string;
}

/** Statuses a job can be cancelled from ("any active"). */
export const CANCELLABLE: readonly JobStatus[] = [
  'searching',
  'accepted',
  'arrived',
  'in_diagnosis',
  'quote_pending',
  'in_progress',
];

/** Who may move a job from one status to another. */
export const TRANSITIONS: Readonly<
  Partial<Record<JobStatus, Partial<Record<JobStatus, readonly ActorType[]>>>>
> = {
  searching: {
    accepted: ['mechanic'],
    no_mechanic: ['system'],
    cancelled: ['customer', 'admin', 'system'],
  },
  accepted: { arrived: ['mechanic'], cancelled: ['customer', 'mechanic', 'admin', 'system'] },
  arrived: { in_diagnosis: ['mechanic'], cancelled: ['customer', 'mechanic', 'admin', 'system'] },
  in_diagnosis: {
    quote_pending: ['mechanic'],
    escalated: ['mechanic', 'admin'],
    cancelled: ['customer', 'mechanic', 'admin', 'system'],
  },
  quote_pending: {
    in_progress: ['customer'],
    in_diagnosis: ['customer'],
    cancelled: ['customer', 'mechanic', 'admin', 'system'],
  },
  in_progress: {
    completed: ['mechanic'],
    escalated: ['mechanic', 'admin'],
    cancelled: ['customer', 'mechanic', 'admin', 'system'],
  },
  completed: { paid: ['system', 'mechanic', 'admin'] },
};

/** Statuses after which the mechanic is free for new offers. */
export const RELEASES_MECHANIC: readonly JobStatus[] = ['paid', 'cancelled', 'escalated'];

export interface JobSnapshot {
  id: string;
  status: JobStatus;
  customerId: string;
  mechanicId: string | null;
}

export interface TransitionMeta {
  /** searching → accepted: the mechanic who won. */
  mechanicId?: string;
  /** cancelled: why (shown to the other party and ops). */
  reason?: string;
  note?: string;
  [key: string]: unknown;
}

export type TransitionErrorCode =
  'illegal_transition' | 'actor_not_allowed' | 'not_your_job' | 'missing_meta';

export class TransitionError extends Error {
  constructor(
    readonly code: TransitionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'TransitionError';
  }
}

/** Column changes for the jobs row (timestamps, assignment, cancellation details). */
export interface JobPatch {
  status: JobStatus;
  mechanicId?: string;
  acceptedAt?: Date;
  arrivedAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  cancelledAt?: Date;
  cancelledBy?: ActorType;
  cancelReason?: string | null;
}

export interface TransitionPlan {
  from: JobStatus;
  to: JobStatus;
  patch: JobPatch;
  /** Mechanic to mark busy with this job (active_job_id). */
  occupyMechanic: string | null;
  /** Mechanic to free (active_job_id = null). */
  releaseMechanic: string | null;
}

/**
 * Decide whether `actor` may move `job` to `to`, and what changes. Throws TransitionError when not.
 * Customers and mechanics may only act on their own jobs; admins and the system on any.
 */
export function planTransition(
  job: JobSnapshot,
  to: JobStatus,
  actor: Actor,
  meta: TransitionMeta,
  now: Date,
): TransitionPlan {
  const allowed = TRANSITIONS[job.status]?.[to];
  if (!allowed)
    throw new TransitionError('illegal_transition', `A job can't go from ${job.status} to ${to}`);
  if (!allowed.includes(actor.type))
    throw new TransitionError(
      'actor_not_allowed',
      `A ${actor.type} can't move a job from ${job.status} to ${to}`,
    );

  if (actor.type === 'customer' && actor.id !== job.customerId)
    throw new TransitionError('not_your_job', 'This is not your booking');
  // The accepting mechanic isn't assigned yet; for every other step they must be the assigned one.
  if (actor.type === 'mechanic' && to !== 'accepted' && actor.id !== job.mechanicId) {
    throw new TransitionError('not_your_job', 'This job is not assigned to you');
  }

  const patch: JobPatch = { status: to };
  let occupyMechanic: string | null = null;

  switch (to) {
    case 'accepted': {
      const mechanicId = meta.mechanicId ?? actor.id;
      if (!mechanicId) throw new TransitionError('missing_meta', 'Accepting needs the mechanic');
      patch.mechanicId = mechanicId;
      patch.acceptedAt = now;
      occupyMechanic = mechanicId;
      break;
    }
    case 'arrived':
      patch.arrivedAt = now;
      break;
    case 'in_diagnosis':
      // Started with the customer's OTP; a rejected quote coming back keeps the original start.
      if (job.status === 'arrived') patch.startedAt = now;
      break;
    case 'completed':
      patch.completedAt = now;
      break;
    case 'cancelled':
      patch.cancelledAt = now;
      patch.cancelledBy = actor.type;
      patch.cancelReason = meta.reason ?? null;
      break;
    default:
      break;
  }

  const releaseMechanic = RELEASES_MECHANIC.includes(to) ? job.mechanicId : null;
  return { from: job.status, to, patch, occupyMechanic, releaseMechanic };
}
