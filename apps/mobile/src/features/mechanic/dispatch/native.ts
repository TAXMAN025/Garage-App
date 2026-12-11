import { NativeEventEmitter, NativeModules, Platform } from 'react-native';

/** One position fix from the Android OnlineService. */
export interface NativeFix {
  lat: number;
  lng: number;
  accuracyM?: number;
  heading?: number;
  speedMps?: number;
  /** Epoch ms of the fix. */
  at: number;
}

interface DispatchNative {
  startOnline(): Promise<boolean>;
  stopOnline(): Promise<boolean>;
  isOnlineServiceRunning(): Promise<boolean>;
  showOffer(offerId: string, title: string, body: string, expiresAtMs: number): void;
  cancelOffer(offerId: string): void;
  startOfferAlert(untilMs: number): void;
  stopOfferAlert(): void;
  canUseFullScreenIntent(): Promise<boolean>;
  openFullScreenIntentSettings(): void;
  addListener(event: string): void;
  removeListeners(count: number): void;
}

const mod = (NativeModules as { GarageDispatch?: DispatchNative }).GarageDispatch;

/** Is the native side there (Android app build; not Jest or iOS yet)? */
export const hasDispatchNative = Platform.OS === 'android' && mod !== undefined;

const emitter = hasDispatchNative ? new NativeEventEmitter(mod as never) : null;

/** Thin typed wrapper; every call is a no-op where the native module is missing. */
export const dispatchNative = {
  startOnline: () => (mod ? mod.startOnline() : Promise.resolve(false)),
  stopOnline: () => (mod ? mod.stopOnline() : Promise.resolve(false)),
  isRunning: () => (mod ? mod.isOnlineServiceRunning() : Promise.resolve(false)),
  showOffer: (offerId: string, title: string, body: string, expiresAtMs: number) =>
    mod?.showOffer(offerId, title, body, expiresAtMs),
  cancelOffer: (offerId: string) => mod?.cancelOffer(offerId),
  /** Looping siren + vibration until stopOfferAlert or `untilMs`, whichever comes first. */
  startOfferAlert: (untilMs: number) => mod?.startOfferAlert(untilMs),
  stopOfferAlert: () => mod?.stopOfferAlert(),
  canUseFullScreenIntent: () => (mod ? mod.canUseFullScreenIntent() : Promise.resolve(true)),
  openFullScreenIntentSettings: () => mod?.openFullScreenIntentSettings(),
  onLocation(listener: (fix: NativeFix) => void): () => void {
    const sub = emitter?.addListener('GarageLocation', (e) => listener(e as NativeFix));
    return () => sub?.remove();
  },
};
