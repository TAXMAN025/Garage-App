import type { Job, MechanicAvailability } from '@garage/shared-types';
import type { AvailabilityInput, LocationFixInput } from '@garage/validation';
import { http } from '../../../services/http';

/** Real API calls for going online and answering offers (LIVE_FEATURES "dispatch"). */
export const dispatchApi = {
  availability: () => http.get<MechanicAvailability>('/mechanic/availability'),
  setAvailability: (input: AvailabilityInput) =>
    http.put<MechanicAvailability>('/mechanic/availability', input),
  /** HTTP fallback when the socket is down. */
  sendLocation: (fix: LocationFixInput) => http.post<void>('/mechanic/location', fix),
  accept: (offerId: string) => http.post<Job>(`/mechanic/offers/${offerId}/accept`, {}),
  reject: (offerId: string) => http.post<void>(`/mechanic/offers/${offerId}/reject`, {}),
};
