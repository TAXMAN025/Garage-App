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
  /**
   * Null when there is no token or it can't be read: Android invalidates keystore keys (e.g. after
   * the screen lock changes or a reinstall), and that must mean "signed out", not a stuck splash.
   */
  async loadRefreshToken(): Promise<string | null> {
    try {
      const entry = await Keychain.getGenericPassword({ service: SERVICE });
      return entry ? entry.password : null;
    } catch {
      await tokenStorage.clear();
      return null;
    }
  },
  async clear(): Promise<void> {
    try {
      await Keychain.resetGenericPassword({ service: SERVICE });
    } catch {
      // Nothing readable to clear.
    }
  },
};
