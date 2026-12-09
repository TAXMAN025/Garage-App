import type { ServiceCode } from '@garage/shared-types';
import {
  BatteryCharging,
  CircleDot,
  Fuel,
  type LucideIcon,
  Truck,
  Wrench,
} from 'lucide-react-native';

export const serviceIcons: Record<ServiceCode, LucideIcon> = {
  tyre_puncture: CircleDot,
  battery_jumpstart: BatteryCharging,
  towing: Truck,
  fuel_delivery: Fuel,
  general_breakdown: Wrench,
};
