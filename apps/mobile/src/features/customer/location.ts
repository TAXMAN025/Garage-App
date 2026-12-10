import type { GeoPoint } from '@garage/shared-types';
import { useBookingStore } from './booking/store';

/** Mock "current location" (Adajan). Real GPS via react-native-permissions comes with tracking. */
export const MOCK_CURRENT = {
  address: 'Near Star Bazaar, Adajan, Surat 395009',
  point: { lat: 21.1985, lng: 72.7908 } as GeoPoint,
};

/** Where the customer is: the booking's chosen spot, else their current location. */
export function useCustomerLocation(): GeoPoint {
  return useBookingStore((s) => s.location?.point) ?? MOCK_CURRENT.point;
}
