import type { AppNotification, UserRole } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { customerNotifications, mechanicNotifications, mockResponse } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useNotifications(role: UserRole) {
  return useQuery({
    queryKey: queryKeys.notifications(role),
    queryFn: () =>
      fromSource<AppNotification[]>({
        mock: () =>
          mockResponse(role === 'customer' ? customerNotifications : mechanicNotifications),
        api: () => http.get(`/${role}/notifications`),
      }),
  });
}
