import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Job, JobOffer, ServiceCode } from '@garage/shared-types';
import { CLOCK, type Clock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { findEligibleMechanics, jobPoints } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { JobStatus } from '../../generated/prisma/client.js';
import type { PriceSnapshot } from '../pricing/pricing.service.js';
import { JobEventsService } from '../jobs/job-events.service.js';
import { JobStateMachine, JobTransitionException } from '../jobs/job-state-machine.js';
import { jobInclude, toJob } from '../jobs/job.mapper.js';
import { estEarning, OFFER_BATCH, radiusSteps } from './matching-rules.js';
import { OFFER_SCHEDULER, type OfferScheduler } from './offer-scheduler.js';
import { OfferEventsService } from './offer-events.service.js';
import { STORAGE, type StorageService } from '../storage/storage.service.js';

/**
 * Matching and the offer loop (docs/ARCHITECTURE.md): offer the job to the nearest eligible
 * mechanics, wait OFFER_TTL_SECONDS, widen the radius (5 → 10 → 15 km up to the zone max), then
 * keep looking at the widest radius every SEARCH_RESCAN_SECONDS (missed offers are re-sent) until
 * SEARCH_TIMEOUT_MINUTES, and only then give up with 'no_mechanic'. Accepting goes through JobStateMachine, whose row lock lets exactly
 * one mechanic win.
 */
@Injectable()
export class MatchingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Matching');
  private readonly unsubscribe: (() => void)[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly machine: JobStateMachine,
    private readonly jobEvents: JobEventsService,
    private readonly offers: OfferEventsService,
    @Inject(OFFER_SCHEDULER) private readonly scheduler: OfferScheduler,
    @Inject(STORAGE) private readonly storage: StorageService,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit(): void {
    this.scheduler.start((jobId, attempt) => this.onExpiry(jobId, attempt));
    // In-process timers don't survive a restart: pick up jobs that were still searching.
    void this.resumeSearching().catch((e: unknown) =>
      this.logger.error(`Could not resume searching jobs: ${String(e)}`),
    );
    this.unsubscribe.push(this.jobEvents.onCreated((jobId) => this.runRound(jobId, 0)));
    this.unsubscribe.push(
      this.jobEvents.subscribe(async (e) => {
        // Accepted or cancelled while offers were out: close them for everyone else.
        if (e.from === 'searching' && (e.to === 'accepted' || e.to === 'cancelled')) {
          await this.scheduler.cancel(e.jobId);
          await this.closeOpenOffers(e.jobId, e.to === 'accepted' ? 'lost' : 'cancelled');
        }
      }),
    );
  }

  private async resumeSearching(): Promise<void> {
    const jobs = await this.prisma.job.findMany({
      where: { status: JobStatus.searching },
      select: { id: true, searchAttempt: true },
    });
    for (const j of jobs) await this.onExpiry(j.id, j.searchAttempt ?? 0);
    if (jobs.length) this.logger.log(`Resumed matching for ${jobs.length} searching job(s)`);
  }

  async onModuleDestroy(): Promise<void> {
    this.unsubscribe.forEach((off) => off());
    await this.scheduler.close();
  }

  /**
   * Send the next round of offers. `expectedAttempt` is the round the caller saw; the job row is
   * locked and re-checked so an expiry and a rejection can't both start the same round.
   */
  async runRound(jobId: string, expectedAttempt: number): Promise<void> {
    const ttlMs = this.env.OFFER_TTL_SECONDS * 1000;
    const result = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ status: JobStatus; search_attempt: number | null }[]>`
        SELECT status, search_attempt FROM jobs WHERE id = ${jobId}::uuid FOR UPDATE`;
      const row = locked[0];
      if (
        !row ||
        row.status !== JobStatus.searching ||
        (row.search_attempt ?? 0) !== expectedAttempt
      )
        return null;

      const job = await tx.job.findUniqueOrThrow({
        where: { id: jobId },
        include: { zone: true, service: true, vehicle: { select: { type: true } } },
      });
      const point = (await jobPoints(tx, [jobId])).get(jobId)?.pickup;
      if (!point) return null;
      const steps = radiusSteps(job.zone.matchRadiusM, job.zone.maxRadiusM);
      const snap = job.priceSnapshot as unknown as PriceSnapshot;
      const now = new Date(this.clock.now());

      // Widen through the zone's radii; once at the widest, each later round is one more look
      // there (the job keeps searching until SEARCH_TIMEOUT_MINUTES, rescanning every few seconds).
      const lastIdx = steps.length - 1;
      for (let i = expectedAttempt; ; i++) {
        const radiusM = steps[Math.min(i, lastIdx)] ?? job.zone.maxRadiusM;
        const found = await findEligibleMechanics(tx, {
          jobId,
          point,
          radiusM,
          serviceId: job.serviceId,
          vehicleType: job.vehicle.type,
          needsEquipmentId: job.service.needsEquipmentId,
          limit: OFFER_BATCH,
        });
        if (found.length) {
          const attempt = i + 1;
          const expiresAt = new Date(now.getTime() + ttlMs);
          const earning = BigInt(estEarning(snap));
          for (const m of found) {
            // A mechanic who missed an earlier offer for this job gets the same row reopened.
            await tx.jobOffer.upsert({
              where: { jobId_mechanicId: { jobId, mechanicId: m.mechanicId } },
              create: {
                jobId,
                mechanicId: m.mechanicId,
                attempt,
                distanceM: m.distanceM,
                estEarning: earning,
                sentAt: now,
                expiresAt,
              },
              update: {
                attempt,
                distanceM: m.distanceM,
                estEarning: earning,
                sentAt: now,
                expiresAt,
                response: null,
                respondedAt: null,
              },
            });
          }
          await tx.job.update({
            where: { id: jobId },
            data: { searchAttempt: attempt, searchRadiusM: radiusM },
          });
          return {
            kind: 'sent' as const,
            attempt,
            radiusM,
            mechanicIds: found.map((m) => m.mechanicId),
          };
        }
        if (i >= lastIdx) break;
      }
      const attempt = Math.max(expectedAttempt, lastIdx) + 1;
      await tx.job.update({
        where: { id: jobId },
        data: { searchAttempt: attempt, searchRadiusM: steps.at(-1) ?? null },
      });
      const deadline = job.createdAt.getTime() + this.env.SEARCH_TIMEOUT_MINUTES * 60_000;
      return now.getTime() < deadline
        ? { kind: 'waiting' as const, attempt }
        : { kind: 'exhausted' as const, radiusM: steps.at(-1) ?? 0 };
    });

    if (!result) return;
    if (result.kind === 'waiting') {
      // Nobody free yet: look again shortly (same timer as an offer round, so a cancel stops it).
      await this.scheduler.schedule(jobId, result.attempt, this.env.SEARCH_RESCAN_SECONDS * 1000);
      return;
    }
    if (result.kind === 'exhausted') {
      try {
        await this.machine.transition(
          jobId,
          JobStatus.no_mechanic,
          { type: 'system' },
          { note: 'No mechanic accepted', radiusM: result.radiusM },
        );
      } catch (e) {
        // The customer cancelled meanwhile: nothing to do.
        if (!(e instanceof JobTransitionException)) throw e;
      }
      return;
    }
    this.logger.log(
      `Job ${jobId}: round ${result.attempt} offered to ${result.mechanicIds.length} within ${result.radiusM} m`,
    );
    await this.scheduler.schedule(jobId, result.attempt, ttlMs);
    for (const offer of await this.openOffers(jobId)) {
      this.offers.publish({ type: 'offer', mechanicId: offer.mechanicId, offer: offer.dto });
    }
  }

  /** A round's window ended: expire its unanswered offers and widen. */
  async onExpiry(jobId: string, attempt: number): Promise<void> {
    const expired = await this.prisma.jobOffer.findMany({
      where: { jobId, attempt, response: null },
      select: { id: true, mechanicId: true },
    });
    await this.prisma.jobOffer.updateMany({
      where: { id: { in: expired.map((o) => o.id) }, response: null },
      data: { response: 'expired', respondedAt: new Date(this.clock.now()) },
    });
    for (const o of expired)
      this.offers.publish({
        type: 'closed',
        mechanicId: o.mechanicId,
        offerId: o.id,
        jobId,
        reason: 'expired',
      });
    await this.runRound(jobId, attempt);
  }

  /** The mechanic's open offer, if any (the app polls this until sockets/FCM land). */
  async currentOffer(mechanicId: string): Promise<JobOffer | null> {
    const o = await this.prisma.jobOffer.findFirst({
      where: {
        mechanicId,
        response: null,
        expiresAt: { gt: new Date(this.clock.now()) },
        job: { status: JobStatus.searching },
      },
      orderBy: { sentAt: 'desc' },
      select: { jobId: true },
    });
    if (!o) return null;
    return (await this.openOffers(o.jobId)).find((x) => x.mechanicId === mechanicId)?.dto ?? null;
  }

  /**
   * Accept an offer. JobStateMachine locks the job row, so when several mechanics accept at once
   * exactly one wins; the rest get 409 offer_taken. The offer must still be open and theirs.
   */
  async accept(mechanicId: string, offerId: string): Promise<Job> {
    const offer = await this.prisma.jobOffer.findFirst({ where: { id: offerId, mechanicId } });
    if (!offer) throw new NotFoundException('Offer not found');
    try {
      await this.machine.transition(
        offer.jobId,
        JobStatus.accepted,
        { type: 'mechanic', id: mechanicId },
        { mechanicId, offerId },
        async (tx) => {
          const now = new Date(this.clock.now());
          const open = await tx.jobOffer.updateMany({
            where: { id: offerId, mechanicId, response: null, expiresAt: { gt: now } },
            data: { response: 'accepted', respondedAt: now },
          });
          if (open.count !== 1)
            throw new ConflictException({
              message: 'This offer has expired',
              code: 'offer_expired',
            });
          await tx.jobOffer.updateMany({
            where: { jobId: offer.jobId, response: null },
            data: { response: 'lost', respondedAt: now },
          });
        },
      );
    } catch (e) {
      if (e instanceof JobTransitionException && e.code === 'illegal_transition') {
        throw new ConflictException({
          message: 'Another mechanic took this job',
          code: 'offer_taken',
        });
      }
      throw e;
    }
    const job = await this.prisma.job.findUniqueOrThrow({
      where: { id: offer.jobId },
      include: jobInclude,
    });
    const points = (await jobPoints(this.prisma, [job.id])).get(job.id);
    if (!points) throw new NotFoundException('Job not found');
    return toJob(job, points);
  }

  /** Decline an offer; when nobody in the round is left to answer, widen right away. */
  async reject(mechanicId: string, offerId: string): Promise<void> {
    const now = new Date(this.clock.now());
    const offer = await this.prisma.jobOffer.findFirst({ where: { id: offerId, mechanicId } });
    if (!offer) throw new NotFoundException('Offer not found');
    const res = await this.prisma.jobOffer.updateMany({
      where: { id: offerId, response: null },
      data: { response: 'rejected', respondedAt: now },
    });
    if (res.count !== 1) return; // already answered, expired or lost
    const stillOpen = await this.prisma.jobOffer.count({
      where: { jobId: offer.jobId, attempt: offer.attempt, response: null },
    });
    if (stillOpen === 0) {
      await this.scheduler.cancel(offer.jobId);
      await this.runRound(offer.jobId, offer.attempt);
    }
  }

  private async closeOpenOffers(jobId: string, reason: 'lost' | 'cancelled'): Promise<void> {
    const now = new Date(this.clock.now());
    const open = await this.prisma.jobOffer.findMany({
      where: { jobId, OR: [{ response: null }, { response: 'lost' }] },
      select: { id: true, mechanicId: true, response: true, respondedAt: true },
    });
    // Offers already marked lost inside the accept transaction just need the notification.
    const toClose = open.filter((o) => o.response === null);
    if (toClose.length) {
      await this.prisma.jobOffer.updateMany({
        where: { id: { in: toClose.map((o) => o.id) }, response: null },
        data: { response: reason === 'lost' ? 'lost' : 'expired', respondedAt: now },
      });
    }
    for (const o of open)
      this.offers.publish({
        type: 'closed',
        mechanicId: o.mechanicId,
        offerId: o.id,
        jobId,
        reason,
      });
  }

  private async openOffers(jobId: string): Promise<{ mechanicId: string; dto: JobOffer }[]> {
    const now = new Date(this.clock.now());
    const [rows, job] = await Promise.all([
      this.prisma.jobOffer.findMany({ where: { jobId, response: null, expiresAt: { gt: now } } }),
      this.prisma.job.findUnique({
        where: { id: jobId },
        include: {
          service: { select: { id: true, code: true, name: true } },
          vehicle: {
            select: { id: true, type: true, brand: true, model: true, plateNumber: true },
          },
        },
      }),
    ]);
    const point = (await jobPoints(this.prisma, [jobId])).get(jobId)?.pickup;
    if (!job || !point) return [];
    const media = await this.prisma.jobMedia.findMany({
      where: { jobId, kind: 'issue_photo' },
      orderBy: { createdAt: 'asc' },
      select: { fileKey: true },
    });
    const photoUrls = await Promise.all(media.map((m) => this.storage.presignDownload(m.fileKey)));
    const VT = { two_w: '2W', four_w: '4W', commercial: 'commercial' } as const;
    return rows.map((o) => ({
      mechanicId: o.mechanicId,
      dto: {
        id: o.id,
        job: {
          id: job.id,
          code: job.code,
          service: {
            id: job.service.id,
            code: job.service.code as ServiceCode,
            name: job.service.name,
          },
          vehicle: {
            id: job.vehicle.id,
            type: VT[job.vehicle.type],
            brand: job.vehicle.brand,
            model: job.vehicle.model,
            plateNumber: job.vehicle.plateNumber,
          },
          pickup: {
            address: job.pickupAddress ?? '',
            location: { lat: point.lat, lng: point.lng },
          },
          issueText: job.issueText,
        },
        distanceM: o.distanceM ?? 0,
        estEarning: Number(o.estEarning ?? 0),
        photoUrls,
        sentAt: o.sentAt.toISOString(),
        expiresAt: o.expiresAt.toISOString(),
      },
    }));
  }
}
