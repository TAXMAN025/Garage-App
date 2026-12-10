import { CommonActions, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useRef } from 'react';
import type { CustomerStackParamList } from '../../../app/navigation/types';
import { jobsLive, useActiveJob } from './api';
import { type LiveRoute, routesForStatus } from './liveRoutes';

/**
 * Keeps a live-job screen in step with the job status: if the current screen doesn't fit
 * the status any more, move to the one that does. The quote sheet opens over tracking and
 * closes back onto it.
 */
export function useFollowJobStatus() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const route = useRoute();
  const query = useActiveJob();
  const job = query.data;
  const seenJob = useRef(false);

  useEffect(() => {
    if (!navigation.isFocused()) return;
    if (job) seenJob.current = true;
    // Live: the job this screen was following ended elsewhere (mechanic closed it, ops cancelled
    // it): back to home. A stale "no job" from before booking doesn't count.
    if (job === null && seenJob.current && jobsLive() && !query.isFetching) {
      navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] }));
      return;
    }
    if (!job) return;
    const allowed = routesForStatus[job.status];
    const current = route.name as LiveRoute;
    if (allowed.includes(current)) return;
    const target = allowed[0];
    if (!target) return;
    if (current === 'QuoteApproval' && navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    if (target === 'QuoteApproval') navigation.navigate('QuoteApproval', { jobId: job.id });
    else navigation.replace(target, { jobId: job.id });
  }, [job, query.isFetching, navigation, route.name]);

  return query;
}
