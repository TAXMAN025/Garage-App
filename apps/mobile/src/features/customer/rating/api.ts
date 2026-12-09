import { useMutation } from '@tanstack/react-query';
import { mockResponse } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';

export interface RatingInput {
  rating: 1 | 2 | 3 | 4 | 5;
  tags: string[];
  comment: string;
}

export function useRateMechanic(jobId: string) {
  return useMutation({
    mutationFn: (input: RatingInput) =>
      fromSource<{ ok: true }>({
        mock: () => mockResponse({ ok: true as const }),
        api: () => http.post(`/customer/jobs/${jobId}/review`, input),
      }),
  });
}
