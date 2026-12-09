import type { Invoice } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { invoice, mockResponse } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useInvoice(jobId: string) {
  return useQuery({
    queryKey: queryKeys.invoice(jobId),
    queryFn: () =>
      fromSource<Invoice>({
        mock: () => mockResponse({ ...invoice, jobId }),
        api: () => http.get(`/jobs/${jobId}/invoice`),
      }),
  });
}
