import type { JobOfferClosedPayload } from '@garage/api-client';
import { create } from 'zustand';

interface Availability {
  isOnline: boolean;
  setOnline: (online: boolean) => void;
  /** The last offer the server closed (lost / expired / cancelled), for the open popup. */
  closedOffer: JobOfferClosedPayload | null;
  setClosedOffer: (c: JobOfferClosedPayload | null) => void;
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
}));
