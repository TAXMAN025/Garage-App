import type { Job, UserRole } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { allJobs, jobHistory, jobsByStatus, mockResponse } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

/** The customer's current job, if any (home banner, tracking). */
export function useActiveJob() {
  return useQuery({
    queryKey: queryKeys.activeJob,
    queryFn: () =>
      fromSource<Job | null>({
        mock: () => mockResponse(jobsByStatus.accepted),
        api: () => http.get('/customer/jobs/active'),
      }),
  });
}

export function useJob(jobId: string) {
  return useQuery({
    queryKey: queryKeys.job(jobId),
    queryFn: () =>
      fromSource<Job>({
        mock: () => {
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
