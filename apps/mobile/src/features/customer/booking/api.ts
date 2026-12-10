import { type Estimate, rupees, type VehicleType } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { mockResponse, services } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';
import { useBookingStore } from './store';

/** Mock estimate: visit fee + labour range scaled by vehicle type. */
function mockEstimate(serviceId: string, vehicleType: VehicleType): Estimate {
  const service = services.find((s) => s.id === serviceId);
  const scale = vehicleType === '2W' ? 1 : vehicleType === '4W' ? 1.6 : 2.2;
  const visitFee = Math.round((service?.fromPrice ?? rupees(199)) * scale);
  const labourMin = Math.round(rupees(100) * scale);
  const labourMax = Math.round(rupees(350) * scale);
  return {
    id: `est-${serviceId}-${vehicleType}`,
    priceSnapshotId: `est-${serviceId}-${vehicleType}`,
    expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
    serviceId,
    zoneId: 'zone-surat',
    vehicleType,
    visitFee,
    labourMin,
    labourMax,
    distanceKm: null,
    perKmTotal: 0,
    surcharges: [],
    totalMin: visitFee + labourMin,
    totalMax: visitFee + labourMax,
  };
}

/** POST /v1/customer/estimates for the booking's location (and drop point for towing). */
export function useEstimate(serviceId: string, vehicleType: VehicleType) {
  const location = useBookingStore((s) => s.location?.point);
  const drop = useBookingStore((s) => s.dropPoint);
  const where = [location?.lat, location?.lng, drop?.lat, drop?.lng].join(',');
  return useQuery({
    queryKey: queryKeys.estimate(serviceId, vehicleType, where),
    enabled: !!serviceId,
    queryFn: () =>
      fromSource<Estimate>({
        feature: 'catalogue',
        mock: () => mockResponse(mockEstimate(serviceId, vehicleType)),
        api: () =>
          http.post('/customer/estimates', {
            serviceId,
            vehicleType,
            location,
            ...(drop ? { dropLocation: drop } : {}),
          }),
      }),
  });
}
