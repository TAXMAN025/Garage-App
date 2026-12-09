import { type Job, JobStatus } from '@garage/shared-types';
import { CommonActions, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { MechanicStackParamList } from '../../../app/navigation/types';
import {
  LIVE_JOB_ID,
  liveJob,
  mockResponse,
  useJobSimulator,
  useMockSettings,
} from '../../../mocks';
import { fromSource } from '../../../services/dataSource';
import { http } from '../../../services/http';
import { queryKeys } from '../../../services/queryKeys';
import { type MechanicLiveRoute, mechanicRoutesForStatus } from './liveRoutes';

/** The mechanic's active job (mock: the shared simulator's live job). */
export function useMechanicActiveJob() {
  const status = useJobSimulator((s) => s.status);
  const booked = useJobSimulator((s) => s.booked);
  return useQuery({
    queryKey: [...queryKeys.activeJob, 'mechanic', status, booked?.service.id ?? null],
    queryFn: () =>
      fromSource<Job | null>({
        mock: () => mockResponse(status ? { ...liveJob(status, booked), startOtp: null } : null),
        api: () => http.get('/mechanic/jobs/active'),
      }),
    placeholderData: (previous) => previous,
  });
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
