import { Logger } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';

/** Fires when an offer round's 45 s window ends. */
export type ExpiryHandler = (jobId: string, attempt: number) => Promise<void>;

/**
 * Delayed "offer round expired" jobs. BullMQ (Redis) in deployed environments so expiries survive
 * restarts and run once across API instances; in-process timers for local dev and tests without Redis.
 */
export interface OfferScheduler {
  start(handler: ExpiryHandler): void;
  schedule(jobId: string, attempt: number, delayMs: number): Promise<void>;
  /** Drop pending expiries for a job (accepted or cancelled). */
  cancel(jobId: string): Promise<void>;
  close(): Promise<void>;
}

export const OFFER_SCHEDULER = Symbol('OFFER_SCHEDULER');

export class InProcessOfferScheduler implements OfferScheduler {
  private handler: ExpiryHandler | null = null;
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly logger = new Logger('OfferScheduler');

  start(handler: ExpiryHandler): void {
    this.handler = handler;
  }

  async schedule(jobId: string, attempt: number, delayMs: number): Promise<void> {
    await this.cancel(jobId);
    const t = setTimeout(() => {
      this.timers.delete(jobId);
      void this.handler?.(jobId, attempt).catch((e: unknown) =>
        this.logger.error(`Expiry failed for ${jobId}: ${String(e)}`),
      );
    }, delayMs);
    t.unref();
    this.timers.set(jobId, t);
  }

  async cancel(jobId: string): Promise<void> {
    const t = this.timers.get(jobId);
    if (t) clearTimeout(t);
    this.timers.delete(jobId);
  }

  async close(): Promise<void> {
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }
}

const QUEUE = 'offer-expiry';

export class BullOfferScheduler implements OfferScheduler {
  private readonly queue: Queue;
  private worker: Worker | null = null;

  constructor(private readonly redisUrl: string) {
    this.queue = new Queue(QUEUE, { connection: { url: redisUrl } });
  }

  start(handler: ExpiryHandler): void {
    this.worker = new Worker<{ jobId: string; attempt: number }>(
      QUEUE,
      (j) => handler(j.data.jobId, j.data.attempt),
      {
        connection: { url: this.redisUrl, maxRetriesPerRequest: null },
      },
    );
  }

  async schedule(jobId: string, attempt: number, delayMs: number): Promise<void> {
    await this.cancel(jobId);
    // One pending expiry per job; the id makes duplicates a no-op.
    await this.queue.add(
      'expire',
      { jobId, attempt },
      { delay: delayMs, jobId: `${jobId}:${attempt}`, removeOnComplete: true, removeOnFail: 100 },
    );
  }

  async cancel(jobId: string): Promise<void> {
    const delayed = await this.queue.getDelayed();
    await Promise.all(
      delayed.filter((j) => (j.data as { jobId?: string }).jobId === jobId).map((j) => j.remove()),
    );
  }

  async close(): Promise<void> {
    await this.worker?.close();
    await this.queue.close();
  }
}
