import { formatPaise, type LedgerEntryType } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { MechanicStackParamList } from '../../../../app/navigation/types';
import { Button, Card, Chip, ListRow, QueryState, Screen, Text } from '../../../../components/ui';
import { useTheme } from '../../../../theme';
import { timeAgo } from '../../../customer/history/format';
import { useEarnings, useLedger } from '../api';

export const ledgerLabel: Record<LedgerEntryType, string> = {
  job_earning: 'Job earning',
  commission: 'Garage commission',
  cash_commission_due: 'Commission due (cash job)',
  payout: 'Payout to bank',
  refund: 'Refund',
  adjustment: 'Adjustment',
  coupon_cost: 'Coupon (paid by Garage)',
};

function DayBars({ days }: { days: { date: string; net: number }[] }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...days.map((d) => d.net));
  const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'narrow' });
  return (
    <View style={styles.bars} accessibilityLabel="Earnings by day">
      {days.map((d) => (
        <View key={d.date} style={styles.barCol}>
          <View
            style={[
              styles.bar,
              {
                height: Math.max(4, (d.net / max) * 96),
                backgroundColor: d.net ? colors.accent : colors.bgInverseRaised,
              },
            ]}
          />
          <Text variant="caption" color="inverseSecondary">
            {weekday.format(new Date(d.date))}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function EarningsScreen() {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<MechanicStackParamList>>();
  const [period, setPeriod] = useState<'day' | 'week'>('week');
  const earnings = useEarnings(period);
  const ledger = useLedger();

  return (
    <Screen testID="screen-MechanicEarnings" safeTop>
      <Text variant="h1">Earnings</Text>
      <View style={styles.chips}>
        <Chip
          testID="earnings-day"
          label="Today"
          selected={period === 'day'}
          onPress={() => setPeriod('day')}
        />
        <Chip
          testID="earnings-week"
          label="This week"
          selected={period === 'week'}
          onPress={() => setPeriod('week')}
        />
      </View>
      <QueryState query={earnings} skeletonRows={2} testID="earnings">
        {(e) => (
          <>
            <View style={[styles.hero, { backgroundColor: colors.bgInverse }]}>
              <Text variant="overline" color="inverseSecondary">
                You earned · {e.jobs} job{e.jobs === 1 ? '' : 's'}
              </Text>
              <Text variant="hero" color="accent" tabular testID="earnings-net">
                {formatPaise(e.net)}
              </Text>
              {e.byDay.length > 1 ? <DayBars days={e.byDay} /> : null}
              <View style={[styles.rule, { backgroundColor: colors.bgInverseRaised }]} />
              <View style={styles.line}>
                <Text color="inverseSecondary">Gross from customers</Text>
                <Text variant="bodyStrong" color="inverse" tabular>
                  {formatPaise(e.gross)}
                </Text>
              </View>
              <View style={styles.line}>
                <Text color="inverseSecondary">Garage commission</Text>
                <Text variant="bodyStrong" color="inverse" tabular>
                  − {formatPaise(e.commission)}
                </Text>
              </View>
            </View>
            <Card variant="tint" style={styles.card}>
              <Text variant="bodyStrong">Cash commission owed</Text>
              <Text variant="h2" tabular color={e.cashOwed ? 'warning' : 'primary'}>
                {formatPaise(e.cashOwed)}
              </Text>
              <Text variant="caption" color="secondary">
                From cash jobs. Deducted from your next payout.
              </Text>
            </Card>
          </>
        )}
      </QueryState>
      <Button
        testID="earnings-payouts"
        label="Payouts"
        icon={Wallet}
        variant="secondary"
        onPress={() => navigation.navigate('Payouts')}
      />
      <Text variant="h2">Recent activity</Text>
      <QueryState query={ledger} testID="ledger" empty={{ title: 'No activity yet' }}>
        {(entries) =>
          entries.map((l) => (
            <ListRow
              key={l.id}
              title={ledgerLabel[l.entryType]}
              subtitle={`${l.jobCode ? `${l.jobCode} · ` : ''}${timeAgo(l.createdAt)}`}
              right={
                <Text variant="bodyStrong" tabular color={l.amount < 0 ? 'secondary' : 'success'}>
                  {l.amount < 0 ? `−${formatPaise(-l.amount)}` : `+${formatPaise(l.amount)}`}
                </Text>
              }
            />
          ))
        }
      </QueryState>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: space[2] },
  card: { gap: space[2] },
  hero: { borderRadius: radius.xl, padding: space[5], gap: space[2] },
  rule: { height: 1, marginVertical: space[1] },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 120,
    paddingTop: space[2],
  },
  barCol: { alignItems: 'center', gap: space[1], flex: 1 },
  bar: { width: 20, borderRadius: radius.sm },
});
