import { radius, space } from '@garage/ui-tokens';
import { StyleSheet, View } from 'react-native';
import { NumberPlate } from '../../../components/NumberPlate';
import { Text } from '../../../components/ui';
import { useTheme } from '../../../theme';

/** 4-digit code the customer reads out when the mechanic arrives; it starts the job. */
export function StartCodeCard({ code }: { code: string }) {
  const { colors } = useTheme();
  return (
    <View testID="start-code" style={[styles.card, { backgroundColor: colors.accent }]}>
      <View style={styles.head}>
        <Text variant="h2" color="onAccent">
          Start code
        </Text>
        <Text variant="caption" color="onAccent">
          Show it on arrival
        </Text>
      </View>
      <NumberPlate text={code} size="lg" style={styles.plate} testID="start-code-plate" />
      <Text variant="caption" color="onAccent">
        Share this only when the mechanic is with you. It confirms they arrived and lets the work
        start.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space[5], gap: space[3] },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  plate: { alignSelf: 'center' },
});
