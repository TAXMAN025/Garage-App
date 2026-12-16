import type { MechanicSummary } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { MessageCircle, Phone } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './ui';

interface Props {
  mechanic: MechanicSummary;
  etaMinutes?: number | null;
  /** Extra line under the name, e.g. the start code. */
  note?: string;
  onCall?: () => void;
  onChat?: () => void;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

/** Compact black mechanic strip: lime monogram, name, ★ rating · jobs, call (and chat). */
export function MechanicCard({ mechanic, etaMinutes, note, onCall, onChat }: Props) {
  const { colors } = useTheme();
  const meta = [
    mechanic.ratingCount ? `★ ${mechanic.ratingAvg.toFixed(1)}` : 'New',
    `${mechanic.jobsCompleted} jobs`,
    etaMinutes != null ? `${etaMinutes} min away` : null,
    note ?? null,
  ]
    .filter(Boolean)
    .join(' · ');
  const action = (label: string, Icon: typeof Phone, onPress?: () => void, testID?: string) =>
    onPress ? (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [
          styles.btn,
          { backgroundColor: colors.bgInverseRaised },
          pressed && styles.pressed,
        ]}
      >
        <Icon size={20} color={colors.accent} />
      </Pressable>
    ) : null;
  return (
    <View testID="mechanic-card" style={[styles.card, { backgroundColor: colors.bgInverse }]}>
      <View style={[styles.mono, { backgroundColor: colors.accent }]}>
        <Text variant="h3" color="onAccent">
          {initials(mechanic.name)}
        </Text>
      </View>
      <View style={styles.info}>
        <Text variant="bodyStrong" color="inverse" numberOfLines={1}>
          {mechanic.name}
        </Text>
        <Text variant="caption" color="inverseSecondary" numberOfLines={1}>
          {meta}
        </Text>
      </View>
      {action(`Call ${mechanic.name}`, Phone, onCall, 'call-mechanic')}
      {action(`Chat with ${mechanic.name}`, MessageCircle, onChat)}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[3] + 2,
    borderRadius: radius.lg + 2,
  },
  mono: {
    width: 50,
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, gap: 2 },
  btn: {
    width: 46,
    height: 46,
    borderRadius: radius.sm + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
});
