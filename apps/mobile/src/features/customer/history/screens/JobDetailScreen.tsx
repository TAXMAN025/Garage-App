import { formatPaise, formatPaiseRange, jobStatusLabel } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LifeBuoy } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { MechanicCard } from '../../../../components/MechanicCard';
import {
  Button,
  Card,
  Divider,
  QueryState,
  Screen,
  StatusPill,
  Text,
} from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useJob } from '../../jobs/api';
import { formatDate, formatTime } from '../format';

export function JobDetailScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const route = useRoute<RouteProp<CustomerStackParamList, 'JobDetail'>>();
  const { params } = route;
  const job = useJob(params.jobId);
  const { colors } = useTheme();

  return (
    <Screen testID={`screen-${route.name}`}>
      <QueryState query={job} skeletonRows={3} testID="job">
        {(j) => (
          <>
            <View style={styles.head}>
              <View style={styles.flex}>
                <Text variant="h1">{j.service.name}</Text>
                <Text color="secondary">
                  {j.code} · {formatDate(j.createdAt)}
                </Text>
              </View>
              <StatusPill status={j.status} />
            </View>
            <Card style={styles.card}>
              <Text variant="bodyStrong">
                {j.vehicle.brand} {j.vehicle.model} · {j.vehicle.plateNumber}
              </Text>
              <Text color="secondary">{j.pickup.address}</Text>
              {j.issueText ? <Text>“{j.issueText}”</Text> : null}
              <Divider />
              <View style={styles.row}>
                <Text>
                  {j.status === 'paid' ? 'Paid' : j.finalAmount ? 'Approved amount' : 'Estimate'}
                </Text>
                <Text variant="bodyStrong" tabular>
                  {j.finalAmount
                    ? formatPaise(j.finalAmount)
                    : formatPaiseRange(j.estimateMin, j.estimateMax)}
                </Text>
              </View>
              {j.status === 'paid' && j.paymentMethod ? (
                <Text variant="caption" color="secondary">
                  Paid {j.paymentMethod === 'cash' ? 'in cash' : 'online'}
                </Text>
              ) : null}
            </Card>
            {j.mechanic ? <MechanicCard mechanic={j.mechanic} /> : null}
            <Text variant="h2">Timeline</Text>
            <Card style={styles.timeline}>
              {j.events.map((e, i) => (
                <View key={`${e.to}-${i}`} style={styles.event}>
                  <View style={styles.rail}>
                    <View
                      style={[
                        styles.dot,
                        {
                          backgroundColor:
                            i === j.events.length - 1 ? colors.primary : colors.border,
                        },
                      ]}
                    />
                    {i < j.events.length - 1 ? (
                      <View style={[styles.line, { backgroundColor: colors.border }]} />
                    ) : null}
                  </View>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{jobStatusLabel(e.to)}</Text>
                    <Text variant="caption" color="secondary">
                      {formatTime(e.at)}
                      {e.note ? ` · ${e.note}` : ''}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
            <Button
              label="Get help with this job"
              icon={LifeBuoy}
              variant="secondary"
              onPress={() => navigation.navigate('Help')}
            />
          </>
        )}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  card: { gap: space[2] },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  timeline: { gap: 0 },
  event: { flexDirection: 'row', gap: space[3], minHeight: 52 },
  rail: { width: 12, alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: radius.full, marginTop: 4 },
  line: { width: 2, flex: 1, marginVertical: 2 },
});
