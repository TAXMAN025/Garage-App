import { useMockSettings } from './devSettings';

/** Fake network latency so loading states are visible. Tests set it to 0. */
let MOCK_LATENCY_MS = 600;

export function setMockLatency(ms: number): void {
  MOCK_LATENCY_MS = ms;
}

/** Deep copy so screens can't mutate the shared fixtures (mocks are plain JSON). */
const clone = <T>(data: T): T => JSON.parse(JSON.stringify(data)) as T;

export function mockResponse<T>(data: T, ms: number = MOCK_LATENCY_MS): Promise<T> {
  const { failRequests, emptyLists } = useMockSettings.getState();
  if (failRequests) return mockFailure('Could not reach Garage. Check your connection.', ms);
  if (emptyLists && Array.isArray(data)) data = [] as T;
  return new Promise((resolve) => setTimeout(() => resolve(clone(data)), ms));
}

/** Rejects after the delay; used by the dev menu to show error states. */
export function mockFailure(message = 'Something went wrong', ms: number = MOCK_LATENCY_MS) {
  return new Promise<never>((_, reject) => setTimeout(() => reject(new Error(message)), ms));
}
