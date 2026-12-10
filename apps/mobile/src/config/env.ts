import Config from 'react-native-config';

/**
 * Typed view of apps/mobile/.env (react-native-config). Values are strings at runtime;
 * USE_MOCKS defaults to true so screens work before the API exists.
 */
const useMocks = (Config.USE_MOCKS ?? 'true') === 'true';

export const env = {
  apiUrl: Config.API_URL ?? 'http://localhost:3000/v1',
  useMocks,
  /** Real OTP login can run while the other screens still use mocks. Defaults to USE_MOCKS. */
  useMockAuth: (Config.USE_MOCK_AUTH ?? String(useMocks)) === 'true',
  /**
   * Features already on the real API while the rest stay mocked, e.g. "profile,vehicles,addresses".
   * Ignored when USE_MOCKS=false (everything is live).
   */
  liveFeatures: new Set(
    (Config.LIVE_FEATURES ?? '')
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean),
  ),
  /**
   * Dev only: report a fixed Surat point instead of the phone's GPS while online, so testing never
   * stores a tester's real location and matching works from anywhere.
   */
  mockMechanicLocation:
    (Config.MOCK_MECHANIC_LOCATION ?? 'false') === 'true' &&
    (__DEV__ || Config.APP_ENV === 'standalone'),
  googleMapsApiKey: Config.GOOGLE_MAPS_API_KEY ?? '',
  razorpayKeyId: Config.RAZORPAY_KEY_ID ?? '',
} as const;
