import { env } from '../config/env';

/** Backend features that can be switched to the real API one at a time (LIVE_FEATURES). */
export type LiveFeature =
  | 'profile'
  | 'vehicles'
  | 'addresses'
  | 'kyc'
  | 'catalogue'
  | 'jobs'
  /** Mechanic online toggle, live location, socket offers (P2.4). */
  | 'dispatch'
  /** Mechanic ₹799/month plan: buy, renew, status (P3.2). */
  | 'subscription';

export function isLive(feature: LiveFeature): boolean {
  return !env.useMocks || env.liveFeatures.has(feature);
}

/**
 * Every feature hook fetches through this: mocks when USE_MOCKS=true, the API otherwise.
 * A hook that names its `feature` goes live early when that feature is listed in LIVE_FEATURES.
 */
export function fromSource<T>(sources: {
  feature?: LiveFeature;
  mock: () => Promise<T>;
  api: () => Promise<T>;
}): Promise<T> {
  const live =
    !env.useMocks || (sources.feature !== undefined && env.liveFeatures.has(sources.feature));
  return live ? sources.api() : sources.mock();
}
