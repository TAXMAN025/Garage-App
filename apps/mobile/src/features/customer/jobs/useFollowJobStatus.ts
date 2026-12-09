import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect } from 'react';
import type { CustomerStackParamList } from '../../../app/navigation/types';
import { useActiveJob } from './api';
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

  useEffect(() => {
    if (!job || !navigation.isFocused()) return;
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
  }, [job, navigation, route.name]);

  return query;
}
