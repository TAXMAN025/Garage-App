import { create } from 'zustand';

/** Dev-menu switches that bend mock responses, to see error and empty states. */
interface MockSettings {
  failRequests: boolean;
  emptyLists: boolean;
  set: (patch: Partial<Pick<MockSettings, 'failRequests' | 'emptyLists'>>) => void;
}

export const useMockSettings = create<MockSettings>((set) => ({
  failRequests: false,
  emptyLists: false,
  set: (patch) => set(patch),
}));
