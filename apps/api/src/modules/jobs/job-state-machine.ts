import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JobStatus as SharedJobStatus } from '@garage/shared-types';
import { CLOCK, type Clock } from '../../common/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { JobStatus, Prisma } from '../../generated/prisma/client.js';
import { JobEventsService } from './job-events.service.js';
import {
  type Actor,
  planTransition,
  TransitionError,
  type TransitionMeta,
  type TransitionPlan,
} from './job-transitions.js';

/** Extra work that must commit together with the status change (offers lost, quote approved, ledger…). */
export type TransitionEffects = (
  tx: Prisma.TransactionClient,
  plan: TransitionPlan,
) => Promise<void>;

export interface TransitionResult {
  jobId: string;
  from: JobStatus;
  to: JobStatus;
  at: Date;
}

/** The typed HTTP error for a refused transition; `code` tells the app why. */
export class JobTransitionException extends HttpException {
  constructor(
    readonly code: TransitionError['code'],
    message: string,
  ) {
    const status = {
      illegal_transition: 409,
      actor_not_allowed: 403,
      not_your_job: 404,
      missing_meta: 400,
    }[code];
    super({ statusCode: status, message, code }, status);
  }
}

/**
 * The only place a job's status changes (CLAUDE.md). One transaction: lock the job row
 * (SELECT … FOR UPDATE, so two accepts can't both win), check the transition and the actor,
 * update the job and the mechanic's active job, write job_status_events, run the caller's effects.
 * Listeners (socket, push) are told only after the commit.
 */
@Injectable()
export class JobStateMachine {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: JobEventsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async transition(
    jobId: string,
    to: JobStatus,
    actor: Actor,
    meta: TransitionMeta = {},
    effects?: TransitionEffects,
  ): Promise<TransitionResult> {
    const at = new Date(this.clock.now());
    const done = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        { id: string; status: JobStatus; customer_id: string; mechanic_id: string | null }[]
      >`
        SELECT id, status, customer_id, mechanic_id FROM jobs WHERE id = ${jobId}::uuid FOR UPDATE`;
      const row = rows[0];
      if (!row) throw new NotFoundException('Job not found');

      let plan: TransitionPlan;
      try {
        plan = planTransition(
          {
            id: row.id,
            status: row.status,
            customerId: row.customer_id,
            mechanicId: row.mechanic_id,
          },
          to,
          actor,
          meta,
          at,
        );
      } catch (e) {
        if (e instanceof TransitionError) throw new JobTransitionException(e.code, e.message);
        throw e;
      }

      await tx.job.update({ where: { id: jobId }, data: plan.patch });
      if (plan.occupyMechanic) {
        const busy = await tx.mechanicProfile.updateMany({
          where: { userId: plan.occupyMechanic, activeJobId: null },
          data: { activeJobId: jobId },
        });
        if (busy.count !== 1)
          throw new ConflictException({
            message: 'Mechanic is already on another job',
            code: 'mechanic_busy',
          });
      }
      if (plan.releaseMechanic) {
        await tx.mechanicProfile.updateMany({
          where: { userId: plan.releaseMechanic, activeJobId: jobId },
          data: { activeJobId: null },
        });
      }
      // Anything beyond the known fields is kept on the event for the audit trail.
      const extra = Object.fromEntries(
        Object.entries(meta).filter(([k]) => !['mechanicId', 'reason', 'note'].includes(k)),
      );
      await tx.jobStatusEvent.create({
        data: {
          jobId,
          fromStatus: plan.from,
          toStatus: plan.to,
          actorType: actor.type,
          actorId: actor.id ?? null,
          note: meta.note ?? meta.reason ?? null,
          meta: Object.keys(extra).length ? (extra as Prisma.InputJsonObject) : undefined,
          createdAt: at,
        },
      });
      if (effects) await effects(tx, plan);
      return {
        customerId: row.customer_id,
        mechanicId: plan.patch.mechanicId ?? row.mechanic_id,
        from: plan.from,
      };
    });

    this.events.publish({
      jobId,
      from: done.from as SharedJobStatus,
      to: to as SharedJobStatus,
      at: at.toISOString(),
      customerId: done.customerId,
      mechanicId: done.mechanicId,
      actor,
    });
    return { jobId, from: done.from, to, at };
  }
}
