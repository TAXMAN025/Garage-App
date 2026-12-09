import type { Vehicle } from '@garage/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

export type NewVehicle = Omit<Vehicle, 'id' | 'isDefault'> & { isDefault?: boolean };

export function useAddVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewVehicle) =>
      fromSource<Vehicle>({
        mock: () =>
          mockResponse({ ...input, id: `veh-${Date.now()}`, isDefault: !!input.isDefault }),
        api: () => http.post('/customer/vehicles', input),
      }),
    onSuccess: (created) =>
      qc.setQueryData<Vehicle[]>(queryKeys.vehicles, (list = []) => [
        ...list.map((v) => (created.isDefault ? { ...v, isDefault: false } : v)),
        created,
      ]),
  });
}

export function useSetDefaultVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vehicleId: string) =>
      fromSource<{ id: string }>({
        mock: () => mockResponse({ id: vehicleId }),
        api: () => http.patch(`/customer/vehicles/${vehicleId}`, { isDefault: true }),
      }),
    onSuccess: ({ id }) =>
      qc.setQueryData<Vehicle[]>(queryKeys.vehicles, (list = []) =>
        list.map((v) => ({ ...v, isDefault: v.id === id })),
      ),
  });
}

export function useDeleteVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vehicleId: string) =>
      fromSource<{ id: string }>({
        mock: () => mockResponse({ id: vehicleId }),
        api: () => http.delete(`/customer/vehicles/${vehicleId}`),
      }),
    onSuccess: ({ id }) =>
      qc.setQueryData<Vehicle[]>(queryKeys.vehicles, (list = []) =>
        list.filter((v) => v.id !== id),
      ),
  });
}
