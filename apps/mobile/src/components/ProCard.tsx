import type { MechanicSummary } from '@garage/shared-types';
import { radius, space } from '@garage/ui-tokens';
import { Phone, ShieldCheck } from 'lucide-react-native';
import { type ReactNode, useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useReducedMotion, useTheme } from '../theme';
import { NumberPlate } from './NumberPlate';
import { Text } from './ui';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

/** Lime "KYC verified" badge with a light sweeping across it. */
function VerifiedBadge() {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [sweep] = useState(() => new Animated.Value(0));
  const [w, setW] = useState(0);
  useEffect(() => {
    if (reduced || !w) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(sweep, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(900),
        Animated.timing(sweep, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, w, sweep]);
  const tx = sweep.interpolate({ inputRange: [0, 1], outputRange: [-40, w + 40] });
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      style={[styles.badge, { backgroundColor: colors.accent }]}
    >
      <ShieldCheck size={14} color={colors.onAccent} strokeWidth={2.6} />
      <Text variant="label" color="onAccent">
        KYC verified
      </Text>
      {w ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.shine, { transform: [{ translateX: tx }, { rotate: '18deg' }] }]}
        />
      ) : null}
    </View>
  );
}

/**
 * The mechanic as a "pro card": big monogram, verified badge, real stats, and the plate of the
 * bike they are coming on. Flips in once when it first appears.
 */
export function ProCard({
  mechanic,
  onCall,
  flip = true,
  plateLabel = 'Coming on',
  children,
  testID = 'pro-card',
}: {
  mechanic: MechanicSummary;
  onCall?: () => void;
  flip?: boolean;
  /** Label next to the bike's plate ("Coming on" for customers, "Your bike" on the profile). */
  plateLabel?: string;
  /** Extra rows at the bottom of the card (e.g. skills on the mechanic's own profile). */
  children?: ReactNode;
  testID?: string;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(flip && !reduced ? 0 : 1));
  useEffect(() => {
    if (!flip || reduced) return;
    Animated.spring(turn, { toValue: 1, useNativeDriver: true, friction: 7, tension: 40 }).start();
  }, [flip, reduced, turn]);
  const rotateY = turn.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] });

  const stats = [
    {
      value: mechanic.ratingCount ? mechanic.ratingAvg.toFixed(1) : 'New',
      unit: mechanic.ratingCount ? '★' : '',
      label: 'rating',
    },
    { value: String(mechanic.jobsCompleted), unit: '', label: 'jobs done' },
    { value: String(mechanic.ratingCount), unit: '', label: 'reviews' },
  ];

  return (
    <Animated.View
      testID={testID}
      style={[
        styles.card,
        { backgroundColor: colors.bgInverse },
        { transform: [{ perspective: 900 }, { rotateY }], opacity: turn },
      ]}
    >
      <View style={styles.top}>
        <View style={[styles.mono, { backgroundColor: colors.accent }]}>
          <Text variant="h1" color="onAccent">
            {initials(mechanic.name)}
          </Text>
        </View>
        <View style={styles.who}>
          <Text variant="h2" color="inverse" numberOfLines={2}>
            {mechanic.name}
          </Text>
          <VerifiedBadge />
        </View>
        {onCall ? (
          <Pressable
            testID="call-mechanic"
            accessibilityRole="button"
            accessibilityLabel={`Call ${mechanic.name}`}
            onPress={onCall}
            style={({ pressed }) => [
              styles.call,
              { backgroundColor: colors.bgInverseRaised },
              pressed && styles.pressed,
            ]}
          >
            <Phone size={20} color={colors.accent} />
          </Pressable>
        ) : null}
      </View>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={[styles.stat, { backgroundColor: colors.bgInverseRaised }]}>
            <Text variant="h2" color="inverse" tabular>
              {s.value}
              {s.unit ? (
                <Text variant="h2" color="accent">
                  {s.unit}
                </Text>
              ) : null}
            </Text>
            <Text variant="caption" color="inverseSecondary">
              {s.label}
            </Text>
          </View>
        ))}
      </View>
      {mechanic.vehicleNumber ? (
        <>
          <View style={[styles.rule, { backgroundColor: colors.bgInverseRaised }]} />
          <View style={styles.plateRow}>
            <Text variant="caption" color="inverseSecondary">
              {plateLabel}
            </Text>
            <NumberPlate plate={mechanic.vehicleNumber} testID="mechanic-plate" />
          </View>
        </>
      ) : null}
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: space[5], gap: space[4] },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  mono: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  who: { flex: 1, gap: space[2] },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1] + 2,
    paddingHorizontal: space[3],
    paddingVertical: space[1],
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    width: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
  },
  call: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
  stats: { flexDirection: 'row', gap: space[2] },
  stat: { flex: 1, borderRadius: radius.md + 2, padding: space[3], gap: 2 },
  rule: { height: 1 },
  plateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
