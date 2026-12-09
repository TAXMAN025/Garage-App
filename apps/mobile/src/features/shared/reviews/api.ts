import type { Review } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { mechanicReviews, mockResponse } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useMechanicReviews() {
  return useQuery({
    queryKey: queryKeys.reviews,
    queryFn: () =>
      fromSource<Review[]>({
        mock: () => mockResponse(mechanicReviews),
        api: () => http.get('/mechanic/reviews'),
      }),
  });
}
