import type { MechanicSubscription, SubscriptionPurchaseResult } from '@garage/shared-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { mockPurchase, mockResponse, mockSubscriptionFor } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';
import { useAuthStore } from '../../auth/store';

const useApproved = () =>
  useAuthStore((s) => s.session?.role === 'mechanic' && s.session.kycStatus === 'approved');

/** GET /v1/mechanic/subscription: the plan, its status and end date. */
export function useSubscription() {
  const approved = useApproved();
  return useQuery({
    queryKey: queryKeys.subscription,
    queryFn: () =>
      fromSource<MechanicSubscription>({
        feature: 'subscription',
        mock: () => mockResponse(mockSubscriptionFor(approved)),
        api: () => http.get('/mechanic/subscription'),
      }),
  });
}

/**
 * POST /v1/mechanic/subscription/purchase. The server decides the payment succeeded (the mock
 * gateway for now); the app only shows what it returns. The same idempotency key for retries of
 * one tap makes them one payment.
 */
export function usePurchaseSubscription() {
  const qc = useQueryClient();
  const approved = useApproved();
  return useMutation({
    mutationFn: (idempotencyKey: string) =>
      fromSource<SubscriptionPurchaseResult>({
        feature: 'subscription',
        mock: () => mockResponse(mockPurchase(approved)),
        api: () =>
          http.post('/mechanic/subscription/purchase', { planCode: 'monthly', idempotencyKey }),
      }),
    onSuccess: (r) => qc.setQueryData(queryKeys.subscription, r.subscription),
  });
}

/** A fresh key per purchase attempt (not cryptographic: it only dedupes retries). */
export const newPurchaseKey = (): string =>
  `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
