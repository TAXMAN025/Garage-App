import type { Job, JobOffer, JobStatus } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { incomingOffer, jobsByStatus, mockResponse } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useIncomingOffer() {
  return useQuery({
    queryKey: queryKeys.incomingOffer,
    queryFn: () =>
      fromSource<JobOffer | null>({
        mock: () => mockResponse(incomingOffer),
        api: () => http.get('/mechanic/offers/current'),
      }),
  });
}

/** Mechanic's active job, by status for the mock (the dev menu picks the status). */
export function useMechanicActiveJob(status: JobStatus) {
  return useQuery({
    queryKey: queryKeys.jobByStatus(status),
    queryFn: () =>
      fromSource<Job>({
        mock: () => mockResponse(jobsByStatus[status]),
        api: () => http.get('/mechanic/jobs/active'),
      }),
  });
}
