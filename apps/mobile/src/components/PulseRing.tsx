import { colors as palette, radius } from '@garage/ui-tokens';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

const SIZE = 220;

/** Searching animation: black rings pulsing out over the lime search screen. Static with reduced motion. */
export function PulseRing({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    t.value = withRepeat(
      withTiming(1, {
        duration: 1800,
        easing: Easing.out(Easing.quad),
        reduceMotion: ReduceMotion.System,
      }),
      -1,
      false,
    );
  }, [reduced, t]);

  const ring = useAnimatedStyle(() => ({
    transform: [{ scale: 0.4 + t.value * 0.6 }],
    opacity: 1 - t.value,
  }));

  return (
    <View testID="pulse-ring" style={styles.wrap}>
      <Animated.View style={[styles.ring, { backgroundColor: palette.ink[950] }, ring]} />
      <View style={[styles.ring, styles.halo, { backgroundColor: palette.lime[300] }]} />
      <View style={[styles.core, { backgroundColor: palette.ink[950] }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  ring: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: radius.full },
  halo: { width: SIZE * 0.55, height: SIZE * 0.55, opacity: 0.6 },
  core: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
