import type { GeoPoint, PaymentMethod } from '@garage/shared-types';
import { create } from 'zustand';

export interface BookingDraft {
  serviceId: string | null;
  vehicleId: string | null;
  issueText: string;
  answers: Record<string, string>;
  photos: { uri: string }[];
  voiceNoteSeconds: number | null;
  location: { address: string; point: GeoPoint; savedAddressId: string | null } | null;
  /** Towing only: where to take the vehicle. */
  dropAddress: string;
  dropPoint: GeoPoint | null;
  paymentPreference: PaymentMethod;
  couponCode: string | null;
}

interface BookingState extends BookingDraft {
  update: (patch: Partial<BookingDraft>) => void;
  answer: (questionId: string, option: string) => void;
  reset: () => void;
}

const empty: BookingDraft = {
  serviceId: null,
  vehicleId: null,
  issueText: '',
  answers: {},
  photos: [],
  voiceNoteSeconds: null,
  location: null,
  dropAddress: '',
  dropPoint: null,
  paymentPreference: 'online',
  couponCode: null,
};

/** The booking being built across the 6 steps. Reset after confirm. */
export const useBookingStore = create<BookingState>((set) => ({
  ...empty,
  update: (patch) => set(patch),
  answer: (questionId, option) => set((s) => ({ answers: { ...s.answers, [questionId]: option } })),
  reset: () => set(empty),
}));

export const MAX_ISSUE_PHOTOS = 4;
