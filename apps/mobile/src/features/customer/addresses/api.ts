import type { SavedAddress } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { addresses, mockResponse } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useAddresses() {
  return useQuery({
    queryKey: queryKeys.addresses,
    queryFn: () =>
      fromSource<SavedAddress[]>({
        mock: () => mockResponse(addresses),
        api: () => http.get('/customer/addresses'),
      }),
  });
}
