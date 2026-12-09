import { radius, space } from '@garage/ui-tokens';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './ui';

/** "Step 3 of 6" with a progress bar, for the booking flow. */
export function StepHeader({ step, total, title }: { step: number; total: number; title: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityLabel={`Step ${step} of ${total}: ${title}`}>
      <Text variant="overline" color="secondary">
        Step {step} of {total}
      </Text>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View
          style={[
            styles.fill,
            { width: `${(step / total) * 100}%`, backgroundColor: colors.primary },
          ]}
        />
      </View>
      <Text variant="h1">{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  track: { height: 4, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: 4, borderRadius: radius.full },
});
