import { ApiError } from '@garage/api-client';
import type { GeoPoint, Job } from '@garage/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { JobMap } from '../../../components/JobMap';
import { BottomSheet, Button, Input, Text, useToast } from '../../../components/ui';
import { mechanicQuoteApi } from './api';
import { invalidateMechanicJob } from './useMechanicJob';

/** About 1.5 km north-east: a starting pin for the workshop, dragged to the real spot. */
const nearby = (p: GeoPoint): GeoPoint => ({ lat: p.lat + 0.01, lng: p.lng + 0.01 });

/**
 * Needs a tow: the mechanic says why and where the vehicle should go. The job becomes
 * "escalated" and a towing job for the same customer starts looking for a tow truck.
 */
export function EscalateSheet({
  job,
  visible,
  onClose,
}: {
  job: Job;
  visible: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [dropAddress, setDropAddress] = useState('');
  const [drop, setDrop] = useState<GeoPoint>(() => nearby(job.pickup.location));
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await mechanicQuoteApi.escalate(job.id, {
        reason: reason.trim(),
        dropLocation: drop,
        dropAddress: dropAddress.trim(),
      });
      toast.show('Tow requested. The customer is finding a tow truck.', 'success');
      onClose();
      await invalidateMechanicJob(qc);
    } catch (e) {
      toast.show(
        e instanceof ApiError ? e.message : 'Could not request a tow. Try again.',
        'warning',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Needs a tow" testID="escalate-sheet">
      <Text color="secondary">
        This job ends here and the customer gets a towing job for the same vehicle. Drag the pin to
        the workshop.
      </Text>
      <Input
        testID="escalate-reason"
        label="Why does it need a tow?"
        placeholder="Engine seized, needs a workshop"
        value={reason}
        onChangeText={setReason}
        maxLength={300}
      />
      <JobMap pickup={drop} onPickupChange={setDrop} height={160} />
      <Input
        testID="escalate-drop"
        label="Workshop or drop-off"
        placeholder="City Motors, Majura Gate"
        value={dropAddress}
        onChangeText={setDropAddress}
        maxLength={200}
      />
      <Button
        testID="escalate-submit"
        label="Request a tow"
        variant="danger"
        loading={busy}
        disabled={reason.trim().length < 5 || dropAddress.trim().length < 3}
        onPress={() => void submit()}
      />
    </BottomSheet>
  );
}
