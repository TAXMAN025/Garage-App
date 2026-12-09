import type { FuelType, VehicleType } from '@garage/shared-types';

export const vehicleTypeLabel: Record<VehicleType, string> = {
  '2W': 'Two-wheeler',
  '4W': 'Car',
  commercial: 'Commercial',
};

export const fuelLabel: Record<FuelType, string> = {
  petrol: 'Petrol',
  diesel: 'Diesel',
  cng: 'CNG',
  ev: 'Electric',
  hybrid: 'Hybrid',
};

/** GJ05AB1234 → "GJ 05 AB 1234" for display. */
export const formatPlate = (plate: string) =>
  plate.replace(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$/, (_, a, b, c, d) =>
    [a, b, c, d].filter(Boolean).join(' '),
  );
