import { formatPaise } from '@garage/shared-types';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { BriefcaseBusiness } from 'lucide-react-native';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { serviceIcons } from '../../../../components/ServiceIcon';
import { ListRow, QueryState, Screen, StatusPill, Text } from '../../../../components/ui';
import { formatDate } from '../../../customer/history/format';
import { useJobHistory } from '../../../customer/jobs/api';

export function MechanicJobsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MechanicStackParamList>>();
  const history = useJobHistory('mechanic');
  return (
    <Screen testID="screen-MechanicJobs" safeTop>
      <Text variant="h1">Jobs</Text>
      <QueryState
        query={history}
        testID="mechanic-history"
        empty={{
          icon: BriefcaseBusiness,
          title: 'No jobs yet',
          body: 'Go online from Home to start getting jobs.',
        }}
      >
        {(jobs) =>
          jobs.map((j) => (
            <ListRow
              key={j.id}
              icon={serviceIcons[j.service.code]}
              title={`${j.service.name}${j.finalAmount ? ` · ${formatPaise(j.finalAmount)}` : ''}`}
              subtitle={`${formatDate(j.createdAt)} · ${j.pickup.address}`}
              right={<StatusPill status={j.status} />}
              onPress={() => navigation.navigate('MechanicJobDetail', { jobId: j.id })}
            />
          ))
        }
      </QueryState>
    </Screen>
  );
}
