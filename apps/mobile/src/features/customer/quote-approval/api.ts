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
      fromSource<Quote | null>({
        feature: 'jobs',
        mock: () => mockResponse({ ...revisedQuote, jobId }),
        api: async () => {
          const q = await http.get<Quote | null>(`/customer/jobs/${jobId}/quotes/latest`);
          return q && 'id' in q ? q : null;
        },
      }),
    // Never answer a stale quote: always fetch the latest when the sheet opens.
    refetchOnMount: 'always',
    staleTime: 0,
  });
}

/** Approve → in_progress; reject → back to diagnosis (mechanic re-quotes or cancels). */
export function useRespondToQuote(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      decision,
      reason,
      quoteId,
    }: {
      decision: 'approve' | 'reject';
      reason?: string;
      /** The quote on screen; the API refuses if a newer one replaced it. */
      quoteId?: string;
    }) =>
      fromSource<{ decision: 'approve' | 'reject' }>({
        feature: 'jobs',
        mock: async () => {
          const res = await mockResponse({ decision });
          useJobSimulator
            .getState()
            .setStatus(decision === 'approve' ? JobStatus.InProgress : JobStatus.InDiagnosis);
          return res;
        },
        api: async () => {
          await http.post(
            `/customer/jobs/${jobId}/quotes/latest/${decision}`,
            decision === 'reject' ? { reason, quoteId } : { quoteId },
          );
          return { decision };
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.activeJob });
      void qc.invalidateQueries({ queryKey: queryKeys.quote(jobId) });
    },
    // e.g. quote_changed: show the newer quote instead.
    onError: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.quote(jobId) });
      void qc.invalidateQueries({ queryKey: queryKeys.activeJob });
    },
  });
}
