import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Job, Quote, QuoteItemType, QuoteStatus } from '@garage/shared-types';
import type { EscalateInput, QuoteSendInput } from '@garage/validation';
import { insertJob, jobPoints } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { JobStatus, type Prisma } from '../../generated/prisma/client.js';
import { PricingService, type PriceSnapshot } from '../pricing/pricing.service.js';
import { JobEventsService } from './job-events.service.js';
import { newJobCode } from './job-code.js';
import { JobStateMachine } from './job-state-machine.js';
import { buildQuoteLines, QuoteRuleError } from './quote-math.js';

const VT = { two_w: '2W', four_w: '4W', commercial: 'commercial' } as const;

type QuoteRow = Prisma.QuoteGetPayload<{ include: { items: true } }>;

export function toQuote(q: QuoteRow): Quote {
  return {
    id: q.id,
    jobId: q.jobId,
    version: q.version,
    status: q.status as QuoteStatus,
    diagnosisNotes: q.diagnosisNotes,
    items: q.items
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((i) => ({
        id: i.id,
        itemType: i.itemType as QuoteItemType,
        description: i.description,
        quantity: Number(i.quantity ?? 1),
        unitPrice: Number(i.unitPrice),
        amount: Number(i.amount),
      })),
    subtotal: Number(q.subtotal),
    surchargeTotal: Number(q.surchargeTotal ?? 0),
    discountTotal: Number(q.discountTotal ?? 0),
    taxTotal: Number(q.taxTotal ?? 0),
    total: Number(q.total),
  };
}

/**
 * Revised quotes (docs/ARCHITECTURE.md): the mechanic sends a versioned quote (v2+; v1 is the
 * booking's price snapshot) → quote_pending; the customer approves → in_progress with
 * final_amount, or rejects → in_diagnosis, after which the mechanic re-quotes or closes the job
 * with the visit fee only. Escalation turns the job into a tow: a child towing job (parent_job_id)
 * enters searching. Every status change goes through JobStateMachine.
 */
@Injectable()
export class QuotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly machine: JobStateMachine,
    private readonly pricing: PricingService,
    private readonly events: JobEventsService,
  ) {}

  private snapshotOf(job: { priceSnapshot: Prisma.JsonValue }): PriceSnapshot {
    const snap = job.priceSnapshot as unknown as PriceSnapshot | null;
    if (!snap || typeof snap.visitFee !== 'number')
      throw new ConflictException({
        message: 'This job has no price snapshot',
        code: 'no_snapshot',
      });
    return snap;
  }

  /** Latest quote for the job's customer or its mechanic; null when none was sent. */
  async latest(userId: string, jobId: string): Promise<Quote | null> {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, OR: [{ customerId: userId }, { mechanicId: userId }] },
      select: { id: true },
    });
    if (!job) throw new NotFoundException('Job not found');
    const q = await this.prisma.quote.findFirst({
      where: { jobId },
      orderBy: { version: 'desc' },
      include: { items: true },
    });
    return q ? toQuote(q) : null;
  }

  async send(mechanicId: string, jobId: string, input: QuoteSendInput): Promise<Quote> {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, mechanicId },
      select: { id: true, priceSnapshot: true, diagnosisNotes: true },
    });
    if (!job) throw new NotFoundException('Job not found');
    const snap = this.snapshotOf(job);
    if (!job.diagnosisNotes)
      throw new BadRequestException({
        message: 'Save your diagnosis before sending a quote',
        code: 'diagnosis_required',
      });
    let lines: ReturnType<typeof buildQuoteLines>;
    try {
      lines = buildQuoteLines({ visitFee: snap.visitFee, ...input }, snap.surcharges);
    } catch (e) {
      if (e instanceof QuoteRuleError) throw new BadRequestException(e.message);
      throw e;
    }
    let quoteId = '';
    await this.machine.transition(
      jobId,
      JobStatus.quote_pending,
      { type: 'mechanic', id: mechanicId },
      { total: lines.total },
      async (tx) => {
        const last = await tx.quote.aggregate({ where: { jobId }, _max: { version: true } });
        // Only one quote is open at a time: an unanswered one is replaced.
        await tx.quote.updateMany({
          where: { jobId, status: 'sent' },
          data: { status: 'superseded' },
        });
        const q = await tx.quote.create({
          data: {
            jobId,
            version: Math.max(last._max.version ?? 1, 1) + 1,
            createdById: mechanicId,
            status: 'sent',
            diagnosisNotes: job.diagnosisNotes,
            subtotal: BigInt(lines.subtotal),
            surchargeTotal: BigInt(lines.surchargeTotal),
            total: BigInt(lines.total),
          },
        });
        quoteId = q.id;
        // One by one so created_at keeps the line order.
        for (const i of lines.items)
          await tx.quoteItem.create({
            data: {
              quoteId: q.id,
              itemType: i.itemType,
              description: i.description,
              quantity: i.quantity,
              unitPrice: BigInt(i.unitPrice),
              amount: BigInt(i.amount),
            },
          });
      },
    );
    return toQuote(
      await this.prisma.quote.findUniqueOrThrow({
        where: { id: quoteId },
        include: { items: true },
      }),
    );
  }

  private async openQuote(customerId: string, jobId: string, seenQuoteId?: string) {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, customerId },
      select: { id: true },
    });
    if (!job) throw new NotFoundException('Job not found');
    const q = await this.prisma.quote.findFirst({
      where: { jobId, status: 'sent' },
      orderBy: { version: 'desc' },
    });
    if (!q)
      throw new ConflictException({
        message: 'There is no quote to answer',
        code: 'no_open_quote',
      });
    if (seenQuoteId && seenQuoteId !== q.id)
      throw new ConflictException({
        message: 'The mechanic sent a newer quote. Check it before answering.',
        code: 'quote_changed',
      });
    return q;
  }

  async approve(customerId: string, jobId: string, seenQuoteId?: string): Promise<Quote> {
    const q = await this.openQuote(customerId, jobId, seenQuoteId);
    await this.machine.transition(
      jobId,
      JobStatus.in_progress,
      { type: 'customer', id: customerId },
      { quoteId: q.id, version: q.version },
      async (tx) => {
        const now = new Date();
        const n = await tx.quote.updateMany({
          where: { id: q.id, status: 'sent' },
          data: { status: 'approved', respondedAt: now },
        });
        if (n.count !== 1)
          throw new ConflictException({
            message: 'This quote changed. Check it again.',
            code: 'quote_changed',
          });
        await tx.job.update({ where: { id: jobId }, data: { finalAmount: q.total } });
      },
    );
    return toQuote(
      await this.prisma.quote.findUniqueOrThrow({ where: { id: q.id }, include: { items: true } }),
    );
  }

  async reject(
    customerId: string,
    jobId: string,
    reason: string,
    seenQuoteId?: string,
  ): Promise<Quote> {
    const q = await this.openQuote(customerId, jobId, seenQuoteId);
    await this.machine.transition(
      jobId,
      JobStatus.in_diagnosis,
      { type: 'customer', id: customerId },
      { reason, quoteId: q.id, version: q.version },
      async (tx) => {
        const n = await tx.quote.updateMany({
          where: { id: q.id, status: 'sent' },
          data: { status: 'rejected', respondedAt: new Date() },
        });
        if (n.count !== 1)
          throw new ConflictException({
            message: 'This quote changed. Check it again.',
            code: 'quote_changed',
          });
      },
    );
    return toQuote(
      await this.prisma.quote.findUniqueOrThrow({ where: { id: q.id }, include: { items: true } }),
    );
  }

  /**
   * After a rejected quote the mechanic can close the job with the visit fee only: the job is
   * cancelled with final_amount = visit fee (collected with payments, P3.2).
   */
  async closeWithVisitFee(mechanicId: string, jobId: string): Promise<void> {
    const job = await this.prisma.job.findFirst({
      where: { id: jobId, mechanicId },
      select: { id: true, status: true, priceSnapshot: true },
    });
    if (!job) throw new NotFoundException('Job not found');
    const rejected = await this.prisma.quote.count({ where: { jobId, status: 'rejected' } });
    if (job.status !== JobStatus.in_diagnosis || rejected === 0)
      throw new ConflictException({
        message: 'Only after the customer rejects a quote',
        code: 'illegal_transition',
      });
    const visitFee = this.snapshotOf(job).visitFee;
    await this.machine.transition(
      jobId,
      JobStatus.cancelled,
      { type: 'mechanic', id: mechanicId },
      { reason: 'Quote rejected: visit fee only', visitFee },
      async (tx) => {
        await tx.job.update({ where: { id: jobId }, data: { finalAmount: BigInt(visitFee) } });
      },
    );
  }

  /**
   * Escalate to a tow: this job → escalated, and a child towing job for the same customer and
   * vehicle, priced like a booking (pickup → drop), enters searching. Matching starts after commit.
   */
  async escalate(
    actor: { type: 'mechanic' | 'admin'; id: string },
    jobId: string,
    input: EscalateInput,
  ): Promise<Job['id']> {
    const job = await this.prisma.job.findFirst({
      where: actor.type === 'mechanic' ? { id: jobId, mechanicId: actor.id } : { id: jobId },
      include: { vehicle: { select: { type: true } } },
    });
    if (!job) throw new NotFoundException('Job not found');
    const towing = await this.prisma.service.findUnique({ where: { code: 'towing' } });
    if (!towing?.isActive)
      throw new ConflictException({ message: 'Towing is not available', code: 'no_towing' });
    const pickup = (await jobPoints(this.prisma, [jobId])).get(jobId)?.pickup;
    if (!pickup) throw new NotFoundException('Job not found');
    // Price the tow exactly like a booking would (zone, vehicle, per-km to the drop, surcharges).
    const est = await this.pricing.estimate(job.customerId, {
      serviceId: towing.id,
      vehicleType: VT[job.vehicle.type],
      location: pickup,
      dropLocation: input.dropLocation,
      onHighway: false,
    });
    const snap = await this.pricing.verifySnapshot(est.priceSnapshotId, job.customerId);

    let childId = '';
    await this.machine.transition(
      jobId,
      JobStatus.escalated,
      actor,
      { reason: input.reason },
      async (tx) => {
        childId = await insertJob(tx, {
          code: newJobCode(),
          customerId: job.customerId,
          vehicleId: job.vehicleId,
          serviceId: towing.id,
          zoneId: snap.zoneId,
          parentJobId: job.id,
          pickup,
          pickupAddress: job.pickupAddress,
          drop: input.dropLocation,
          dropAddress: input.dropAddress,
          issueText: `Tow from ${job.code}: ${input.reason}`,
          estimateMin: BigInt(snap.totalMin),
          estimateMax: BigInt(snap.totalMax),
          priceSnapshot: snap,
          isSos: job.isSos ?? false,
        });
        await tx.jobStatusEvent.create({
          data: {
            jobId: childId,
            fromStatus: null,
            toStatus: JobStatus.searching,
            actorType: actor.type,
            actorId: actor.id,
            note: `Escalated from ${job.code}`,
          },
        });
      },
    );
    this.events.publishCreated(childId); // after commit: matching finds a tow truck
    return childId;
  }
}
