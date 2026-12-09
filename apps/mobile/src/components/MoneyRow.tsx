import { formatPaise, type Paise } from '@garage/shared-types';
import { StyleSheet, View } from 'react-native';
import { Text } from './ui';

/** Label left, amount right in tabular digits. */
export function MoneyRow({
  label,
  amount,
  strong,
  negative,
}: {
  label: string;
  amount: Paise;
  strong?: boolean;
  negative?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Text variant={strong ? 'bodyStrong' : 'body'} style={styles.label}>
        {label}
      </Text>
      <Text
        variant={strong ? 'bodyStrong' : 'body'}
        color={negative ? 'success' : 'primary'}
        tabular
      >
        {negative ? `−${formatPaise(amount)}` : formatPaise(amount)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  label: { flex: 1 },
});
