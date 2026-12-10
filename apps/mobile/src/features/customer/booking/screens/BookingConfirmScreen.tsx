import { formatPaise, formatPaiseRange, type PaymentMethod } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { CommonActions, useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Divider,
  Input,
  Screen,
  Text,
  useToast,
} from '../../../../components/ui';
import { LIVE_JOB_ID, useJobSimulator } from '../../../../mocks';
import { ApiError } from '@garage/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../../../services/queryKeys';
import { authErrorMessage } from '../../../auth/api';
import { createJob, jobsLive, uploadJobPhoto } from '../../jobs/api';
import { useOffers } from '../../offers/api';
import { formatPlate } from '../../vehicles/labels';
import { useEstimate } from '../api';
import { useBookingStore } from '../store';
import { useBookingSelection } from '../useBookingParams';

export function BookingConfirmScreen() {
  const navigation = useNavigation();
  const toast = useToast();
  const draft = useBookingStore();
  const { service, vehicle } = useBookingSelection();
  const estimate = useEstimate(draft.serviceId ?? '', vehicle?.type ?? '2W');
  const offers = useOffers();
  const startBooking = useJobSimulator((s) => s.startBooking);
  const [coupon, setCoupon] = useState(draft.couponCode ?? '');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const applied = offers.data?.find((o) => o.code === draft.couponCode) ?? null;

  const applyCoupon = () => {
    const code = coupon.trim().toUpperCase();
    const offer = offers.data?.find((o) => o.code === code);
    if (!offer) return setCouponError('This code is not valid');
    setCouponError(null);
    draft.update({ couponCode: code });
    toast.show(`${code} applied`, 'success');
  };

  const qc = useQueryClient();

  const goSearching = (jobId: string) =>
    navigation.dispatch(
      CommonActions.reset({
        index: 1,
        routes: [{ name: 'CustomerTabs' }, { name: 'Searching', params: { jobId } }],
      }),
    );

  /** Real booking: photos to private storage, then POST /v1/customer/jobs with the signed estimate. */
  const confirmLive = async () => {
    const location = draft.location;
    const est = estimate.data;
    if (!service || !vehicle || !location || !est) return;
    setSubmitting(true);
    try {
      const media = [];
      for (const p of draft.photos)
        media.push({ kind: 'issue_photo' as const, fileKey: await uploadJobPhoto(p.uri) });
      const answers = Object.keys(draft.answers).length ? draft.answers : undefined;
      const job = await createJob({
        priceSnapshotId: est.priceSnapshotId,
        serviceId: service.id,
        vehicleId: vehicle.id,
        location: location.point,
        address: location.address,
        ...(draft.dropPoint && service.needsDropLocation
          ? { dropLocation: draft.dropPoint, dropAddress: draft.dropAddress || undefined }
          : {}),
        issueText: draft.issueText || undefined,
        issueAnswers: answers,
        media,
        isSos: false,
      });
      draft.reset();
      qc.setQueryData([...queryKeys.activeJob, 'live'], job);
      goSearching(job.id);
    } catch (e) {
      const code =
        e instanceof ApiError && e.body && typeof e.body === 'object' && 'code' in e.body
          ? e.body.code
          : null;
      if (code === 'estimate_expired' || code === 'estimate_stale') void estimate.refetch();
      toast.show(authErrorMessage(e, 'Could not book. Try again.'), 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const confirm = () => {
    if (jobsLive()) return void confirmLive();
    const location = draft.location;
    const est = estimate.data;
    if (!service || !vehicle || !location || !est) return;
    setSubmitting(true);
    // Mock: POST /v1/customer/jobs. The server snapshots the estimate and queues matching.
    setTimeout(() => {
      startBooking({
        service: { id: service.id, code: service.code, name: service.name },
        vehicle: {
          id: vehicle.id,
          type: vehicle.type,
          brand: vehicle.brand,
          model: vehicle.model,
          plateNumber: vehicle.plateNumber,
        },
        pickup: { address: location.address, location: location.point },
        // Mock geocode: the drop point sits near the pickup until the maps API is wired.
        drop: draft.dropAddress
          ? {
              address: draft.dropAddress,
              location: { lat: location.point.lat - 0.02, lng: location.point.lng + 0.01 },
            }
          : null,
        issueText: draft.issueText || null,
        estimateMin: est.totalMin,
        estimateMax: est.totalMax,
      });
      draft.reset();
      setSubmitting(false);
      goSearching(LIVE_JOB_ID);
    }, 600);
  };

  const pay = (m: PaymentMethod, label: string) => (
    <Chip
      key={m}
      label={label}
      selected={draft.paymentPreference === m}
      onPress={() => draft.update({ paymentPreference: m })}
      testID={`pay-pref-${m}`}
    />
  );

  return (
    <Screen
      testID="screen-BookingConfirm"
      footer={
        <Button
          testID="booking-confirm"
          label="Confirm and find a mechanic"
          loading={submitting}
          disabled={!estimate.data}
          onPress={confirm}
        />
      }
    >
      <Text variant="overline" color="secondary">
        Step 6 of 6
      </Text>
      <Text variant="h1">Confirm booking</Text>
      <Card style={styles.card}>
        <Text variant="h3">{service?.name}</Text>
        <Text color="secondary">
          {vehicle ? `${vehicle.brand} ${vehicle.model} · ${formatPlate(vehicle.plateNumber)}` : ''}
        </Text>
        <Divider />
        <Text>{draft.location?.address}</Text>
        {draft.dropAddress ? <Text color="secondary">Tow to: {draft.dropAddress}</Text> : null}
        {draft.issueText ? <Text color="secondary">“{draft.issueText}”</Text> : null}
        {draft.photos.length || draft.voiceNoteSeconds ? (
          <Text variant="caption" color="secondary">
            {draft.photos.length} photo{draft.photos.length === 1 ? '' : 's'}
            {draft.voiceNoteSeconds ? ` · voice note ${draft.voiceNoteSeconds}s` : ''}
          </Text>
        ) : null}
        <Divider />
        <View style={styles.row}>
          <Text variant="bodyStrong">Estimate</Text>
          <Text variant="bodyStrong" tabular>
            {estimate.data ? formatPaiseRange(estimate.data.totalMin, estimate.data.totalMax) : '…'}
          </Text>
        </View>
        {applied ? (
          <Text variant="caption" color="success">
            {applied.code}:{' '}
            {applied.discountType === 'flat' ? formatPaise(applied.value) : `${applied.value}%`}{' '}
            off, applied to the final bill
          </Text>
        ) : null}
      </Card>
      <Text variant="bodyStrong">How will you pay?</Text>
      <View style={styles.chips}>
        {pay('online', 'UPI / card')}
        {pay('cash', 'Cash')}
      </View>
      <Text variant="caption" color="secondary">
        You pay after the work is done.
      </Text>
      <View style={styles.coupon}>
        <View style={styles.flex}>
          <Input
            testID="coupon-input"
            label="Coupon"
            placeholder="FIRST50"
            autoCapitalize="characters"
            value={coupon}
            onChangeText={setCoupon}
            error={couponError ?? undefined}
          />
        </View>
        <Button
          label="Apply"
          variant="secondary"
          block={false}
          onPress={applyCoupon}
          style={styles.apply}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space[2] },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', gap: space[2] },
  coupon: { flexDirection: 'row', gap: space[2], alignItems: 'flex-end' },
  apply: { marginBottom: 0 },
});
