import type { Job, PresignedUpload, UserRole } from '@garage/shared-types';
import type { JobCreateInput } from '@garage/validation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { env } from '../../../config/env';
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

const jobsLive = () => !env.useMocks || env.liveFeatures.has('jobs');

/** The customer's current job, if any (home banner, tracking). */
export function useActiveJob() {
  // Mock: the simulator's status is part of the key, so a status change refetches like a socket push.
  const status = useJobSimulator((s) => s.status);
  const booked = useJobSimulator((s) => s.booked);
  const live = jobsLive();
  return useQuery({
    queryKey: live
      ? [...queryKeys.activeJob, 'live']
      : [...queryKeys.activeJob, status, booked?.service.id ?? null],
    queryFn: () =>
      fromSource<Job | null>({
        feature: 'jobs',
        mock: () => mockResponse(status ? liveJob(status, booked) : null),
        // No current job comes back as an empty body; React Query needs null, not undefined.
        api: () => http.get<Job | null>('/customer/jobs/active').then((j) => j ?? null),
      }),
    placeholderData: (previous) => previous,
    // JobRealtime pushes status and the mechanic's position; polling is the fallback.
    refetchInterval: live ? 10_000 : false,
  });
}

/** Upload an issue photo to private storage; returns the key the booking references. */
export async function uploadJobPhoto(uri: string, mimeType?: string): Promise<string> {
  const contentType = mimeType === 'image/png' || /\.png$/i.test(uri) ? 'image/png' : 'image/jpeg';
  const target = await http.post<PresignedUpload>('/customer/jobs/uploads', {
    kind: 'issue_photo',
    contentType,
  });
  const file = await (await fetch(uri)).blob();
  const res = await fetch(target.url, { method: 'PUT', headers: target.headers, body: file });
  if (!res.ok) throw new Error('A photo failed to upload. Check your connection and try again.');
  return target.key;
}

/** POST /v1/customer/jobs: create the booking in 'searching'. */
export function createJob(input: JobCreateInput): Promise<Job> {
  return http.post<Job>('/customer/jobs', input);
}

export { jobsLive };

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
        feature: 'jobs',
        api: () => http.get(`/customer/jobs/${jobId}`),
      }),
  });
}

export function useJobHistory(role: UserRole) {
  return useQuery({
    queryKey: queryKeys.jobHistory(role),
    queryFn: () =>
      fromSource<Job[]>({
        feature: role === 'customer' ? 'jobs' : undefined,
        mock: () => mockResponse(jobHistory),
        api: () => http.get(`/${role}/jobs`),
      }),
  });
}

/** Cancel the live job: POST /v1/customer/jobs/:id/cancel (through the job state machine). */
export function useCancelJob(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.activeJob }),
    mutationFn: (reason: string) =>
      fromSource<{ ok: true }>({
        feature: 'jobs',
        mock: async () => {
          const res = await mockResponse({ ok: true as const });
          useJobSimulator.getState().setStatus(null);
          return res;
        },
        api: () =>
          http
            .post(`/customer/jobs/${jobId}/cancel`, { reason })
            .then(() => ({ ok: true as const })),
      }),
  });
}
