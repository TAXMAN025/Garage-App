import type { SavedAddress } from '@garage/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

export function useAddAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Omit<SavedAddress, 'id'>) =>
      fromSource<SavedAddress>({
        mock: () => mockResponse({ ...input, id: `addr-${Date.now()}` }),
        api: () => http.post('/customer/addresses', input),
      }),
    onSuccess: (created) =>
      qc.setQueryData<SavedAddress[]>(queryKeys.addresses, (list = []) => [...list, created]),
  });
}
