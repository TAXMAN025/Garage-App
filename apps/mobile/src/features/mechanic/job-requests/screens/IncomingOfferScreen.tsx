import { formatPaise, JobStatus } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ApiError } from '@garage/api-client';
import { MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { serviceIcons } from '../../../../components/ServiceIcon';
import { Button, Card, QueryState, Screen, Text, useToast } from '../../../../components/ui';
import { LIVE_JOB_ID, useJobSimulator } from '../../../../mocks';
import { useTheme } from '../../../../theme';
import { formatPlate, vehicleTypeLabel } from '../../../customer/vehicles/labels';
import { isLive } from '../../../../services/dataSource';
import { queryKeys } from '../../../../services/queryKeys';
import { useQueryClient } from '@tanstack/react-query';
import { useAvailability } from '../../availability';
import { dispatchApi } from '../../dispatch/api';
import { useQuoteDraft } from '../../active-job/quoteDraft';
import { useIncomingOffer } from '../api';
import { dispatchNative } from '../../dispatch/native';

const closedMessage = {
  lost: 'Another mechanic took this job',
  expired: 'This offer has expired',
  cancelled: 'The customer cancelled this request',
} as const;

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
          stroke={colors.primary}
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
  const { colors } = useTheme();
  const offer = useIncomingOffer();
  const startBooking = useJobSimulator((s) => s.startBooking);
  const setStatus = useJobSimulator((s) => s.setStatus);
  const toast = useToast();
  const queryClient = useQueryClient();
  const live = isLive('dispatch');
  const closed = useAvailability((s) => s.closedOffer);
  const setClosedOffer = useAvailability((s) => s.setClosedOffer);
  const expiresAt = live ? offer.data?.expiresAt : undefined;
  const offerId = offer.data?.id;
  const [answering, setAnswering] = useState<'accept' | 'reject' | null>(null);
  const [openedAt] = useState(() => Date.now());
  const [now, setNow] = useState(openedAt);
  // Live offers count down to the server's expiry; the mock counts its own 45 s.
  const left = expiresAt
    ? Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 1000))
    : Math.max(0, OFFER_SECONDS - Math.floor((now - openedAt) / 1000));
  const [ringTotal] = useState(() =>
    expiresAt ? Math.max(1, Math.ceil((Date.parse(expiresAt) - openedAt) / 1000)) : OFFER_SECONDS,
  );

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  // Siren while the offer is on screen; leaving it (accept, reject, expiry, closed) stops it.
  useEffect(() => {
    dispatchNative.startOfferAlert(openedAt + ringTotal * 1000);
    return () => dispatchNative.stopOfferAlert();
  }, [openedAt, ringTotal]);

  useEffect(() => {
    if (left > 0 || answering) return;
    toast.show('Offer expired');
    navigation.goBack();
  }, [left, answering, navigation, toast]);

  // The server closed this offer (someone else won, it expired, the customer cancelled).
  useEffect(() => {
    if (!live || !closed || answering) return;
    // The close handler clears the cached offer too, so a null offer here means it was this one.
    if (offerId && closed.offerId !== offerId) return;
    setClosedOffer(null);
    toast.show(closedMessage[closed.reason]);
    navigation.goBack();
  }, [live, closed, offerId, answering, setClosedOffer, toast, navigation]);

  const acceptLive = async (o: { id: string; job: { code: string } }) => {
    setAnswering('accept');
    let jobId: string | null = null;
    try {
      const job = await dispatchApi.accept(o.id);
      jobId = job.id;
      // The job screens follow the active job: give them this one before navigating.
      queryClient.setQueryData([...queryKeys.activeJob, 'mechanic', 'live'], job);
      useQuoteDraft.getState().reset(); // a fresh job starts with an empty diagnosis
      toast.show(`Job ${o.job.code} is yours`, 'success');
    } catch (e) {
      const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
      toast.show(
        code === 'offer_taken'
          ? closedMessage.lost
          : code === 'offer_expired'
            ? closedMessage.expired
            : 'Could not accept. Try again.',
        'danger',
      );
    } finally {
      setAnswering(null);
      if (jobId) navigation.replace('JobNavigate', { jobId });
      else navigation.goBack();
    }
  };

  const rejectLive = async (id: string) => {
    setAnswering('reject');
    try {
      await dispatchApi.reject(id);
    } catch {
      // Expired or taken meanwhile: nothing to undo.
    } finally {
      setAnswering(null);
      navigation.goBack();
    }
  };

  const accept = () => {
    const o = offer.data;
    if (!o) return;
    if (live) {
      void acceptLive(o);
      return;
    }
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
            disabled={!offer.data || answering !== null}
            loading={answering === 'accept'}
          />
          <Button
            testID="offer-reject"
            label="Reject"
            variant="ghost"
            disabled={answering !== null}
            loading={answering === 'reject'}
            onPress={() =>
              live && offer.data ? void rejectLive(offer.data.id) : navigation.goBack()
            }
          />
        </>
      }
    >
      <Text variant="overline" color="secondary" align="center">
        New job request
      </Text>
      <CountdownRing seconds={left} total={ringTotal} />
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
                  <Icon size={24} color={colors.primary} />
                  <Text variant="h3">{o.job.service.name}</Text>
                </View>
                <Text color="secondary">
                  {o.job.vehicle.brand} {o.job.vehicle.model} ·{' '}
                  {vehicleTypeLabel[o.job.vehicle.type]} · {formatPlate(o.job.vehicle.plateNumber)}
                </Text>
                {o.job.issueText ? <Text>“{o.job.issueText}”</Text> : null}
                {o.photoUrls.length ? (
                  <ScrollView
                    horizontal
                    contentContainerStyle={styles.photos}
                    testID="offer-photos"
                  >
                    {o.photoUrls.map((uri) => (
                      <Image
                        key={uri}
                        source={{ uri }}
                        style={styles.photo}
                        accessibilityLabel="Issue photo"
                      />
                    ))}
                  </ScrollView>
                ) : null}
                <View style={styles.row}>
                  <MapPin size={18} color={colors.primary} />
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
  photos: { gap: space[2] },
  photo: { width: 96, height: 96, borderRadius: radius.md },
});
