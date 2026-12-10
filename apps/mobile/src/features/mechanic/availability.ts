import type { JobOfferClosedPayload } from '@garage/api-client';
import type { GeoPoint } from '@garage/shared-types';
import { create } from 'zustand';

/** Dev (MOCK_MECHANIC_LOCATION): a simulated drive from the stand-in point to the customer. */
export interface MockTrip {
  jobId: string;
  from: GeoPoint;
  to: GeoPoint;
  startedAt: number;
}

interface Availability {
  isOnline: boolean;
  setOnline: (online: boolean) => void;
  /** The last offer the server closed (lost / expired / cancelled), for the open popup. */
  closedOffer: JobOfferClosedPayload | null;
  setClosedOffer: (c: JobOfferClosedPayload | null) => void;
  /** The last position sent to the API (what the customer sees). */
  lastFix: GeoPoint | null;
  setLastFix: (p: GeoPoint) => void;
  trip: MockTrip | null;
  setTrip: (t: MockTrip | null) => void;
}

/**
 * Online toggle. Location is shared only while online (CLAUDE.md): DispatchController starts the
 * Android foreground location service when this turns true and stops it when it turns false.
 */
export const useAvailability = create<Availability>((set) => ({
  isOnline: false,
  setOnline: (isOnline) => set({ isOnline }),
  closedOffer: null,
  setClosedOffer: (closedOffer) => set({ closedOffer }),
  lastFix: null,
  setLastFix: (lastFix) => set({ lastFix }),
  trip: null,
  setTrip: (trip) => set({ trip }),
}));
