import type { DocType, VehicleType } from '@garage/shared-types';
import { create } from 'zustand';

export type KycDocType = Extract<DocType, 'aadhaar' | 'driving_licence' | 'vehicle_rc' | 'selfie'>;

export interface KycDocDraft {
  uri: string;
  /** Only the last 4 digits are ever kept (CLAUDE.md: KYC). */
  last4: string | null;
  /** Storage key once the file is uploaded; null while uploading or after a failure. */
  fileKey: string | null;
  upload: 'uploading' | 'done' | 'error';
}

export interface KycDraft {
  name: string;
  homeArea: string;
  photoUri: string | null;
  avatarKey: string | null;
  skillIds: string[];
  vehicleTypes: VehicleType[];
  equipmentIds: string[];
  documents: Partial<Record<KycDocType, KycDocDraft>>;
  bank: { holder: string; accountLast4: string; ifsc: string; upiId: string };
}

interface KycState extends KycDraft {
  update: (patch: Partial<KycDraft>) => void;
  toggle: (key: 'skillIds' | 'equipmentIds', id: string) => void;
  toggleVehicleType: (t: VehicleType) => void;
  setDocument: (type: KycDocType, doc: KycDocDraft | null) => void;
  reset: () => void;
}

const empty: KycDraft = {
  name: '',
  homeArea: '',
  photoUri: null,
  avatarKey: null,
  skillIds: [],
  vehicleTypes: [],
  equipmentIds: [],
  documents: {},
  bank: { holder: '', accountLast4: '', ifsc: '', upiId: '' },
};

export const REQUIRED_DOCS: KycDocType[] = ['aadhaar', 'driving_licence', 'selfie'];

export const docLabel: Record<DocType, string> = {
  aadhaar: 'Aadhaar card',
  pan: 'PAN card',
  driving_licence: 'Driving licence',
  vehicle_rc: 'Vehicle RC',
  selfie: 'Selfie',
  other: 'Other document',
};

/** KYC answers across the 6 steps, submitted to POST /v1/mechanic/kyc. Files upload as they are picked. */
export const useKycStore = create<KycState>((set) => ({
  ...empty,
  update: (patch) => set(patch),
  toggle: (key, id) =>
    set((s) => ({ [key]: s[key].includes(id) ? s[key].filter((x) => x !== id) : [...s[key], id] })),
  toggleVehicleType: (t) =>
    set((s) => ({
      vehicleTypes: s.vehicleTypes.includes(t)
        ? s.vehicleTypes.filter((x) => x !== t)
        : [...s.vehicleTypes, t],
    })),
  setDocument: (type, doc) =>
    set((s) => {
      const documents = { ...s.documents };
      if (doc) documents[type] = doc;
      else delete documents[type];
      return { documents };
    }),
  reset: () => set(empty),
}));
