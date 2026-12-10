import { formatPaise, type Job, JobStatus } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { JobMap } from '../../../../components/JobMap';
import { MechanicCard } from '../../../../components/MechanicCard';
import { SosButton } from '../../../../components/SosButton';
import {
  BottomSheet,
  Button,
  Card,
  Screen,
  Skeleton,
  StatusPill,
  Text,
} from '../../../../components/ui';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { CancelJobSheet } from '../CancelJobSheet';
import { StartCodeCard } from '../StartCodeCard';

const statusLine: Partial<Record<Job['status'], string>> = {
  accepted: 'Your mechanic is on the way.',
  arrived: 'Your mechanic has arrived. Share the start code.',
  in_diagnosis: 'Checking the problem. You may get a revised quote.',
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

export function TrackingScreen() {
  const { data: job } = useFollowJobStatus();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);

  if (!job) {
    return (
      <Screen testID="screen-Tracking">
        <Skeleton height={260} radius={12} />
        <Skeleton height={96} radius={12} />
      </Screen>
    );
  }

  const canCancel = job.status === JobStatus.Accepted || job.status === JobStatus.Arrived;

  return (
    <View style={styles.flex}>
      <Screen testID="screen-Tracking">
        <JobMap pickup={job.pickup.location} mechanic={mechanicPoint(job)} height={280} />
        <View style={styles.status}>
          <StatusPill status={job.status} />
          <Text variant="caption" color="secondary">
            {job.code}
          </Text>
        </View>
        <Text variant="h2">{statusLine[job.status] ?? job.service.name}</Text>
        {job.status === JobStatus.Accepted && job.distanceM != null ? (
          <Text color="secondary" testID="tracking-distance">
            {job.distanceM >= 1000
              ? `${(job.distanceM / 1000).toFixed(1)} km away`
              : `${job.distanceM} m away`}
            {job.etaMinutes ? ` · about ${job.etaMinutes} min` : ''}
          </Text>
        ) : null}
        {job.mechanic ? (
          <MechanicCard
            mechanic={job.mechanic}
            etaMinutes={job.status === JobStatus.Accepted ? job.etaMinutes : null}
            onCall={() =>
              void Linking.openURL(`tel:${job.mechanic?.maskedPhone.replace(/\s/g, '')}`)
            }
          />
        ) : null}
        {job.startOtp ? <StartCodeCard code={job.startOtp} /> : null}
        {job.finalAmount && job.status === JobStatus.InProgress ? (
          <Card variant="tint">
            <Text>Approved quote</Text>
            <Text variant="h2" tabular>
              {formatPaise(job.finalAmount)}
            </Text>
          </Card>
        ) : null}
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
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sos: { position: 'absolute', right: space[4], top: space[4] },
});
