import type { Service } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { mockResponse, services } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useServices() {
  return useQuery({
    queryKey: queryKeys.services,
    queryFn: () =>
      fromSource<Service[]>({
        mock: () => mockResponse(services),
        api: () => http.get('/services'),
      }),
  });
}
