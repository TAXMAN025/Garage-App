import { EventEmitter } from 'node:events';
import { Injectable, Logger } from '@nestjs/common';
import type { JobOffer } from '@garage/shared-types';

export type OfferEvent =
  | { type: 'offer'; mechanicId: string; offer: JobOffer }
  | {
      type: 'closed';
      mechanicId: string;
      offerId: string;
      jobId: string;
      reason: 'lost' | 'expired' | 'cancelled';
    };

/**
 * Offers to tell mechanics about, after the database has them. The socket gateway (P2.5) and the
 * high-priority FCM push (P2.4) subscribe; until then the app polls GET /mechanic/offers/current.
 */
@Injectable()
export class OfferEventsService {
  private readonly bus = new EventEmitter();
  private readonly logger = new Logger('OfferEvents');

  subscribe(listener: (e: OfferEvent) => void): () => void {
    const wrapped = (e: OfferEvent) => {
      try {
        listener(e);
      } catch (err) {
        this.logger.error(`Listener failed: ${String(err)}`);
      }
    };
    this.bus.on('offer', wrapped);
    return () => this.bus.off('offer', wrapped);
  }

  publish(e: OfferEvent): void {
    this.bus.emit('offer', e);
  }
}
