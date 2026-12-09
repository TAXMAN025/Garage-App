import type { Job, UserRole } from '@garage/shared-types';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  allJobs,
  jobHistory,
  LIVE_JOB_ID,
  liveJob,
  mockResponse,
  useJobSimulator,
} from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

/** The customer's current job, if any (home banner, tracking). */
export function useActiveJob() {
  // Mock: the simulator's status is part of the key, so a status change refetches like a socket push.
  const status = useJobSimulator((s) => s.status);
  const booked = useJobSimulator((s) => s.booked);
  return useQuery({
    queryKey: [...queryKeys.activeJob, status, booked?.service.id ?? null],
    queryFn: () =>
      fromSource<Job | null>({
        mock: () => mockResponse(status ? liveJob(status, booked) : null),
        api: () => http.get('/customer/jobs/active'),
      }),
    placeholderData: (previous) => previous,
  });
}

export function useJob(jobId: string) {
  return useQuery({
    queryKey: queryKeys.job(jobId),
    queryFn: () =>
      fromSource<Job>({
        mock: () => {
          if (jobId === LIVE_JOB_ID) {
            const { status, booked } = useJobSimulator.getState();
            if (status) return mockResponse(liveJob(status, booked));
          }
          const job = allJobs.find((j) => j.id === jobId);
          if (!job) throw new Error(`Job ${jobId} not found`);
          return mockResponse(job);
        },
        api: () => http.get(`/jobs/${jobId}`),
      }),
  });
}

export function useJobHistory(role: UserRole) {
  return useQuery({
    queryKey: queryKeys.jobHistory(role),
    queryFn: () =>
      fromSource<Job[]>({
        mock: () => mockResponse(jobHistory),
        api: () => http.get(`/${role}/jobs`),
      }),
  });
}

/** Cancel the live job (fees per policy are applied server-side). */
export function useCancelJob(jobId: string) {
  return useMutation({
    mutationFn: (reason: string) =>
      fromSource<{ ok: true }>({
        mock: async () => {
          const res = await mockResponse({ ok: true as const });
          useJobSimulator.getState().setStatus(null);
          return res;
        },
        api: () => http.post(`/customer/jobs/${jobId}/cancel`, { reason }),
      }),
  });
}
