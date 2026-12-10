import { formatPaiseRange } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Info } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { CustomerStackParamList } from '../../../../app/navigation/types';
import { MoneyRow } from '../../../../components/MoneyRow';
import { StepHeader } from '../../../../components/StepHeader';
import {
  Button,
  Card,
  Divider,
  QueryState,
  Screen,
  Skeleton,
  Text,
} from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useEstimate } from '../api';
import { useBookingStore } from '../store';
import { useBookingSelection } from '../useBookingParams';

function EstimateCard({
  serviceId,
  vehicleType,
}: {
  serviceId: string;
  vehicleType: '2W' | '4W' | 'commercial';
}) {
  const estimate = useEstimate(serviceId, vehicleType);
  return (
    <QueryState query={estimate} skeletonRows={1} testID="estimate">
      {(e) => (
        <Card style={styles.card} testID="estimate-card">
          <Text variant="overline" color="secondary">
            Estimated total
          </Text>
          <Text variant="display" tabular testID="estimate-total">
            {formatPaiseRange(e.totalMin, e.totalMax)}
          </Text>
          <Divider />
          <MoneyRow label="Visit fee" amount={e.visitFee} />
          <View style={styles.row}>
            <Text style={styles.flex}>Labour</Text>
            <Text tabular>{formatPaiseRange(e.labourMin, e.labourMax)}</Text>
          </View>
          {e.perKmTotal > 0 ? (
            <MoneyRow label={`Towing · ${e.distanceKm} km`} amount={e.perKmTotal} />
          ) : null}
          {e.surcharges.map((s) =>
            s.min === s.max ? (
              <MoneyRow key={s.type} label={s.label} amount={s.min} />
            ) : (
              <View key={s.type} style={styles.row}>
                <Text style={styles.flex}>{s.label}</Text>
                <Text tabular>{formatPaiseRange(s.min, s.max)}</Text>
              </View>
            ),
          )}
        </Card>
      )}
    </QueryState>
  );
}

export function BookingEstimateScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<CustomerStackParamList>>();
  const { serviceId, vehicleId } = useBookingStore();
  const { vehicle, service, isPending } = useBookingSelection();
  const { colors } = useTheme();
  const next = () =>
    serviceId && vehicleId && navigation.navigate('BookingConfirm', { serviceId, vehicleId });

  return (
    <Screen
      testID="screen-BookingEstimate"
      footer={<Button testID="booking-estimate-next" label="Continue" onPress={next} />}
    >
      <StepHeader step={5} total={6} title="Estimate" />
      <Text color="secondary">
        {service?.name} for your {vehicle ? `${vehicle.brand} ${vehicle.model}` : 'vehicle'}
      </Text>
      {isPending || !serviceId || !vehicle ? (
        <Skeleton height={180} radius={12} />
      ) : (
        <EstimateCard serviceId={serviceId} vehicleType={vehicle.type} />
      )}
      <Card variant="tint" style={styles.note}>
        <Info size={20} color={colors.primary} />
        <Text style={styles.flex}>
          Parts are extra. If the mechanic finds more work, they send a revised quote and nothing
          starts until you approve it.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space[3] },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  note: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start' },
});
