import { JobStatus, type Quote } from '@garage/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mockResponse, revisedQuote, useJobSimulator } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

/** Latest quote for a job (v2+ = mechanic revision). */
export function useQuote(jobId: string) {
  return useQuery({
    queryKey: queryKeys.quote(jobId),
    queryFn: () =>
      fromSource<Quote>({
        mock: () => mockResponse({ ...revisedQuote, jobId }),
        api: () => http.get(`/jobs/${jobId}/quotes/latest`),
      }),
  });
}

/** Approve → in_progress; reject → back to diagnosis (mechanic re-quotes or cancels). */
export function useRespondToQuote(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (decision: 'approve' | 'reject') =>
      fromSource<{ decision: 'approve' | 'reject' }>({
        mock: async () => {
          const res = await mockResponse({ decision });
          useJobSimulator
            .getState()
            .setStatus(decision === 'approve' ? JobStatus.InProgress : JobStatus.InDiagnosis);
          return res;
        },
        api: () => http.post(`/customer/jobs/${jobId}/quotes/latest/${decision}`),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.activeJob }),
  });
}
