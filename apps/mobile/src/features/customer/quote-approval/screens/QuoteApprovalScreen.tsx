import { formatPaise } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MoneyRow } from '../../../../components/MoneyRow';
import {
  Button,
  Card,
  Chip,
  Divider,
  QueryState,
  Screen,
  Text,
  useToast,
} from '../../../../components/ui';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { useQuote, useRespondToQuote } from '../api';

const REJECT_REASONS = ['Too expensive', "I'll get it fixed elsewhere", 'Need to think about it'];

export function QuoteApprovalScreen() {
  const { data: job } = useFollowJobStatus();
  const jobId = job?.id ?? 'job-live';
  const quote = useQuote(jobId);
  const respond = useRespondToQuote(jobId);
  const toast = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<string | null>(null);

  return (
    <Screen
      testID="screen-QuoteApproval"
      footer={
        rejecting ? (
          <>
            <Button
              testID="quote-reject-confirm"
              label="Reject quote"
              variant="danger"
              disabled={!reason}
              loading={respond.isPending}
              onPress={() =>
                respond.mutate(
                  { decision: 'reject', reason: reason ?? undefined },
                  {
                    onSuccess: () =>
                      toast.show(
                        'Quote rejected. The mechanic will update it or you pay the visit fee only.',
                      ),
                  },
                )
              }
            />
            <Button label="Back" variant="ghost" onPress={() => setRejecting(false)} />
          </>
        ) : (
          <>
            <Button
              testID="quote-approve"
              label="Approve and start work"
              loading={respond.isPending}
              onPress={() =>
                respond.mutate(
                  { decision: 'approve' },
                  {
                    onSuccess: () => toast.show('Approved. Work is starting.', 'success'),
                    onError: (e) => toast.show(e.message, 'warning'),
                  },
                )
              }
            />
            <Button
              testID="quote-reject"
              label="Reject"
              variant="secondary"
              onPress={() => setRejecting(true)}
            />
          </>
        )
      }
    >
      <QueryState query={quote} skeletonRows={3} testID="quote">
        {(q) =>
          !q ? (
            <Text color="secondary">The mechanic hasn't sent a quote yet.</Text>
          ) : (
            <>
              <Text variant="overline" color="secondary">
                Revised quote · v{q.version}
              </Text>
              {q.diagnosisNotes ? (
                <Card variant="tint">
                  <Text variant="bodyStrong">Mechanic's diagnosis</Text>
                  <Text>{q.diagnosisNotes}</Text>
                </Card>
              ) : null}
              <Card style={styles.items}>
                {q.items.map((i) => (
                  <MoneyRow
                    key={i.id}
                    label={i.quantity > 1 ? `${i.description} × ${i.quantity}` : i.description}
                    amount={i.amount}
                  />
                ))}
                {q.discountTotal ? (
                  <MoneyRow label="Discount" amount={q.discountTotal} negative />
                ) : null}
                {q.taxTotal ? <MoneyRow label="GST" amount={q.taxTotal} /> : null}
                <Divider />
                <View style={styles.total}>
                  <Text variant="bodyStrong">Total</Text>
                  <Text variant="display" tabular testID="quote-total">
                    {formatPaise(q.total)}
                  </Text>
                </View>
              </Card>
              <Text variant="caption" color="secondary">
                Your estimate was{' '}
                {job ? `${formatPaise(job.estimateMin)} – ${formatPaise(job.estimateMax)}` : '—'}.
                Nothing starts until you approve.
              </Text>
              {rejecting ? (
                <View style={styles.reasons}>
                  {REJECT_REASONS.map((r) => (
                    <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
                  ))}
                </View>
              ) : null}
            </>
          )
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  items: { gap: space[3] },
  total: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
});
