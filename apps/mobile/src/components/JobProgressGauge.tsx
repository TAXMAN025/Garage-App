import { JobStatus } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './ui';

const STEPS = ['Found', 'On way', 'Arrived', 'Fixing', 'Done'] as const;

/** How many steps are complete, and which one is happening now. */
function stage(status: JobStatus): { done: number; current: number | null } {
  switch (status) {
    case JobStatus.Accepted:
      return { done: 1, current: 1 };
    case JobStatus.Arrived:
      return { done: 3, current: null };
    case JobStatus.InDiagnosis:
    case JobStatus.QuotePending:
    case JobStatus.InProgress:
    case JobStatus.Escalated:
      return { done: 3, current: 3 };
    case JobStatus.Completed:
    case JobStatus.Paid:
      return { done: 5, current: null };
    default:
      return { done: 0, current: 0 };
  }
}

/** Fuel-gauge style job progress, E to F: black = done, lime = happening now. */
export function JobProgressGauge({ status, testID }: { status: JobStatus; testID?: string }) {
  const { colors } = useTheme();
  const { done, current } = stage(status);
  const now = current != null ? STEPS[current] : STEPS[Math.max(0, done - 1)];
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`Job progress: ${now}, step ${Math.min(5, (current ?? done - 1) + 1)} of 5`}
      style={styles.wrap}
    >
      <View style={styles.head}>
        <Text variant="h3">E</Text>
        <Text variant="label">Job progress</Text>
        <Text variant="h3">F</Text>
      </View>
      <View style={styles.row}>
        {STEPS.map((s, i) => {
          const isNow = i === current;
          const isDone = i < done && !isNow;
          return (
            <View
              key={s}
              style={[
                styles.seg,
                {
                  backgroundColor: isNow
                    ? colors.accent
                    : isDone
                      ? colors.textPrimary
                      : colors.bgCard,
                  borderColor: isNow ? colors.textPrimary : 'transparent',
                },
              ]}
            />
          );
        })}
      </View>
      <View style={styles.row}>
        {STEPS.map((s, i) => (
          <Text
            key={s}
            variant="caption"
            color={i === current ? 'primary' : 'secondary'}
            style={styles.label}
          >
            {s}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[2] },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: space[1] + 2 },
  seg: { flex: 1, height: 16, borderRadius: radius.sm / 2, borderWidth: 2 },
  label: { flex: 1, fontSize: 11 },
});
