import { space } from '@garage/ui-tokens';
import { CommonActions, useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet, Button, Chip, Text, useToast } from '../../../components/ui';
import { ApiError } from '@garage/api-client';
import { useCancelJob } from '../jobs/api';

const REASONS = [
  'Found help nearby',
  'Mechanic is taking too long',
  'Booked by mistake',
  'Problem fixed itself',
  'Other',
];

export function CancelJobSheet({
  jobId,
  visible,
  onClose,
  feeNote,
}: {
  jobId: string;
  visible: boolean;
  onClose: () => void;
  feeNote?: string;
}) {
  const [reason, setReason] = useState<string | null>(null);
  const cancel = useCancelJob(jobId);
  const navigation = useNavigation();
  const toast = useToast();

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Cancel this booking?">
      <View style={styles.chips}>
        {REASONS.map((r) => (
          <Chip
            key={r}
            label={r}
            selected={reason === r}
            onPress={() => setReason(r)}
            testID={`cancel-reason-${r}`}
          />
        ))}
      </View>
      {feeNote ? <Text color="warning">{feeNote}</Text> : null}
      <Button
        testID="cancel-confirm"
        label="Cancel booking"
        variant="danger"
        disabled={!reason}
        loading={cancel.isPending}
        onPress={() =>
          reason &&
          cancel.mutate(reason, {
            onSuccess: () => {
              onClose();
              toast.show('Booking cancelled');
              navigation.dispatch(
                CommonActions.reset({ index: 0, routes: [{ name: 'CustomerTabs' }] }),
              );
            },
            // Live cancellation needs the job state machine (P2.2).
            onError: (e) =>
              toast.show(
                e instanceof ApiError && e.status === 404
                  ? 'Cancelling from the app arrives with the next update. Call support to cancel.'
                  : e.message,
                'danger',
              ),
          })
        }
      />
      <Button label="Keep booking" variant="ghost" onPress={onClose} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
