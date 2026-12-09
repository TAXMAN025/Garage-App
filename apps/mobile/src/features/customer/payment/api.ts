import { type Invoice, JobStatus, type PaymentMethod } from '@garage/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { invoice, mockResponse, useJobSimulator } from '../../../mocks';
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

export type PayChannel = 'upi' | 'card' | 'netbanking' | 'wallet' | 'cash';

/**
 * Online: the app opens Razorpay checkout; success is only trusted from the server webhook,
 * so the app just waits for the job to become `paid`. Cash: the mechanic confirms.
 * Mock: marks the job paid after the delay.
 */
export function usePay(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (channel: PayChannel) =>
      fromSource<{ method: PaymentMethod }>({
        mock: async () => {
          const res = await mockResponse({
            method: (channel === 'cash' ? 'cash' : 'online') as PaymentMethod,
          });
          useJobSimulator.getState().setStatus(JobStatus.Paid);
          return res;
        },
        api: () => http.post(`/customer/jobs/${jobId}/payments`, { channel }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.activeJob }),
  });
}
