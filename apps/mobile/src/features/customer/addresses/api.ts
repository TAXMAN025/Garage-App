import type { SavedAddress } from '@garage/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addresses, mockResponse } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

/** GET /v1/customer/addresses */
export function useAddresses() {
  return useQuery({
    queryKey: queryKeys.addresses,
    queryFn: () =>
      fromSource<SavedAddress[]>({
        feature: 'addresses',
        mock: () => mockResponse([...addresses]),
        api: () => http.get('/customer/addresses'),
      }),
  });
}

export type NewAddress = Omit<SavedAddress, 'id'>;

function useAddressMutation<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.addresses }),
  });
}

/** POST /v1/customer/addresses */
export function useAddAddress() {
  return useAddressMutation((input: NewAddress) =>
    fromSource<SavedAddress>({
      feature: 'addresses',
      mock: () => {
        const created = { ...input, id: `addr-${Date.now()}` };
        addresses.push(created);
        return mockResponse(created);
      },
      api: () => http.post('/customer/addresses', input),
    }),
  );
}

/** PATCH /v1/customer/addresses/:id */
export function useUpdateAddress() {
  return useAddressMutation(({ id, patch }: { id: string; patch: Partial<NewAddress> }) =>
    fromSource<SavedAddress>({
      feature: 'addresses',
      mock: () => {
        const a = addresses.find((x) => x.id === id);
        if (a) Object.assign(a, patch);
        return mockResponse(a as SavedAddress);
      },
      api: () => http.patch(`/customer/addresses/${id}`, patch),
    }),
  );
}

/** DELETE /v1/customer/addresses/:id */
export function useDeleteAddress() {
  return useAddressMutation((id: string) =>
    fromSource<{ id: string }>({
      feature: 'addresses',
      mock: () => {
        const i = addresses.findIndex((a) => a.id === id);
        if (i >= 0) addresses.splice(i, 1);
        return mockResponse({ id });
      },
      api: () => http.delete(`/customer/addresses/${id}`),
    }),
  );
}
