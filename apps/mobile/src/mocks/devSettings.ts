import { create } from 'zustand';

/** Dev-menu switches that bend mock responses, to see error and empty states. */
interface MockSettings {
  failRequests: boolean;
  emptyLists: boolean;
  /** Mechanic going online gets an offer after a few seconds; the customer "approves" quotes. */
  autoSimulate: boolean;
  set: (patch: Partial<Pick<MockSettings, 'failRequests' | 'emptyLists' | 'autoSimulate'>>) => void;
}

export const useMockSettings = create<MockSettings>((set) => ({
  failRequests: false,
  emptyLists: false,
  autoSimulate: true,
  set: (patch) => set(patch),
}));
