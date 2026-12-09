import Config from 'react-native-config';

/**
 * Typed view of apps/mobile/.env (react-native-config). Values are strings at runtime;
 * USE_MOCKS defaults to true so screens work before the API exists.
 */
export const env = {
  apiUrl: Config.API_URL ?? 'http://localhost:3000/v1',
  useMocks: (Config.USE_MOCKS ?? 'true') === 'true',
  googleMapsApiKey: Config.GOOGLE_MAPS_API_KEY ?? '',
  razorpayKeyId: Config.RAZORPAY_KEY_ID ?? '',
} as const;
