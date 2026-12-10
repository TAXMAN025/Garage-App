import type { Vehicle } from '@garage/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mockResponse, vehicles } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

/** GET /v1/customer/vehicles (default first). */
export function useVehicles() {
  return useQuery({
    queryKey: queryKeys.vehicles,
    queryFn: () =>
      fromSource<Vehicle[]>({
        feature: 'vehicles',
        mock: () => mockResponse(vehicles),
        api: () => http.get('/customer/vehicles'),
      }),
  });
}

export type NewVehicle = Omit<Vehicle, 'id' | 'isDefault'> & { isDefault?: boolean };
export type VehiclePatch = Partial<NewVehicle>;

/** The server owns "one default" (first vehicle, moving default, delete hand-over): refetch after writes. */
function useVehicleMutation<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.vehicles }),
  });
}

/** POST /v1/customer/vehicles */
export function useAddVehicle() {
  return useVehicleMutation((input: NewVehicle) =>
    fromSource<Vehicle>({
      feature: 'vehicles',
      mock: () => {
        const created = {
          ...input,
          id: `veh-${Date.now()}`,
          isDefault: !!input.isDefault || vehicles.length === 0,
        };
        if (created.isDefault) vehicles.forEach((v) => (v.isDefault = false));
        vehicles.push(created);
        return mockResponse(created);
      },
      api: () => http.post('/customer/vehicles', input),
    }),
  );
}

/** PATCH /v1/customer/vehicles/:id */
export function useUpdateVehicle() {
  return useVehicleMutation(({ id, patch }: { id: string; patch: VehiclePatch }) =>
    fromSource<Vehicle>({
      feature: 'vehicles',
      mock: () => {
        if (patch.isDefault) vehicles.forEach((v) => (v.isDefault = v.id === id));
        const v = vehicles.find((x) => x.id === id);
        if (v) Object.assign(v, { ...patch, isDefault: patch.isDefault ?? v.isDefault });
        return mockResponse(v as Vehicle);
      },
      api: () => http.patch(`/customer/vehicles/${id}`, patch),
    }),
  );
}

export function useSetDefaultVehicle() {
  const update = useUpdateVehicle();
  return {
    ...update,
    mutate: (id: string, opts?: Parameters<typeof update.mutate>[1]) =>
      update.mutate({ id, patch: { isDefault: true } }, opts),
  };
}

/** DELETE /v1/customer/vehicles/:id (soft delete). */
export function useDeleteVehicle() {
  return useVehicleMutation((vehicleId: string) =>
    fromSource<{ id: string }>({
      feature: 'vehicles',
      mock: () => {
        const i = vehicles.findIndex((v) => v.id === vehicleId);
        const [removed] = i >= 0 ? vehicles.splice(i, 1) : [];
        const first = vehicles[0];
        if (removed?.isDefault && first) first.isDefault = true;
        return mockResponse({ id: vehicleId });
      },
      api: () => http.delete(`/customer/vehicles/${vehicleId}`),
    }),
  );
}
