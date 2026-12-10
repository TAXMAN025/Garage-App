import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { DeviceRegisterInput } from '@garage/validation';
import { CLOCK, type Clock } from '../../common/clock.js';
import { PrismaService } from '../../database/prisma.service.js';
import { OfferEventsService, type OfferEvent } from '../matching/offer-events.service.js';
import { PUSH_SENDER, type PushMessage, type PushSender } from './push-sender.js';

/**
 * Push notifications. Offers go out as high-priority FCM data messages so the mechanic's phone
 * wakes the app (and its full-screen offer) even when it is in the background or killed; the
 * socket delivers the same offer when the app is connected.
 */
@Injectable()
export class PushService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Push');
  private unsubscribe: (() => void) | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly offers: OfferEventsService,
    @Inject(PUSH_SENDER) private readonly sender: PushSender,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.unsubscribe = this.offers.subscribe((e) => void this.onOffer(e));
  }

  onModuleDestroy(): void {
    this.unsubscribe?.();
  }

  async registerDevice(userId: string, d: DeviceRegisterInput): Promise<void> {
    const now = new Date(this.clock.now());
    // A token belongs to one install; if another account signs in on the same phone it moves over.
    await this.prisma.userDevice.upsert({
      where: { fcmToken: d.fcmToken },
      create: {
        userId,
        fcmToken: d.fcmToken,
        platform: d.platform,
        appVersion: d.appVersion ?? null,
        lastSeenAt: now,
      },
      update: { userId, platform: d.platform, appVersion: d.appVersion ?? null, lastSeenAt: now },
    });
  }

  async removeDevice(userId: string, token: string): Promise<void> {
    await this.prisma.userDevice.deleteMany({ where: { userId, fcmToken: token } });
  }

  /** Send to every device of a user; tokens FCM reports as gone are deleted. */
  async sendToUser(userId: string, msg: PushMessage): Promise<number> {
    const devices = await this.prisma.userDevice.findMany({
      where: { userId },
      select: { fcmToken: true },
    });
    let sent = 0;
    for (const d of devices) {
      const r = await this.sender.send(d.fcmToken, msg);
      if (r === 'sent') sent++;
      if (r === 'invalid_token')
        await this.prisma.userDevice.deleteMany({ where: { fcmToken: d.fcmToken } });
    }
    return sent;
  }

  private async onOffer(e: OfferEvent): Promise<void> {
    try {
      if (e.type === 'offer') {
        const ttl = Math.max(
          1,
          Math.ceil((Date.parse(e.offer.expiresAt) - this.clock.now()) / 1000),
        );
        await this.sendToUser(e.mechanicId, {
          highPriority: true,
          ttlSeconds: ttl,
          data: {
            type: 'job_offer',
            offerId: e.offer.id,
            jobId: e.offer.job.id,
            service: e.offer.job.service.name,
            distanceM: String(e.offer.distanceM),
            estEarning: String(e.offer.estEarning),
            expiresAt: e.offer.expiresAt,
          },
        });
      } else {
        await this.sendToUser(e.mechanicId, {
          highPriority: true,
          ttlSeconds: 60,
          data: { type: 'offer_closed', offerId: e.offerId, jobId: e.jobId, reason: e.reason },
        });
      }
    } catch (err) {
      this.logger.error(`Offer push failed: ${String(err)}`);
    }
  }
}
