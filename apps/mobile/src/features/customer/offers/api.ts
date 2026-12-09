import type { Offer } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { mockResponse, offers } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useOffers() {
  return useQuery({
    queryKey: queryKeys.offers,
    queryFn: () =>
      fromSource<Offer[]>({
        mock: () => mockResponse(offers),
        api: () => http.get('/customer/offers'),
      }),
  });
}
