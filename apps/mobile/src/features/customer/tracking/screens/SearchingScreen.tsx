import { JobStatus } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { Search, SearchX } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { PulseRing } from '../../../../components/PulseRing';
import { Button, Card, EmptyState, Screen, Text } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { useJobSimulator } from '../../../../mocks';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { CancelJobSheet } from '../CancelJobSheet';

export function SearchingScreen() {
  const { data: job } = useFollowJobStatus();
  const { colors } = useTheme();
  const [cancelOpen, setCancelOpen] = useState(false);
  const retry = useJobSimulator((s) => s.startBooking);
  const booked = useJobSimulator((s) => s.booked);

  if (job?.status === JobStatus.NoMechanic) {
    return (
      <Screen testID="screen-Searching">
        <EmptyState
          testID="no-mechanic"
          icon={SearchX}
          title="No mechanic is free right now"
          body="Everyone nearby is busy. Try again in a few minutes, or call us and we'll arrange help."
          actionLabel="Search again"
          onAction={() => booked && retry(booked)}
        />
        <Button
          label="Call Garage support"
          variant="secondary"
          onPress={() => void Linking.openURL('tel:+912612000000')}
        />
      </Screen>
    );
  }

  return (
    <Screen
      testID="screen-Searching"
      footer={
        <Button
          testID="searching-cancel"
          label="Cancel"
          variant="ghost"
          onPress={() => setCancelOpen(true)}
        />
      }
    >
      <PulseRing>
        <Search size={36} color={colors.textOnPrimary} />
      </PulseRing>
      <Text variant="h1" align="center">
        Finding a mechanic near you
      </Text>
      <Text color="secondary" align="center">
        We're asking the nearest mechanics who can fix this. Usually under a minute.
      </Text>
      {job ? (
        <Card style={styles.card}>
          <Text variant="h3">{job.service.name}</Text>
          <Text color="secondary">{job.pickup.address}</Text>
          <Text variant="caption" color="secondary" tabular testID="searching-job-code">
            Booking {job.code}
          </Text>
        </Card>
      ) : null}
      {job ? (
        <CancelJobSheet jobId={job.id} visible={cancelOpen} onClose={() => setCancelOpen(false)} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { gap: space[1] } });
