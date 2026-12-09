import { create } from 'zustand';

interface Availability {
  isOnline: boolean;
  setOnline: (online: boolean) => void;
}

/**
 * Online toggle. Location is shared only while online (CLAUDE.md); the background location
 * service starts here once tracking lands (P2).
 */
export const useAvailability = create<Availability>((set) => ({
  isOnline: false,
  setOnline: (isOnline) => set({ isOnline }),
}));
