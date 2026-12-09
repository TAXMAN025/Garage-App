import type { JobStatus } from '@garage/shared-types';
import type { MechanicStackParamList } from '../../../app/navigation/types';

export type MechanicLiveRoute = Extract<
  keyof MechanicStackParamList,
  | 'JobNavigate'
  | 'JobArrived'
  | 'JobDiagnosis'
  | 'JobBuildQuote'
  | 'JobAwaitingApproval'
  | 'JobInProgress'
  | 'JobComplete'
  | 'JobCollectPayment'
>;

/** Mechanic screens that fit each status; [] = no active job, go home. */
export const mechanicRoutesForStatus: Record<JobStatus, MechanicLiveRoute[]> = {
  searching: [],
  no_mechanic: [],
  accepted: ['JobNavigate'],
  arrived: ['JobArrived'],
  in_diagnosis: ['JobDiagnosis', 'JobBuildQuote'],
  quote_pending: ['JobAwaitingApproval'],
  in_progress: ['JobInProgress'],
  escalated: ['JobInProgress'],
  completed: ['JobComplete', 'JobCollectPayment'],
  paid: ['JobCollectPayment'],
  cancelled: [],
};
