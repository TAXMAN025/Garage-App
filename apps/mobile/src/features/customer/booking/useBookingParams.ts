import { useMemo } from 'react';
import { useServices } from '../catalogue/api';
import { useVehicles } from '../vehicles/api';
import { useBookingStore } from './store';

/** The service and vehicle chosen so far, resolved from the cached lists. */
export function useBookingSelection() {
  const serviceId = useBookingStore((s) => s.serviceId);
  const vehicleId = useBookingStore((s) => s.vehicleId);
  const services = useServices();
  const vehicles = useVehicles();
  return useMemo(
    () => ({
      service: services.data?.find((s) => s.id === serviceId) ?? null,
      vehicle: vehicles.data?.find((v) => v.id === vehicleId) ?? null,
      isPending: services.isPending || vehicles.isPending,
    }),
    [services.data, vehicles.data, serviceId, vehicleId, services.isPending, vehicles.isPending],
  );
}
