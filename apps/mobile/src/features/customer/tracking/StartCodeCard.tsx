import { radius, space } from '@garage/ui-tokens';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from '../../../components/ui';
import { useTheme } from '../../../theme';

/** 4-digit code the customer reads out when the mechanic arrives; it starts the job. */
export function StartCodeCard({ code }: { code: string }) {
  const { colors } = useTheme();
  return (
    <Card variant="tint" testID="start-code" style={styles.card}>
      <Text variant="overline" color="secondary">
        Start code
      </Text>
      <View style={styles.digits}>
        {code.split('').map((d, i) => (
          <View
            key={i}
            style={[styles.digit, { backgroundColor: colors.bgCard, borderColor: colors.border }]}
          >
            <Text variant="display" tabular>
              {d}
            </Text>
          </View>
        ))}
      </View>
      <Text color="secondary">
        Share this only when the mechanic is with you. It confirms they arrived and lets the work
        start.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[3] },
  digits: { flexDirection: 'row', gap: space[2] },
  digit: {
    width: 56,
    height: 64,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
