import type { Equipment, MechanicProfile, Skill } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../auth/store';
import {
  equipment,
  mechanicProfile,
  mockResponse,
  pendingMechanicProfile,
  skills,
} from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useMechanicProfile() {
  const kycStatus = useAuthStore((s) =>
    s.session?.role === 'mechanic' ? s.session.kycStatus : null,
  );
  return useQuery({
    queryKey: [...queryKeys.mechanicProfile, kycStatus],
    queryFn: () =>
      fromSource<MechanicProfile>({
        mock: () =>
          mockResponse(kycStatus === 'approved' ? mechanicProfile : pendingMechanicProfile),
        api: () => http.get('/mechanic/profile'),
      }),
  });
}

/** Skills and equipment to choose from during KYC. */
export function useCatalogueOptions() {
  return useQuery({
    queryKey: queryKeys.catalogueOptions,
    queryFn: () =>
      fromSource<{ skills: Skill[]; equipment: Equipment[] }>({
        mock: () => mockResponse({ skills, equipment }),
        api: () => http.get('/catalogue/options'),
      }),
  });
}
