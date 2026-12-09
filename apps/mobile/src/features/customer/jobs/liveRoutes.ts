import { JobStatus } from '@garage/shared-types';
import type { CustomerStackParamList } from '../../../app/navigation/types';

export type LiveRoute = Extract<
  keyof CustomerStackParamList,
  | 'Searching'
  | 'MechanicAssigned'
  | 'Tracking'
  | 'QuoteApproval'
  | 'PaymentMethod'
  | 'PaymentSuccess'
  | 'RateMechanic'
  | 'JobDetail'
>;

/**
 * Which live-job screens make sense for each status. The first one is where we send the
 * user when the status changes underneath them (socket push, or the dev menu on mocks).
 */
export const routesForStatus: Record<JobStatus, LiveRoute[]> = {
  searching: ['Searching'],
  no_mechanic: ['Searching'],
  accepted: ['MechanicAssigned', 'Tracking'],
  arrived: ['Tracking'],
  in_diagnosis: ['Tracking'],
  quote_pending: ['QuoteApproval'],
  in_progress: ['Tracking'],
  escalated: ['Tracking'],
  completed: ['PaymentMethod'],
  paid: ['PaymentSuccess', 'RateMechanic'],
  cancelled: ['JobDetail'],
};

export const isLiveStatus = (s: JobStatus) =>
  !([JobStatus.Paid, JobStatus.Cancelled] as JobStatus[]).includes(s);
