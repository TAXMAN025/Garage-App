import type { Vehicle } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { mockResponse, vehicles } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useVehicles() {
  return useQuery({
    queryKey: queryKeys.vehicles,
    queryFn: () =>
      fromSource<Vehicle[]>({
        mock: () => mockResponse(vehicles),
        api: () => http.get('/customer/vehicles'),
      }),
  });
}
