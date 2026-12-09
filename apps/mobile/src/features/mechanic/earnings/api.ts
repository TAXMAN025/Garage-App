import type { EarningsSummary, LedgerEntry, Payout } from '@garage/shared-types';
import { useQuery } from '@tanstack/react-query';
import { earningsToday, earningsWeek, ledger, mockResponse, payouts } from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';

export function useEarnings(period: 'day' | 'week') {
  return useQuery({
    queryKey: queryKeys.earnings(period),
    queryFn: () =>
      fromSource<EarningsSummary>({
        mock: () => mockResponse(period === 'day' ? earningsToday : earningsWeek),
        api: () => http.get(`/mechanic/earnings?period=${period}`),
      }),
  });
}

export function useLedger() {
  return useQuery({
    queryKey: queryKeys.ledger,
    queryFn: () =>
      fromSource<LedgerEntry[]>({
        mock: () => mockResponse(ledger),
        api: () => http.get('/mechanic/ledger'),
      }),
  });
}

export function usePayouts() {
  return useQuery({
    queryKey: queryKeys.payouts,
    queryFn: () =>
      fromSource<Payout[]>({
        mock: () => mockResponse(payouts),
        api: () => http.get('/mechanic/payouts'),
      }),
  });
}
