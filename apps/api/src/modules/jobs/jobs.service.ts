import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Job, PresignedUpload } from '@garage/shared-types';
import type { JobCreateInput, JobMediaUploadInput } from '@garage/validation';
import { findZoneForPoint, insertJob, jobPoints } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { JobStatus, Prisma } from '../../generated/prisma/client.js';
import { vehicleTypeToDb } from '../customer/vehicles.service.js';
import { PricingService } from '../pricing/pricing.service.js';
import { MAX_UPLOAD_BYTES, STORAGE, type StorageService } from '../storage/storage.service.js';
import { newJobCode } from './job-code.js';
import { JobEventsService } from './job-events.service.js';
import { JobStateMachine } from './job-state-machine.js';
import { JobLiveService } from './job-live.service.js';
import { jobInclude, toJob } from './job.mapper.js';

/** A customer can have one of these at a time (matches the one_active_job_per_customer index). */
export const ACTIVE_STATUSES: JobStatus[] = [
  JobStatus.searching,
  JobStatus.accepted,
  JobStatus.arrived,
  JobStatus.in_diagnosis,
  JobStatus.quote_pending,
  JobStatus.in_progress,
];
/** Shown to the customer as their current job (adds "completed, awaiting payment"). */
export const CURRENT_STATUSES: JobStatus[] = [...ACTIVE_STATUSES, JobStatus.completed];

const EXT: Record<JobMediaUploadInput['contentType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/mpeg': 'mp3',
};

export const jobMediaPrefix = (customerId: string) => `job-media/${customerId}/`;

/** True when a DB error names the given constraint (raw inserts surface it in the message). */
const violates = (e: unknown, constraint: string) =>
  (e instanceof Prisma.PrismaClientKnownRequestError &&
    JSON.stringify(e.meta ?? {}).includes(constraint)) ||
  (e instanceof Error && e.message.includes(constraint));

@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pricing: PricingService,
    private readonly machine: JobStateMachine,
    private readonly events: JobEventsService,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly live: JobLiveService,
  ) {}

  /** Customer cancels their booking (through the state machine; fee rules arrive with payments). */
  async cancel(customerId: string, jobId: string, reason: string): Promise<Job> {
    await this.machine.transition(
      jobId,
      JobStatus.cancelled,
      { type: 'customer', id: customerId },
      { reason },
    );
    return this.get(customerId, jobId);
  }

  /** Presigned upload for an issue photo or voice note, before the job exists. */
  createMediaUpload(customerId: string, input: JobMediaUploadInput): Promise<PresignedUpload> {
    const key = `${jobMediaPrefix(customerId)}${input.kind}-${randomUUID()}.${EXT[input.contentType]}`;
    return this.storage.presignUpload(key, input.contentType);
  }

  /**
   * Create a booking in 'searching'. The price comes only from the signed snapshot the customer
   * accepted; the job, its media and its first status event are written in one transaction.
   * Matching (offers to mechanics) starts in P2.3.
   */
  async create(customerId: string, input: JobCreateInput): Promise<Job> {
    const snap = await this.pricing.verifySnapshot(input.priceSnapshotId, customerId);
    if (snap.serviceId !== input.serviceId)
      throw new BadRequestException('The estimate is for a different service');

    const customer = await this.prisma.user.findUniqueOrThrow({
      where: { id: customerId },
      select: { phoneVerifiedAt: true, status: true },
    });
    if (!customer.phoneVerifiedAt)
      throw new ForbiddenException({
        message: 'Verify your mobile number before booking',
        code: 'phone_required',
      });

    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: input.vehicleId, customerId, deletedAt: null },
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    if (vehicle.type !== vehicleTypeToDb(snap.vehicleType))
      throw new BadRequestException('The estimate is for a different vehicle type');

    const zone = await findZoneForPoint(this.prisma, input.location);
    if (!zone || zone.id !== snap.zoneId) {
      throw new BadRequestException({
        message: 'Your location changed. Check the estimate again.',
        code: 'estimate_stale',
      });
    }
    if (snap.distanceKm !== null && !input.dropLocation)
      throw new BadRequestException('Add where the vehicle should be taken');

    for (const m of input.media) {
      if (!m.fileKey.startsWith(jobMediaPrefix(customerId)) || m.fileKey.includes('..'))
        throw new ForbiddenException('That file does not belong to you');
      const size = await this.storage.size(m.fileKey);
      if (size === null)
        throw new BadRequestException('A photo upload did not finish. Add it again.');
      if (size > MAX_UPLOAD_BYTES) throw new BadRequestException('A file is too large');
    }

    const active = await this.prisma.job.findFirst({
      where: { customerId, status: { in: ACTIVE_STATUSES } },
      select: { code: true },
    });
    if (active)
      throw new ConflictException({
        message: `You already have an active booking (${active.code})`,
        code: 'active_job',
      });

    let jobId: string | null = null;
    for (let attempt = 0; attempt < 5 && !jobId; attempt++) {
      try {
        jobId = await this.prisma.$transaction(async (tx) => {
          const id = await insertJob(tx, {
            code: newJobCode(),
            customerId,
            vehicleId: vehicle.id,
            serviceId: snap.serviceId,
            zoneId: snap.zoneId,
            pickup: input.location,
            pickupAddress: input.address,
            drop: input.dropLocation ?? null,
            dropAddress: input.dropAddress ?? null,
            issueText: input.issueText || null,
            issueAnswers: input.issueAnswers,
            estimateMin: BigInt(snap.totalMin),
            estimateMax: BigInt(snap.totalMax),
            priceSnapshot: snap,
            isSos: input.isSos,
          });
          if (input.media.length) {
            await tx.jobMedia.createMany({
              data: input.media.map((m) => ({
                jobId: id,
                uploadedById: customerId,
                kind: m.kind,
                fileKey: m.fileKey,
                durationS: m.durationS ?? null,
              })),
            });
          }
          // The first status event (∅ → searching). Every later change goes through JobStateMachine.
          await tx.jobStatusEvent.create({
            data: {
              jobId: id,
              fromStatus: null,
              toStatus: JobStatus.searching,
              actorType: 'customer',
              actorId: customerId,
              note: 'Booked',
            },
          });
          return id;
        });
      } catch (e) {
        if (violates(e, 'one_active_job_per_customer')) {
          throw new ConflictException({
            message: 'You already have an active booking',
            code: 'active_job',
          });
        }
        if (!violates(e, 'jobs_code_key')) throw e; // code clash: try another code
      }
    }
    if (!jobId) throw new Error('Could not allocate a job code');
    this.events.publishCreated(jobId); // after commit: matching sends the first offers
    return this.get(customerId, jobId);
  }

  async get(customerId: string, jobId: string): Promise<Job> {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, customerId },
      include: jobInclude,
    });
    if (!job) throw new NotFoundException('Job not found');
    const points = (await jobPoints(this.prisma, [job.id])).get(job.id);
    if (!points) throw new NotFoundException('Job not found');
    return toJob(job, points, await this.live.extras(job, points.pickup, 'customer'));
  }

  /** The customer's current job (searching → completed), or null. */
  async current(customerId: string): Promise<Job | null> {
    const job = await this.prisma.job.findFirst({
      where: { customerId, status: { in: CURRENT_STATUSES } },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });
    return job ? this.get(customerId, job.id) : null;
  }

  async history(customerId: string): Promise<Job[]> {
    const rows = await this.prisma.job.findMany({
      where: { customerId },
      include: jobInclude,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const points = await jobPoints(
      this.prisma,
      rows.map((r) => r.id),
    );
    return rows.flatMap((r) => {
      const p = points.get(r.id);
      return p ? [toJob(r, p)] : [];
    });
  }
}
