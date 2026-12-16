import { ConflictException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { MechanicAvailability } from '@garage/shared-types';
import type { AvailabilityInput, LocationFixInput } from '@garage/validation';
import { CLOCK, type Clock } from '../../common/clock.js';
import { ENV, type Env } from '../../config/env.js';
import { persistOnlineLocation } from '../../database/geo.js';
import { PrismaService } from '../../database/prisma.service.js';
import { LOCATION_STORE, type LocationStore } from '../location/location-store.js';
import { TrackingRelayService } from './tracking-relay.service.js';

export type LocationResult = 'stored' | 'not_online';

/**
 * Online/offline and live position. A mechanic's location is shared only while online
 * (CLAUDE.md): fixes go to the live store every few seconds and are copied to Postgres (which
 * matching reads) at most every LOCATION_PERSIST_SECONDS, and only while is_online is true.
 */
@Injectable()
export class AvailabilityService {
  /** mechanicId → epoch ms of the last Postgres copy, for this process. */
  private readonly lastPersist = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    @Inject(LOCATION_STORE) private readonly store: LocationStore,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
    private readonly relay: TrackingRelayService,
  ) {}

  async status(mechanicId: string): Promise<MechanicAvailability> {
    const p = await this.prisma.mechanicProfile.findUnique({
      where: { userId: mechanicId },
      select: { isOnline: true, locationUpdatedAt: true },
    });
    return {
      online: p?.isOnline ?? false,
      locationUpdatedAt: p?.locationUpdatedAt?.toISOString() ?? null,
    };
  }

  async setAvailability(
    mechanicId: string,
    input: AvailabilityInput,
  ): Promise<MechanicAvailability> {
    if (input.online) {
      const p = await this.prisma.mechanicProfile.findUnique({
        where: { userId: mechanicId },
        select: {
          kycStatus: true,
          subscriptionActiveUntil: true,
          user: { select: { status: true } },
        },
      });
      if (!p || p.kycStatus !== 'approved')
        throw new ForbiddenException({
          message: 'Your profile must be approved before you can go online',
          code: 'kyc_not_approved',
        });
      if (p.user.status !== 'active')
        throw new ForbiddenException({ message: 'Your account is not active', code: 'blocked' });
      if (!p.subscriptionActiveUntil || p.subscriptionActiveUntil.getTime() <= this.clock.now())
        throw new ForbiddenException({
          message: 'Your plan has ended. Renew for ₹799 to go online.',
          code: 'subscription_inactive',
        });
      await this.prisma.mechanicProfile.update({
        where: { userId: mechanicId },
        data: { isOnline: true },
      });
      this.lastPersist.delete(mechanicId);
      if (input.location) await this.updateLocation(mechanicId, input.location);
    } else {
      // Offline: stop sharing. The stored position is dropped from the live store; matching
      // already ignores mechanics who are not online.
      await this.prisma.mechanicProfile.updateMany({
        where: { userId: mechanicId },
        data: { isOnline: false },
      });
      this.lastPersist.delete(mechanicId);
      await this.store.remove(mechanicId);
    }
    return this.status(mechanicId);
  }

  /** One fix from the app (socket or HTTP). Dropped with 'not_online' when they are offline. */
  async updateLocation(mechanicId: string, fix: LocationFixInput): Promise<LocationResult> {
    const now = this.clock.now();
    const p = { lng: fix.lng, lat: fix.lat };
    const last = this.lastPersist.get(mechanicId);
    let persisted = false;
    if (last === undefined || now - last >= this.env.LOCATION_PERSIST_SECONDS * 1000) {
      // The Postgres copy doubles as the online check: it only writes while is_online.
      if (!(await persistOnlineLocation(this.prisma, mechanicId, p, new Date(now)))) {
        this.lastPersist.delete(mechanicId);
        await this.store.remove(mechanicId);
        return 'not_online';
      }
      this.lastPersist.set(mechanicId, now);
      persisted = true;
    }
    await this.store.set(mechanicId, p, now);
    await this.relay.relay(mechanicId, p, fix.heading ?? null, persisted);
    return 'stored';
  }

  /** Throw-style wrapper for the HTTP fallback. */
  async updateLocationOrThrow(mechanicId: string, fix: LocationFixInput): Promise<void> {
    if ((await this.updateLocation(mechanicId, fix)) === 'not_online')
      throw new ConflictException({
        message: 'Go online to share your location',
        code: 'not_online',
      });
  }
}
