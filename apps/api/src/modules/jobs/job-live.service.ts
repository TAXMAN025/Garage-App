import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { mechanicPosition } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { JobStatus } from '../../generated/prisma/client.js';
import { LOCATION_STORE, type LocationStore } from '../location/location-store.js';
import { etaMinutes, haversineM, type Point } from './job-geo.js';
import type { JobExtras } from './job.mapper.js';
import { startOtpFor } from './start-otp.js';

/** Positions older than this aren't "live" any more. */
export const FRESH_POSITION_MS = 2 * 60_000;

/** Statuses where the customer sees the start code. */
const SHOW_START_CODE: JobStatus[] = [JobStatus.accepted, JobStatus.arrived];

/** Live parts of a job view: the customer's start code, the mechanic's position and ETA. */
@Injectable()
export class JobLiveService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(LOCATION_STORE) private readonly store: LocationStore,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  startOtp(jobId: string): string {
    return startOtpFor(this.env.OTP_HASH_SECRET, jobId);
  }

  /** Latest known position: the live store first, then the Postgres copy; null if stale. */
  async mechanicPoint(mechanicId: string): Promise<{ p: Point; at: number } | null> {
    const live = await this.store.get(mechanicId);
    const pos =
      live ??
      (await mechanicPosition(this.prisma, mechanicId).then((r) =>
        r ? { p: { lat: r.lat, lng: r.lng }, at: r.at.getTime() } : null,
      ));
    if (!pos || this.clock.now() - pos.at > FRESH_POSITION_MS) return null;
    return pos;
  }

  async extras(
    job: { id: string; status: string; mechanicId: string | null },
    pickup: Point,
    viewer: 'customer' | 'mechanic',
  ): Promise<JobExtras> {
    const extras: JobExtras = {};
    const status = job.status as JobStatus;
    if (viewer === 'customer' && SHOW_START_CODE.includes(status))
      extras.startOtp = this.startOtp(job.id);
    if (status === JobStatus.accepted && job.mechanicId) {
      const pos = await this.mechanicPoint(job.mechanicId);
      if (pos) {
        const d = Math.round(haversineM(pos.p, pickup));
        extras.distanceM = d;
        extras.etaMinutes = etaMinutes(d);
        extras.mechanicLocation = { ...pos.p, at: new Date(pos.at).toISOString() };
      }
    }
    return extras;
  }
}
