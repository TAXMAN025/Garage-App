import type { JobStatus, UserRole, VehicleType } from '@garage/shared-types';

/** One place for TanStack Query keys so invalidation stays consistent. */
export const queryKeys = {
  me: ['me'] as const,
  services: (lat: number, lng: number) => ['services', lat.toFixed(3), lng.toFixed(3)] as const,
  vehicles: ['vehicles'] as const,
  addresses: ['addresses'] as const,
  estimate: (serviceId: string, vehicleType: VehicleType, where: string) =>
    ['estimate', serviceId, vehicleType, where] as const,
  activeJob: ['jobs', 'active'] as const,
  job: (jobId: string) => ['jobs', jobId] as const,
  jobHistory: (role: UserRole) => ['jobs', 'history', role] as const,
  jobByStatus: (status: JobStatus) => ['jobs', 'by-status', status] as const,
  quote: (jobId: string) => ['quotes', jobId] as const,
  invoice: (jobId: string) => ['invoices', jobId] as const,
  notifications: (role: UserRole) => ['notifications', role] as const,
  offers: ['offers'] as const,
  mechanicProfile: ['mechanic', 'profile'] as const,
  incomingOffer: ['mechanic', 'incoming-offer'] as const,
  earnings: (period: 'day' | 'week') => ['mechanic', 'earnings', period] as const,
  ledger: ['mechanic', 'ledger'] as const,
  payouts: ['mechanic', 'payouts'] as const,
  reviews: ['mechanic', 'reviews'] as const,
  catalogueOptions: ['catalogue', 'options'] as const,
  subscription: ['mechanic', 'subscription'] as const,
};
