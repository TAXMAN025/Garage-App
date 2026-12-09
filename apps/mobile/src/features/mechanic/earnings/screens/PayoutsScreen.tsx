import { formatPaise, type PayoutStatus } from '@garage/shared-types';
import { space } from '@garage/ui-tokens';
import { Landmark } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { MoneyRow } from '../../../../components/MoneyRow';
import { Card, QueryState, Screen, StatusPill, Text } from '../../../../components/ui';
import { useMechanicProfile } from '../../profile/api';
import { formatDate } from '../../../customer/history/format';
import { usePayouts } from '../api';

const tone: Record<PayoutStatus, 'completed' | 'searching' | 'quotePending' | 'cancelled'> = {
  paid: 'completed',
  processing: 'searching',
  pending: 'quotePending',
  failed: 'cancelled',
};

export function PayoutsScreen() {
  const payouts = usePayouts();
  const profile = useMechanicProfile();
  const bank = profile.data?.bank;
  return (
    <Screen testID="screen-Payouts">
      {bank ? (
        <Card variant="tint" style={styles.bank}>
          <Text variant="bodyStrong">{bank.upiId ?? `•••• ${bank.accountLast4}`}</Text>
          <Text variant="caption" color="secondary">
            Weekly payouts every Friday · {bank.ifsc}
          </Text>
        </Card>
      ) : null}
      <QueryState
        query={payouts}
        testID="payouts"
        empty={{
          icon: Landmark,
          title: 'No payouts yet',
          body: 'Your first payout arrives the Friday after your first online job.',
        }}
      >
        {(list) =>
          list.map((p) => (
            <Card key={p.id} style={styles.card} testID={`payout-${p.id}`}>
              <View style={styles.row}>
                <Text variant="bodyStrong">
                  {formatDate(p.periodStart)} – {formatDate(p.periodEnd)}
                </Text>
                <StatusPill tone={tone[p.status]} label={p.status} />
              </View>
              <MoneyRow label="Gross" amount={p.gross} />
              <MoneyRow
                label="Cash commission adjusted"
                amount={p.cashCommissionAdjusted}
                negative
              />
              <MoneyRow label="Net paid" amount={p.net} strong />
              {p.paidAt ? (
                <Text variant="caption" color="secondary">
                  Paid {formatDate(p.paidAt)}
                </Text>
              ) : null}
            </Card>
          ))
        }
      </QueryState>
      <Text variant="caption" color="secondary">
        Totals:{' '}
        {payouts.data
          ? formatPaise(payouts.data.reduce((s, p) => s + (p.status === 'paid' ? p.net : 0), 0))
          : '—'}{' '}
        paid so far.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bank: { gap: space[1] },
  card: { gap: space[2] },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
