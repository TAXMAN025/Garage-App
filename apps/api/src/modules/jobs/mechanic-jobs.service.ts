import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Job, PresignedUpload } from '@garage/shared-types';
import type { DiagnosisInput, MechanicJobUploadInput } from '@garage/validation';
import { CLOCK, type Clock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { jobPoints } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { JobStatus } from '../../generated/prisma/client.js';
import { MAX_UPLOAD_BYTES, STORAGE, type StorageService } from '../storage/storage.service.js';
import { ARRIVE_RADIUS_M, haversineM } from './job-geo.js';
import { JobLiveService } from './job-live.service.js';
import { JobStateMachine } from './job-state-machine.js';
import { jobInclude, toJob } from './job.mapper.js';
import { CURRENT_STATUSES } from './jobs.service.js';
import { checkStartOtp, START_OTP_LOCK_MS, START_OTP_MAX_TRIES } from './start-otp.js';

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
const MECHANIC_CURRENT = CURRENT_STATUSES.filter((s) => s !== JobStatus.searching);
const DIAGNOSIS_STATUSES: JobStatus[] = [JobStatus.in_diagnosis];

export const mechanicMediaPrefix = (mechanicId: string, jobId: string) =>
  `job-media/mechanic/${mechanicId}/${jobId}/`;

/**
 * The assigned mechanic's side of a job: arrive (within ~200 m of the pickup), start with the
 * customer's code, record the diagnosis. Status changes go through JobStateMachine.
 */
@Injectable()
export class MechanicJobsService {
  /** jobId → wrong start-code tries (this process). */
  private readonly tries = new Map<string, { count: number; lockedUntil: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly machine: JobStateMachine,
    private readonly live: JobLiveService,
    @Inject(STORAGE) private readonly storage: StorageService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async get(mechanicId: string, jobId: string): Promise<Job> {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, mechanicId },
      include: jobInclude,
    });
    if (!job) throw new NotFoundException('Job not found');
    const points = (await jobPoints(this.prisma, [job.id])).get(job.id);
    if (!points) throw new NotFoundException('Job not found');
    return toJob(job, points, await this.live.extras(job, points.pickup, 'mechanic'));
  }

  /** The job the mechanic is on (accepted → completed), or null. */
  async current(mechanicId: string): Promise<Job | null> {
    const job = await this.prisma.job.findFirst({
      where: { mechanicId, status: { in: MECHANIC_CURRENT } },
      orderBy: { acceptedAt: 'desc' },
      select: { id: true },
    });
    return job ? this.get(mechanicId, job.id) : null;
  }

  private async own(mechanicId: string, jobId: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, mechanicId },
      select: { id: true, status: true },
    });
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  /** Arrived: only within ARRIVE_RADIUS_M of the pickup, by the mechanic's live position. */
  async arrived(mechanicId: string, jobId: string): Promise<Job> {
    await this.own(mechanicId, jobId);
    const pickup = (await jobPoints(this.prisma, [jobId])).get(jobId)?.pickup;
    if (!pickup) throw new NotFoundException('Job not found');
    const pos = await this.live.mechanicPoint(mechanicId);
    if (!pos)
      throw new ConflictException({
        message: 'We can’t see your location. Stay online with location on, then try again.',
        code: 'no_location',
      });
    const distanceM = Math.round(haversineM(pos.p, pickup));
    if (distanceM > ARRIVE_RADIUS_M)
      throw new ConflictException({
        message: `You’re ${distanceM >= 1000 ? `${(distanceM / 1000).toFixed(1)} km` : `${distanceM} m`} from the customer. Get within ${ARRIVE_RADIUS_M} m to mark arrived.`,
        code: 'too_far',
        distanceM,
      });
    await this.machine.transition(
      jobId,
      JobStatus.arrived,
      { type: 'mechanic', id: mechanicId },
      { distanceM },
    );
    return this.get(mechanicId, jobId);
  }

  /** Start: the customer's 4-digit code moves the job to in_diagnosis. */
  async start(mechanicId: string, jobId: string, code: string): Promise<Job> {
    const job = await this.own(mechanicId, jobId);
    if (job.status !== JobStatus.arrived)
      throw new ConflictException({ message: 'Mark arrived first', code: 'illegal_transition' });
    const now = this.clock.now();
    const t = this.tries.get(jobId);
    if (t && t.lockedUntil > now)
      throw new HttpException(
        {
          statusCode: 429,
          message: 'Too many wrong codes. Wait a few minutes, or call support.',
          code: 'too_many_tries',
        },
        429,
      );
    if (!checkStartOtp(this.env.OTP_HASH_SECRET, jobId, code)) {
      const count = (t && t.lockedUntil <= now && t.lockedUntil !== 0 ? 0 : (t?.count ?? 0)) + 1;
      this.tries.set(jobId, {
        count,
        lockedUntil: count >= START_OTP_MAX_TRIES ? now + START_OTP_LOCK_MS : 0,
      });
      throw new BadRequestException({
        message: 'That code is wrong. Ask the customer to check their app.',
        code: 'wrong_code',
        triesLeft: Math.max(0, START_OTP_MAX_TRIES - count),
      });
    }
    this.tries.delete(jobId);
    await this.machine.transition(jobId, JobStatus.in_diagnosis, {
      type: 'mechanic',
      id: mechanicId,
    });
    return this.get(mechanicId, jobId);
  }

  /** Presigned upload for a diagnosis photo of the mechanic's own current job. */
  async createUpload(
    mechanicId: string,
    jobId: string,
    input: MechanicJobUploadInput,
  ): Promise<PresignedUpload> {
    const job = await this.own(mechanicId, jobId);
    if (!DIAGNOSIS_STATUSES.includes(job.status))
      throw new ConflictException({
        message: 'Photos are added during diagnosis',
        code: 'illegal_transition',
      });
    const key = `${mechanicMediaPrefix(mechanicId, jobId)}diagnosis_photo-${randomUUID()}.${EXT[input.contentType]}`;
    return this.storage.presignUpload(key, input.contentType);
  }

  /** Save findings and photos (the customer sees them with the quote, P3.1). */
  async saveDiagnosis(mechanicId: string, jobId: string, input: DiagnosisInput): Promise<Job> {
    const job = await this.own(mechanicId, jobId);
    if (!DIAGNOSIS_STATUSES.includes(job.status))
      throw new ConflictException({
        message: 'The job is not in diagnosis',
        code: 'illegal_transition',
      });
    const prefix = mechanicMediaPrefix(mechanicId, jobId);
    for (const m of input.media) {
      if (!m.fileKey.startsWith(prefix) || m.fileKey.includes('..'))
        throw new ForbiddenException('That file does not belong to this job');
      const size = await this.storage.size(m.fileKey);
      if (size === null)
        throw new BadRequestException('A photo upload did not finish. Add it again.');
      if (size > MAX_UPLOAD_BYTES) throw new BadRequestException('A file is too large');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.job.update({ where: { id: jobId }, data: { diagnosisNotes: input.notes } });
      const existing = new Set(
        (
          await tx.jobMedia.findMany({
            where: { jobId, kind: 'diagnosis_photo' },
            select: { fileKey: true },
          })
        ).map((m) => m.fileKey),
      );
      const fresh = input.media.filter((m) => !existing.has(m.fileKey));
      if (fresh.length)
        await tx.jobMedia.createMany({
          data: fresh.map((m) => ({
            jobId,
            uploadedById: mechanicId,
            kind: 'diagnosis_photo',
            fileKey: m.fileKey,
          })),
        });
    });
    return this.get(mechanicId, jobId);
  }
}
