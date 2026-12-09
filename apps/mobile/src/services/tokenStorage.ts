import * as Keychain from 'react-native-keychain';

const SERVICE = 'app.garage.auth';

/**
 * The refresh token lives in the OS keystore (Android Keystore / iOS Keychain), never in MMKV or
 * AsyncStorage. The access token is kept in memory only.
 */
export const tokenStorage = {
  async saveRefreshToken(token: string): Promise<void> {
    await Keychain.setGenericPassword('refresh', token, {
      service: SERVICE,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
  },
  async loadRefreshToken(): Promise<string | null> {
    const entry = await Keychain.getGenericPassword({ service: SERVICE });
    return entry ? entry.password : null;
  },
  async clear(): Promise<void> {
    await Keychain.resetGenericPassword({ service: SERVICE });
  },
};
