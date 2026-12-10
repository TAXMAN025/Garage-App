import { EventEmitter } from 'node:events';
import { Injectable, Logger } from '@nestjs/common';
import type { JobStatusChangedPayload } from '@garage/api-client';

/** What listeners get after a status change has committed. */
export interface JobStatusChanged extends JobStatusChangedPayload {
  customerId: string;
  mechanicId: string | null;
  actor: { type: string; id?: string };
}

export type JobStatusListener = (e: JobStatusChanged) => void | Promise<void>;

/**
 * In-process bus for committed job status changes. The Socket.io gateway (P2.5) and push
 * notifications subscribe here; publishing happens only after the transaction commits, so
 * listeners never see a change that was rolled back. A failing listener never affects the caller.
 */
@Injectable()
export class JobEventsService {
  private readonly bus = new EventEmitter();
  private readonly logger = new Logger('JobEvents');

  subscribe(listener: JobStatusListener): () => void {
    const wrapped = (e: JobStatusChanged) => {
      try {
        void Promise.resolve(listener(e)).catch((err: unknown) =>
          this.logger.error(`Listener failed: ${String(err)}`),
        );
      } catch (err) {
        this.logger.error(`Listener failed: ${String(err)}`);
      }
    };
    this.bus.on('status', wrapped);
    return () => this.bus.off('status', wrapped);
  }

  publish(e: JobStatusChanged): void {
    this.bus.emit('status', e);
  }

  /** A booking was created in 'searching' (matching starts here). */
  onCreated(listener: (jobId: string) => void | Promise<void>): () => void {
    const wrapped = (jobId: string) => {
      void Promise.resolve()
        .then(() => listener(jobId))
        .catch((err: unknown) => this.logger.error(`Created listener failed: ${String(err)}`));
    };
    this.bus.on('created', wrapped);
    return () => this.bus.off('created', wrapped);
  }

  publishCreated(jobId: string): void {
    this.bus.emit('created', jobId);
  }
}
