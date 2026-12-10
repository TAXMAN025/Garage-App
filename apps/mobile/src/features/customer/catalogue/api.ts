import type { Service } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { mockResponse, services } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';
import { useCustomerLocation } from '../location';

/** GET /v1/services?lat&lng: bookable services in the customer's zone, with "from ₹X". */
export function useServices() {
  const at = useCustomerLocation();
  return useQuery({
    queryKey: queryKeys.services(at.lat, at.lng),
    queryFn: () =>
      fromSource<Service[]>({
        feature: 'catalogue',
        mock: () => mockResponse(services),
        api: () => http.get(`/services?lat=${at.lat}&lng=${at.lng}`),
      }),
  });
}
