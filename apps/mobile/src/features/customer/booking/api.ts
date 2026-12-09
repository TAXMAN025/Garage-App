import { type Estimate, rupees, type VehicleType } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { mockResponse, services } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

/** Mock estimate: visit fee + labour range scaled by vehicle type. */
function mockEstimate(serviceId: string, vehicleType: VehicleType): Estimate {
  const service = services.find((s) => s.id === serviceId);
  const scale = vehicleType === '2W' ? 1 : vehicleType === '4W' ? 1.6 : 2.2;
  const visitFee = Math.round((service?.fromPrice ?? rupees(199)) * scale);
  const labourMin = Math.round(rupees(100) * scale);
  const labourMax = Math.round(rupees(350) * scale);
  return {
    id: `est-${serviceId}-${vehicleType}`,
    serviceId,
    vehicleType,
    visitFee,
    labourMin,
    labourMax,
    surcharges: [],
    totalMin: visitFee + labourMin,
    totalMax: visitFee + labourMax,
  };
}

export function useEstimate(serviceId: string, vehicleType: VehicleType) {
  return useQuery({
    queryKey: queryKeys.estimate(serviceId, vehicleType),
    queryFn: () =>
      fromSource<Estimate>({
        mock: () => mockResponse(mockEstimate(serviceId, vehicleType)),
        api: () => http.post('/customer/estimates', { serviceId, vehicleType }),
      }),
  });
}
