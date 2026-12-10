import { Linking, PermissionsAndroid, Platform, type Permission } from 'react-native';
import { dispatchNative } from './native';

export type PermissionKey = 'location' | 'background' | 'notifications' | 'fullScreen';
export type PermissionState = 'granted' | 'denied' | 'blocked' | 'unavailable';

const P = PermissionsAndroid.PERMISSIONS;
const api = Platform.OS === 'android' ? Number(Platform.Version) : 0;

/** Required to go online; the others make offers reach you reliably and are recommended. */
export const REQUIRED: PermissionKey[] = ['location', 'notifications'];

const androidPermission: Partial<Record<PermissionKey, Permission>> = {
  location: P.ACCESS_FINE_LOCATION,
  background: P.ACCESS_BACKGROUND_LOCATION,
  notifications: P.POST_NOTIFICATIONS,
};

/** Permissions this Android version doesn't have count as granted. */
const notOnThisVersion = (key: PermissionKey) =>
  (key === 'background' && api < 29) ||
  (key === 'notifications' && api < 33) ||
  (key === 'fullScreen' && api < 34);

export async function checkPermission(key: PermissionKey): Promise<PermissionState> {
  if (Platform.OS !== 'android') return 'unavailable';
  if (notOnThisVersion(key)) return 'granted';
  if (key === 'fullScreen')
    return (await dispatchNative.canUseFullScreenIntent()) ? 'granted' : 'denied';
  const perm = androidPermission[key];
  return perm && (await PermissionsAndroid.check(perm)) ? 'granted' : 'denied';
}

export async function checkAll(): Promise<Record<PermissionKey, PermissionState>> {
  const keys: PermissionKey[] = ['location', 'background', 'notifications', 'fullScreen'];
  const states = await Promise.all(keys.map(checkPermission));
  return Object.fromEntries(keys.map((k, i) => [k, states[i]])) as Record<
    PermissionKey,
    PermissionState
  >;
}

/**
 * Ask for one permission. Android 11+ never shows a dialog for background location ("Allow all
 * the time" lives in Settings), and full-screen notifications are a Settings switch too.
 */
export async function requestPermission(key: PermissionKey): Promise<PermissionState> {
  if (Platform.OS !== 'android') return 'unavailable';
  if (notOnThisVersion(key)) return 'granted';
  if (key === 'fullScreen') {
    dispatchNative.openFullScreenIntentSettings();
    return 'denied'; // re-checked when the app comes back
  }
  if (key === 'background' && (await checkPermission('location')) !== 'granted') return 'denied';
  const perm = androidPermission[key];
  if (!perm) return 'unavailable';
  const r = await PermissionsAndroid.request(perm);
  if (r === PermissionsAndroid.RESULTS.GRANTED) return 'granted';
  if (r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
    // No dialog any more: the switch is in the app's Settings page.
    await Linking.openSettings();
    return 'blocked';
  }
  return 'denied';
}
