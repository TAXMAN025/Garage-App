import {
  type Job,
  JobStatus,
  type SavedAddress,
  type Service,
  type Vehicle,
} from '@garage/shared-types';
import { create } from 'zustand';
import { jobsByStatus } from './jobs';

/** What the customer chose when booking; applied on top of the template job. */
export interface BookedDetails {
  service: Pick<Service, 'id' | 'code' | 'name'>;
  vehicle: Pick<Vehicle, 'id' | 'type' | 'brand' | 'model' | 'plateNumber'>;
  pickup: { address: string; location: SavedAddress['location'] };
  drop?: { address: string; location: SavedAddress['location'] } | null;
  issueText: string | null;
  estimateMin: number;
  estimateMax: number;
}

interface JobSimulator {
  /** Status of the one live mock job; null = no active job. */
  status: JobStatus | null;
  booked: BookedDetails | null;
  setStatus: (status: JobStatus | null) => void;
  /** Customer confirmed a booking: start searching, a mechanic accepts after a few seconds. */
  startBooking: (details: BookedDetails) => void;
}

export const LIVE_JOB_ID = 'job-live';
const ACCEPT_AFTER_MS = 4000;
let acceptTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Stands in for the backend JobStateMachine on mock data. The dev menu can jump to any
 * status; screens follow the status the same way they will follow socket events.
 */
export const useJobSimulator = create<JobSimulator>((set, get) => ({
  status: JobStatus.Accepted,
  booked: null,
  setStatus: (status) => {
    if (acceptTimer) clearTimeout(acceptTimer);
    acceptTimer = null;
    set({ status });
  },
  startBooking: (details) => {
    get().setStatus(JobStatus.Searching);
    set({ booked: details });
    acceptTimer = setTimeout(() => {
      if (get().status === JobStatus.Searching) set({ status: JobStatus.Accepted });
    }, ACCEPT_AFTER_MS);
  },
}));

/** The live job for the current simulated status. */
export function liveJob(status: JobStatus, booked: BookedDetails | null): Job {
  const template = jobsByStatus[status];
  return {
    ...template,
    id: LIVE_JOB_ID,
    code: 'GRG-24A7K',
    ...(booked ?? {}),
  };
}
