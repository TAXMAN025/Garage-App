import type { Quote } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { mockResponse, revisedQuote } from '../../../mocks';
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
