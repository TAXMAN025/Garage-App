import { formatPaise, JobStatus } from '@garage/shared-types';
import { colors as palette, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { serviceIcons } from '../../../../components/ServiceIcon';
import { Button, Card, QueryState, Screen, Text, useToast } from '../../../../components/ui';
import { LIVE_JOB_ID, useJobSimulator } from '../../../../mocks';
import { useTheme } from '../../../../theme';
import { formatPlate, vehicleTypeLabel } from '../../../customer/vehicles/labels';
import { useIncomingOffer } from '../api';

export const OFFER_SECONDS = 45;
const RING = 180;
const STROKE = 10;
const R = (RING - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

function CountdownRing({ seconds, total }: { seconds: number; total: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.ring} accessibilityLabel={`${seconds} seconds left`}>
      <Svg width={RING} height={RING}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={R}
          stroke={colors.border}
          strokeWidth={STROKE}
          fill="none"
        />
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={R}
          stroke={palette.blue[500]}
          strokeWidth={STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${CIRC} ${CIRC}`}
          strokeDashoffset={CIRC * (1 - seconds / total)}
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </Svg>
      <View style={styles.ringLabel}>
        <Text variant="display" tabular testID="offer-seconds">
          {seconds}
        </Text>
        <Text variant="caption" color="secondary">
          seconds
        </Text>
      </View>
    </View>
  );
}

/** Full-screen job offer: earnings, distance, 45 s to accept. */
export function IncomingOfferScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MechanicStackParamList>>();
  const offer = useIncomingOffer();
  const startBooking = useJobSimulator((s) => s.startBooking);
  const setStatus = useJobSimulator((s) => s.setStatus);
  const toast = useToast();
  const [left, setLeft] = useState(OFFER_SECONDS);

  useEffect(() => {
    if (left <= 0) {
      toast.show('Offer expired');
      navigation.goBack();
      return;
    }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left, navigation, toast]);

  const accept = () => {
    const o = offer.data;
    if (!o) return;
    // Mock: POST /v1/mechanic/offers/:id/accept (SELECT … FOR UPDATE on the server: first accept wins).
    startBooking({
      service: o.job.service,
      vehicle: o.job.vehicle,
      pickup: o.job.pickup,
      issueText: o.job.issueText,
      estimateMin: o.estEarning,
      estimateMax: o.estEarning,
    });
    setStatus(JobStatus.Accepted);
    navigation.replace('JobNavigate', { jobId: LIVE_JOB_ID });
  };

  return (
    <Screen
      testID="screen-IncomingOffer"
      safeTop
      footer={
        <>
          <Button
            testID="offer-accept"
            label="Accept job"
            onPress={accept}
            disabled={!offer.data}
          />
          <Button
            testID="offer-reject"
            label="Reject"
            variant="ghost"
            onPress={() => navigation.goBack()}
          />
        </>
      }
    >
      <Text variant="overline" color="secondary" align="center">
        New job request
      </Text>
      <CountdownRing seconds={left} total={OFFER_SECONDS} />
      <QueryState query={offer} skeletonRows={2} testID="offer">
        {(o) => {
          if (!o) return <Text align="center">No offer</Text>;
          const Icon = serviceIcons[o.job.service.code];
          return (
            <>
              <View style={styles.earning}>
                <Text color="secondary">You earn</Text>
                <Text variant="display" tabular testID="offer-earning">
                  {formatPaise(o.estEarning)}
                </Text>
              </View>
              <Card style={styles.card}>
                <View style={styles.row}>
                  <Icon size={24} color={palette.blue[500]} />
                  <Text variant="h3">{o.job.service.name}</Text>
                </View>
                <Text color="secondary">
                  {o.job.vehicle.brand} {o.job.vehicle.model} ·{' '}
                  {vehicleTypeLabel[o.job.vehicle.type]} · {formatPlate(o.job.vehicle.plateNumber)}
                </Text>
                {o.job.issueText ? <Text>“{o.job.issueText}”</Text> : null}
                <View style={styles.row}>
                  <MapPin size={18} color={palette.blue[500]} />
                  <Text style={styles.flex}>
                    {(o.distanceM / 1000).toFixed(1)} km · {o.job.pickup.address}
                  </Text>
                </View>
              </Card>
            </>
          );
        }}
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  ring: {
    width: RING,
    height: RING,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLabel: { position: 'absolute', alignItems: 'center' },
  earning: { alignItems: 'center', gap: space[1] },
  card: { gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
});
