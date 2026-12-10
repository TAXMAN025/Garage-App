import { type Job, JobStatus } from '@garage/shared-types';
import { CommonActions, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { type QueryClient, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { MechanicStackParamList } from '../../../app/navigation/types';
import {
  LIVE_JOB_ID,
  liveJob,
  mockResponse,
  useJobSimulator,
  useMockSettings,
} from '../../../mocks';
import { fromSource, isLive } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';
import { type MechanicLiveRoute, mechanicRoutesForStatus } from './liveRoutes';

/** The mechanic's active job (mock: the shared simulator's live job). */
export function useMechanicActiveJob() {
  const status = useJobSimulator((s) => s.status);
  const booked = useJobSimulator((s) => s.booked);
  const live = isLive('dispatch');
  return useQuery({
    queryKey: live
      ? [...queryKeys.activeJob, 'mechanic', 'live']
      : [...queryKeys.activeJob, 'mechanic', status, booked?.service.id ?? null],
    queryFn: () =>
      fromSource<Job | null>({
        feature: 'dispatch',
        mock: () => mockResponse(status ? { ...liveJob(status, booked), startOtp: null } : null),
        // No current job comes back as an empty body.
        api: async () => {
          const j = await http.get<Job | null>('/mechanic/jobs/active');
          return j && 'id' in j ? j : null;
        },
      }),
    placeholderData: (previous) => previous,
    // The socket's job:status refreshes it; polling is the fallback.
    refetchInterval: live ? 15_000 : false,
  });
}

/** Refresh the live active job after an action. */
export function invalidateMechanicJob(qc: QueryClient) {
  return qc.invalidateQueries({ queryKey: [...queryKeys.activeJob, 'mechanic'] });
}

/** Move the simulated job on; mirrors POST /v1/mechanic/jobs/:id/{arrive,start,complete,...}. */
export function advanceJob(to: JobStatus) {
  useJobSimulator.getState().setStatus(to);
  // Mock customer: approves the quote a few seconds later.
  if (!useMockSettings.getState().autoSimulate) return;
  if (to === JobStatus.QuotePending) {
    setTimeout(() => {
      const now = useJobSimulator.getState().status;
      if (now === JobStatus.QuotePending)
        useJobSimulator.getState().setStatus(JobStatus.InProgress);
    }, 4000);
  }
}

/** Keeps the mechanic on the screen that matches the job status. */
export function useFollowMechanicJob() {
  const navigation = useNavigation<NativeStackNavigationProp<MechanicStackParamList>>();
  const route = useRoute();
  const query = useMechanicActiveJob();
  const job = query.data;

  useEffect(() => {
    if (query.isPending || !navigation.isFocused()) return;
    const allowed = job ? mechanicRoutesForStatus[job.status] : [];
    if (allowed.includes(route.name as MechanicLiveRoute)) return;
    const target = allowed[0];
    if (!target) {
      navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'MechanicTabs' }] }));
      return;
    }
    navigation.replace(target, { jobId: job?.id ?? LIVE_JOB_ID });
  }, [job, query.isPending, navigation, route.name]);

  return query;
}
