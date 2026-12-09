import { formatPaise } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import {
  Banknote,
  Building2,
  CreditCard,
  type LucideIcon,
  Smartphone,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card, ListRow, Screen, Skeleton, Text, useToast } from '../../../../components/ui';
import { useFollowJobStatus } from '../../jobs/useFollowJobStatus';
import { type PayChannel, usePay } from '../api';

const channels: { id: PayChannel; title: string; subtitle: string; icon: LucideIcon }[] = [
  { id: 'upi', title: 'UPI', subtitle: 'GPay, PhonePe, Paytm', icon: Smartphone },
  { id: 'card', title: 'Card', subtitle: 'Debit or credit', icon: CreditCard },
  { id: 'netbanking', title: 'Net banking', subtitle: 'All major banks', icon: Building2 },
  { id: 'wallet', title: 'Garage wallet', subtitle: 'Balance ₹0', icon: Wallet },
  { id: 'cash', title: 'Cash', subtitle: 'Pay the mechanic directly', icon: Banknote },
];

export function PaymentMethodScreen() {
  const { data: job } = useFollowJobStatus();
  const pay = usePay(job?.id ?? '');
  const toast = useToast();
  const [channel, setChannel] = useState<PayChannel>(
    job?.paymentMethod === 'cash' ? 'cash' : 'upi',
  );

  const submit = () =>
    pay.mutate(channel, {
      onError: (e) => toast.show(e.message, 'danger'),
    });

  return (
    <Screen
      testID="screen-PaymentMethod"
      footer={
        <Button
          testID="pay-now"
          label={
            channel === 'cash'
              ? 'I paid in cash'
              : `Pay ${job?.finalAmount ? formatPaise(job.finalAmount) : ''}`
          }
          loading={pay.isPending}
          disabled={!job}
          onPress={submit}
        />
      }
    >
      <Text variant="h1">Work done</Text>
      <Card style={styles.amount}>
        <Text color="secondary">Amount to pay</Text>
        {job?.finalAmount ? (
          <Text variant="display" tabular testID="pay-amount">
            {formatPaise(job.finalAmount)}
          </Text>
        ) : (
          <Skeleton width={140} height={40} />
        )}
        <Text variant="caption" color="secondary">
          {job?.service.name} · {job?.code}
        </Text>
      </Card>
      {channels.map((c) => (
        <Card
          key={c.id}
          variant={channel === c.id ? 'selected' : 'default'}
          onPress={() => setChannel(c.id)}
          testID={`pay-${c.id}`}
          style={styles.option}
        >
          <ListRow icon={c.icon} title={c.title} subtitle={c.subtitle} />
        </Card>
      ))}
      <Text variant="caption" color="secondary">
        Online payments are confirmed by our payment partner before the job closes.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  amount: { gap: space[1], alignItems: 'flex-start' },
  option: { padding: 0 },
});
