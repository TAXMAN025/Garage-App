import { space } from '@garage/ui-tokens';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReducedMotion, useTheme } from '../theme';
import { RollingNumber } from './RollingNumber';
import { Text } from './ui';

const W = 300;
const H = 236;
const CX = 150;
const CY = 150;
const R = 120;
/** 240° sweep, from bottom-left over the top to bottom-right. */
const SWEEP = 240;
const ARC_LEN = (Math.PI * R * SWEEP) / 180;
const arc = (r: number) => {
  const a = (deg: number) => (deg * Math.PI) / 180;
  const sx = CX + r * Math.cos(a(150));
  const sy = CY + r * Math.sin(a(150));
  const ex = CX + r * Math.cos(a(30));
  const ey = CY + r * Math.sin(a(30));
  return `M${sx.toFixed(1)} ${sy.toFixed(1)}A${r} ${r} 0 1 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
};
const NEEDLE = 104;

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Farthest distance seen per job while en route: where the needle starts. */
const startDistance = new Map<string, number>();

/** 0..1 of the way from where the mechanic accepted to the pickup, from the distances seen. */
export function arrivalProgress(jobId: string | undefined, distanceM: number | null | undefined) {
  if (!jobId || distanceM == null) return 0;
  const start = Math.max(startDistance.get(jobId) ?? 0, distanceM, 1);
  startDistance.set(jobId, start);
  return 1 - distanceM / start;
}

/**
 * Speedometer for the arrival time. The needle and the black arc sweep from FAR to HERE as
 * the mechanic gets closer (`progress` 0..1); the minutes roll like an odometer.
 */
export function EtaGauge({
  minutes,
  progress,
  caption,
  testID,
}: {
  minutes: number | null;
  progress: number;
  caption: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const p = Math.max(0, Math.min(1, progress));
  const [anim] = useState(() => new Animated.Value(p));

  useEffect(() => {
    if (reduced) anim.setValue(p);
    else Animated.timing(anim, { toValue: p, duration: 900, useNativeDriver: false }).start();
  }, [p, reduced, anim]);

  const rotate = anim.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '120deg'] });
  const dashOffset = anim.interpolate({ inputRange: [0, 1], outputRange: [ARC_LEN, 0] });
  const shown =
    minutes == null ? '--' : String(Math.max(0, Math.min(99, minutes))).padStart(2, '0');

  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={minutes == null ? caption : `${minutes} minutes away. ${caption}`}
      style={styles.wrap}
    >
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Path
          d={arc(R)}
          stroke={colors.bgCard}
          strokeWidth={22}
          strokeLinecap="round"
          fill="none"
        />
        <AnimatedPath
          d={arc(R)}
          stroke={colors.textPrimary}
          strokeWidth={22}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${ARC_LEN} ${ARC_LEN}`}
          strokeDashoffset={dashOffset}
        />
        <Path
          d={arc(96)}
          stroke={colors.border}
          strokeWidth={10}
          fill="none"
          strokeDasharray="2 38.2"
        />
      </Svg>
      {/* Needle: a box centred on the hub, rotated; the needle is its top half. */}
      <Animated.View
        pointerEvents="none"
        style={[styles.needleBox, { transform: [{ rotate: rotate }] }]}
      >
        <View style={[styles.needle, { backgroundColor: colors.textPrimary }]} />
        <View
          style={[styles.tip, { backgroundColor: colors.accent, borderColor: colors.textPrimary }]}
        />
      </Animated.View>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Circle cx={CX} cy={CY} r={13} fill={colors.textPrimary} />
        <Circle cx={CX} cy={CY} r={5} fill={colors.accent} />
      </Svg>
      <View style={styles.center} pointerEvents="none">
        <RollingNumber
          value={shown}
          height={64}
          variant="hero"
          style={styles.big}
          testID="eta-minutes"
        />
      </View>
      <Text variant="overline" color="secondary" style={[styles.edge, styles.far]}>
        Far
      </Text>
      <Text variant="overline" color="secondary" style={[styles.edge, styles.here]}>
        Here
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: W, height: H, alignSelf: 'center' },
  needleBox: {
    position: 'absolute',
    left: CX - 7,
    top: CY - NEEDLE,
    width: 14,
    height: NEEDLE * 2,
    alignItems: 'center',
  },
  needle: { position: 'absolute', top: 6, width: 5, height: NEEDLE - 6, borderRadius: 3 },
  tip: { position: 'absolute', top: 0, width: 13, height: 13, borderRadius: 7, borderWidth: 3 },
  center: { position: 'absolute', top: CY + 18, left: 0, right: 0, alignItems: 'center' },
  big: { fontSize: 60, letterSpacing: -2 },
  edge: { position: 'absolute', bottom: 0 },
  far: { left: 14 + space[1] },
  here: { right: 10 + space[1] },
});
