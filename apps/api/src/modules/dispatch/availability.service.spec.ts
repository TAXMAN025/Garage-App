import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../database/prisma.service.js';
import { FakeClock, testEnv } from '../auth/testing.js';
import { AvailabilityService } from './availability.service.js';
import { MemoryLocationStore } from '../location/location-store.js';
import type { TrackingRelayService } from './tracking-relay.service.js';

const ID = '0190a000-0000-7000-8000-000000000001';
const FIX = { lat: 21.1959, lng: 72.7933 };

const IN_30_DAYS = new Date(new FakeClock().now() + 30 * 24 * 60 * 60 * 1000);

function setup(
  over: { kycStatus?: string; status?: string; subscriptionActiveUntil?: Date | null } | null = {},
) {
  const profile = over && {
    kycStatus: 'approved',
    status: 'active',
    subscriptionActiveUntil: IN_30_DAYS,
    ...over,
  };
  const state = { online: false, persisted: 0 };
  const prisma = {
    // persistOnlineLocation: writes only while online.
    $executeRaw: vi.fn(() => {
      if (!state.online) return Promise.resolve(0);
      state.persisted++;
      return Promise.resolve(1);
    }),
    mechanicProfile: {
      findUnique: vi.fn((a: { select: Record<string, unknown> }) =>
        Promise.resolve(
          'kycStatus' in a.select
            ? profile && {
                kycStatus: profile.kycStatus,
                subscriptionActiveUntil: profile.subscriptionActiveUntil,
                user: { status: profile.status },
              }
            : { isOnline: state.online, locationUpdatedAt: null },
        ),
      ),
      update: vi.fn(() => {
        state.online = true;
        return Promise.resolve({});
      }),
      updateMany: vi.fn(() => {
        state.online = false;
        return Promise.resolve({ count: 1 });
      }),
    },
  };
  const clock = new FakeClock();
  const store = new MemoryLocationStore();
  const relay = { relay: vi.fn(() => Promise.resolve()) };
  const svc = new AvailabilityService(
    prisma as unknown as PrismaService,
    store,
    clock,
    testEnv({ LOCATION_PERSIST_SECONDS: 30 }),
    relay as unknown as TrackingRelayService,
  );
  return { svc, state, clock, store, relay };
}

describe('AvailabilityService', () => {
  it('refuses to go online before KYC approval or when blocked', async () => {
    await expect(
      setup({ kycStatus: 'submitted', status: 'active' }).svc.setAvailability(ID, { online: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      setup({ kycStatus: 'approved', status: 'blocked' }).svc.setAvailability(ID, { online: true }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(setup(null).svc.setAvailability(ID, { online: true })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('refuses to go online without an active subscription', async () => {
    const past = new Date(new FakeClock().now() - 1000);
    for (const subscriptionActiveUntil of [null, past]) {
      await expect(
        setup({ subscriptionActiveUntil }).svc.setAvailability(ID, { online: true }),
      ).rejects.toMatchObject({ response: { code: 'subscription_inactive' } });
    }
  });

  it('goes online with a first position stored at once', async () => {
    const { svc, state, store } = setup();
    const r = await svc.setAvailability(ID, { online: true, location: FIX });
    expect(r.online).toBe(true);
    expect(state.persisted).toBe(1);
    expect((await store.get(ID))?.p).toEqual({ lng: FIX.lng, lat: FIX.lat });
  });

  it('keeps every fix live but copies to Postgres at most every 30 s', async () => {
    const { svc, state, clock, store, relay } = setup();
    await svc.setAvailability(ID, { online: true });
    expect(await svc.updateLocation(ID, FIX)).toBe('stored');
    for (let i = 0; i < 6; i++) {
      clock.advance(4000);
      expect(await svc.updateLocation(ID, { ...FIX, lat: FIX.lat + i / 1000 })).toBe('stored');
    }
    expect(state.persisted).toBe(1);
    expect((await store.get(ID))?.p.lat).toBeCloseTo(FIX.lat + 5 / 1000);
    // Every stored fix is offered to the job tracking relay; only the first was a Postgres copy.
    expect(relay.relay).toHaveBeenCalledTimes(7);
    expect(relay.relay.mock.calls.map((c) => (c as unknown[])[3])).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    clock.advance(6000); // 30 s since the first copy
    await svc.updateLocation(ID, FIX);
    expect(state.persisted).toBe(2);
  });

  it('drops fixes and clears the live position once offline', async () => {
    const { svc, store } = setup();
    await svc.setAvailability(ID, { online: true, location: FIX });
    await svc.setAvailability(ID, { online: false });
    expect(await store.get(ID)).toBeNull();
    expect(await svc.updateLocation(ID, FIX)).toBe('not_online');
    expect(await store.get(ID)).toBeNull();
    await expect(svc.updateLocationOrThrow(ID, FIX)).rejects.toBeInstanceOf(ConflictException);
  });

  it('notices going offline elsewhere at the next Postgres copy', async () => {
    const { svc, state, clock, store } = setup();
    await svc.setAvailability(ID, { online: true, location: FIX });
    state.online = false; // e.g. another API instance, or an admin
    clock.advance(31_000);
    expect(await svc.updateLocation(ID, FIX)).toBe('not_online');
    expect(await store.get(ID)).toBeNull();
  });
});
