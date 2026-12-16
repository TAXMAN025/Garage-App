import { formatPaise, type Job, JobStatus, jobStatusLabel } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useState } from 'react';
import { Linking, Share, StyleSheet, View } from 'react-native';
import { EtaGauge } from '../../../../components/EtaGauge';
import { JobMap } from '../../../../components/JobMap';
import { JobProgressGauge } from '../../../../components/JobProgressGauge';
import { MechanicCard } from '../../../../components/MechanicCard';
import { NumberPlate } from '../../../../components/NumberPlate';
import { SosButton } from '../../../../components/SosButton';
import { WaitChecklist } from '../../../../components/WaitChecklist';
import { BottomSheet, Button, Card, Screen, Skeleton, Text } from '../../../../components/ui';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { CancelJobSheet } from '../CancelJobSheet';
import { StartCodeCard } from '../StartCodeCard';

const statusLine: Partial<Record<Job['status'], string>> = {
  arrived: 'Your mechanic is here',
  in_diagnosis: 'Checking the problem',
  quote_pending: 'Quote on its way',
  in_progress: 'Work under way',
  escalated: 'Finding a tow truck',
};

const statusNote: Partial<Record<Job['status'], string>> = {
  arrived: 'Share the start code so they can begin.',
  in_diagnosis: 'You may get a revised quote to approve before any extra work.',
  in_progress: 'Work is under way on the approved quote.',
  escalated: 'This needs a tow. We are finding a tow truck for you.',
};

/**
 * Mechanic marker while en route: the live position (socket job:mechanic_location, or the last
 * one the API knows); the mock places them a little north-east of the pickup.
 */
const mechanicPoint = (job: Job) => {
  if (job.status !== JobStatus.Accepted) return null;
  if (job.mechanicLocation !== undefined) return job.mechanicLocation;
  return { lat: job.pickup.location.lat + 0.012, lng: job.pickup.location.lng + 0.008 };
};

const km = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);

/** Farthest distance seen per job while en route: where the needle starts. */
const startDistance = new Map<string, number>();

/** 0..1 of the way from where the mechanic accepted to the customer, from the distances seen. */
function arrivalProgress(job: Job | null | undefined) {
  if (!job || job.status !== JobStatus.Accepted || job.distanceM == null) return 0;
  const start = Math.max(startDistance.get(job.id) ?? 0, job.distanceM, 1);
  startDistance.set(job.id, start);
  return 1 - job.distanceM / start;
}

export function TrackingScreen() {
  const { data: job } = useFollowJobStatus();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const progress = arrivalProgress(job);

  if (!job) {
    return (
      <Screen testID="screen-Tracking">
        <Skeleton height={260} radius={24} />
        <Skeleton height={96} radius={24} />
      </Screen>
    );
  }

  const enRoute = job.status === JobStatus.Accepted;
  const canCancel = enRoute || job.status === JobStatus.Arrived;
  const name = job.mechanic?.name.split(' ')[0];
  const call = () => void Linking.openURL(`tel:${job.mechanic?.maskedPhone.replace(/\s/g, '')}`);
  const shareTrip = () =>
    void Share.share({
      message: [
        `I'm getting roadside help through Garage (booking ${job.code}).`,
        job.mechanic
          ? `Mechanic: ${job.mechanic.name}${job.mechanic.vehicleNumber ? `, ${job.mechanic.vehicleNumber}` : ''}.`
          : null,
        enRoute && job.etaMinutes ? `Arriving in about ${job.etaMinutes} min.` : null,
        `Pickup: ${job.pickup.address}`,
      ]
        .filter(Boolean)
        .join('\n'),
    });

  return (
    <View style={styles.flex}>
      <Screen testID="screen-Tracking" contentStyle={styles.content}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Text variant="overline" color="secondary">
              {enRoute ? 'On the way' : jobStatusLabel(job.status)} · {job.code}
            </Text>
            <Text variant="h1" numberOfLines={2}>
              {enRoute
                ? `${name ?? 'Your mechanic'} is coming`
                : (statusLine[job.status] ?? job.service.name)}
            </Text>
          </View>
          {enRoute && job.mechanic?.vehicleNumber ? (
            <NumberPlate plate={job.mechanic.vehicleNumber} size="sm" />
          ) : null}
        </View>

        {enRoute ? (
          <>
            <EtaGauge
              testID="eta-gauge"
              minutes={job.etaMinutes}
              progress={progress}
              caption="Speedometer: the needle moves to Here as your mechanic gets closer."
            />
            {job.distanceM != null ? (
              <Text variant="label" color="secondary" align="center" testID="tracking-distance">
                {job.etaMinutes != null ? 'MIN AWAY · ' : ''}
                {km(job.distanceM).toUpperCase()}
              </Text>
            ) : null}
          </>
        ) : statusNote[job.status] ? (
          <Text color="secondary">{statusNote[job.status]}</Text>
        ) : null}

        <JobProgressGauge status={job.status} testID="job-progress" />

        {enRoute ? <WaitChecklist /> : null}

        {job.mechanic ? (
          <MechanicCard
            mechanic={job.mechanic}
            note={job.startOtp ? `Start code ${job.startOtp}` : undefined}
            onCall={call}
          />
        ) : null}
        {job.status === JobStatus.Arrived && job.startOtp ? (
          <StartCodeCard code={job.startOtp} />
        ) : null}
        {job.finalAmount && job.status === JobStatus.InProgress ? (
          <Card variant="tint">
            <Text variant="label">Approved quote</Text>
            <Text variant="display" tabular>
              {formatPaise(job.finalAmount)}
            </Text>
          </Card>
        ) : null}
        {enRoute ? (
          <View>
            <Text variant="overline" color="secondary" style={styles.mapLabel}>
              Live location
            </Text>
            <JobMap pickup={job.pickup.location} mechanic={mechanicPoint(job)} height={200} />
          </View>
        ) : null}
        <Button
          testID="tracking-share"
          label="Share live trip with family"
          variant="secondary"
          onPress={shareTrip}
        />
        {canCancel ? (
          <Button
            testID="tracking-cancel"
            label="Cancel booking"
            variant="ghost"
            onPress={() => setCancelOpen(true)}
          />
        ) : null}
      </Screen>
      <SosButton onPress={() => setSosOpen(true)} style={styles.sos} />
      <CancelJobSheet
        jobId={job.id}
        visible={cancelOpen}
        onClose={() => setCancelOpen(false)}
        feeNote={
          job.status === JobStatus.Arrived
            ? 'The mechanic has arrived, so the visit fee applies.'
            : undefined
        }
      />
      <BottomSheet visible={sosOpen} onClose={() => setSosOpen(false)} title="Emergency help">
        <Text color="secondary">
          If anyone is hurt or in danger, call 112 first. Your live location and job are shared with
          Garage support.
        </Text>
        <Button label="Call 112" variant="danger" onPress={() => void Linking.openURL('tel:112')} />
        <Button
          label="Call Garage support"
          variant="secondary"
          onPress={() => void Linking.openURL('tel:+912612000000')}
        />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: space[9] + space[5] },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
    paddingRight: space[9] + space[4],
  },
  mapLabel: { marginBottom: space[2] },
  sos: { position: 'absolute', right: space[4], top: space[4] },
});
