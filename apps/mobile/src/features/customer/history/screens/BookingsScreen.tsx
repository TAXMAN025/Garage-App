import { formatPaise, formatPaiseRange } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ReceiptText } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { serviceIcons } from '../../../../components/ServiceIcon';
import { ListRow, QueryState, Screen, StatusPill, Text } from '../../../../components/ui';
import { useActiveJob, useJobHistory } from '../../jobs/api';
import { isLiveStatus, routesForStatus } from '../../jobs/liveRoutes';
import { formatDate } from '../format';

export function BookingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const history = useJobHistory('customer');
  const active = useActiveJob();
  const live = active.data && isLiveStatus(active.data.status) ? active.data : null;

  return (
    <Screen testID="screen-CustomerBookings" safeTop>
      <Text variant="h1">Bookings</Text>
      {live ? (
        <View style={styles.section}>
          <Text variant="overline" color="secondary">
            Current
          </Text>
          <ListRow
            testID="booking-live"
            icon={serviceIcons[live.service.code]}
            title={live.service.name}
            subtitle={`${live.code} · ${
              live.finalAmount
                ? formatPaise(live.finalAmount)
                : formatPaiseRange(live.estimateMin, live.estimateMax)
            }`}
            right={<StatusPill status={live.status} />}
            onPress={() =>
              navigation.navigate(routesForStatus[live.status][0] ?? 'Tracking', { jobId: live.id })
            }
          />
        </View>
      ) : null}
      <Text variant="overline" color="secondary">
        Past
      </Text>
      <QueryState
        query={history}
        testID="history"
        empty={{
          icon: ReceiptText,
          title: 'No bookings yet',
          body: 'Your completed and cancelled jobs show up here.',
          actionLabel: 'Book a service',
          onAction: () => navigation.navigate('BookingService'),
        }}
      >
        {(jobs) =>
          jobs
            .filter((j) => !isLiveStatus(j.status))
            .map((j) => (
              <ListRow
                key={j.id}
                testID={`history-${j.id}`}
                icon={serviceIcons[j.service.code]}
                title={j.service.name}
                subtitle={`${formatDate(j.createdAt)} · ${j.vehicle.brand} ${j.vehicle.model}`}
                right={
                  <View style={styles.right}>
                    {j.finalAmount ? (
                      <Text variant="bodyStrong" tabular>
                        {formatPaise(j.finalAmount)}
                      </Text>
                    ) : null}
                    <StatusPill status={j.status} />
                  </View>
                }
                onPress={() => navigation.navigate('JobDetail', { jobId: j.id })}
              />
            ))
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[2] },
  right: { alignItems: 'flex-end', gap: space[1] },
});
