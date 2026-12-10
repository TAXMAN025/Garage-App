import { EventEmitter } from 'node:events';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { JobMechanicLocationPayload } from '@garage/api-client';
import { CLOCK, type Clock } from '../../common/clock.js';
import { appendJobTrail, jobPoints } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { JobStatus } from '../../generated/prisma/client.js';
import { JobEventsService } from '../jobs/job-events.service.js';
import { etaMinutes, haversineM, type Point } from '../jobs/job-geo.js';

interface OnTheWay {
  jobId: string;
  pickup: Point;
}

/** How long a "no job" answer is trusted before asking the database again. */
const RECHECK_MS = 30_000;

/**
 * While a mechanic is on the way (status accepted), every fix becomes a job:mechanic_location
 * for that job's room, and each Postgres-copy fix is added to job_location_trail.
 */
@Injectable()
export class TrackingRelayService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Tracking');
  private readonly bus = new EventEmitter();
  /** mechanicId → their on-the-way job (or null), with when it was looked up. */
  private readonly cache = new Map<string, { job: OnTheWay | null; at: number }>();
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobEvents: JobEventsService,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    // Any status change for a mechanic's job: look it up again on the next fix.
    this.unsubscribe = this.jobEvents.subscribe((e) => {
      if (e.mechanicId) this.cache.delete(e.mechanicId);
    });
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
  }

  onLocation(listener: (p: JobMechanicLocationPayload) => void): () => void {
    this.bus.on('location', listener);
    return () => this.bus.off('location', listener);
  }

  private async onTheWay(mechanicId: string): Promise<OnTheWay | null> {
    const now = this.clock.now();
    const hit = this.cache.get(mechanicId);
    if (hit && (hit.job || now - hit.at < RECHECK_MS)) return hit.job;
    const job = await this.prisma.job.findFirst({
      where: { mechanicId, status: JobStatus.accepted },
      select: { id: true },
    });
    const pickup = job ? (await jobPoints(this.prisma, [job.id])).get(job.id)?.pickup : undefined;
    const value = job && pickup ? { jobId: job.id, pickup } : null;
    this.cache.set(mechanicId, { job: value, at: now });
    return value;
  }

  /** Called for every stored fix; `persisted` when it was also copied to Postgres. */
  async relay(
    mechanicId: string,
    p: Point,
    heading: number | null,
    persisted: boolean,
  ): Promise<void> {
    try {
      const job = await this.onTheWay(mechanicId);
      if (!job) return;
      const now = this.clock.now();
      const distanceM = Math.round(haversineM(p, job.pickup));
      const payload: JobMechanicLocationPayload = {
        jobId: job.jobId,
        lat: p.lat,
        lng: p.lng,
        heading,
        distanceM,
        etaMinutes: etaMinutes(distanceM),
        at: new Date(now).toISOString(),
      };
      this.bus.emit('location', payload);
      if (persisted) await appendJobTrail(this.prisma, job.jobId, p, new Date(now));
    } catch (err) {
      this.logger.warn(`relay failed: ${String(err)}`);
    }
  }
}
