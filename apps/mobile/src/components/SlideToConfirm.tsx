import { radius, space } from '@garage/ui-tokens';
import { ChevronsRight, Check } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  type LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Vibration,
  View,
} from 'react-native';
import { useTheme } from '../theme';
import { Text } from './ui';

const HEIGHT = 72;
const THUMB = 60;
const PAD = (HEIGHT - THUMB) / 2;
/** Fraction of the track the thumb must pass to count as a confirm. */
const THRESHOLD = 0.85;

/**
 * A pill you slide to confirm, for the two moments that matter: asking for help and approving a
 * quote. Sliding is deliberate, so it can't fire from a stray tap. Screen readers get a normal
 * button (double-tap activates). A short vibration confirms.
 */
export function SlideToConfirm({
  label,
  doneLabel,
  onConfirm,
  loading,
  disabled,
  tone = 'dark',
  testID,
}: {
  label: string;
  /** Shown after the slide, while `loading` or until the screen moves on. */
  doneLabel?: string;
  onConfirm: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** dark = black track, lime thumb; light = paper track, lime thumb. */
  tone?: 'dark' | 'light';
  testID?: string;
}) {
  const { colors } = useTheme();
  const [x] = useState(() => new Animated.Value(0));
  const [travel, setTravel] = useState(0);
  const [done, setDone] = useState(false);
  const travelRef = useRef(0);
  const confirmRef = useRef(onConfirm);
  const blocked = useRef(false);
  useEffect(() => {
    confirmRef.current = onConfirm;
    blocked.current = !!disabled || !!loading || done;
  });

  // Back to the start once the action finishes without leaving the screen (e.g. an error).
  useEffect(() => {
    if (!loading && done) {
      const t = setTimeout(() => {
        setDone(false);
        Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
      }, 1200);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [loading, done, x]);

  const fire = () => {
    setDone(true);
    Vibration.vibrate(40);
    confirmRef.current();
  };

  // The refs are read only inside the gesture callbacks, never while rendering.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => !blocked.current,
      onMoveShouldSetPanResponder: (_, g) => !blocked.current && Math.abs(g.dx) > 4,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => x.setValue(Math.max(0, Math.min(travelRef.current, g.dx))),
      onPanResponderRelease: (_, g) => {
        const max = travelRef.current;
        if (max > 0 && g.dx >= max * THRESHOLD) {
          Animated.timing(x, { toValue: max, duration: 120, useNativeDriver: true }).start();
          fire();
        } else {
          Animated.spring(x, { toValue: 0, useNativeDriver: true }).start();
        }
      },
    }),
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const t = Math.max(0, e.nativeEvent.layout.width - THUMB - PAD * 2);
    travelRef.current = t;
    setTravel(t);
  };

  const hintOpacity = travel
    ? x.interpolate({ inputRange: [0, travel * 0.6], outputRange: [1, 0], extrapolate: 'clamp' })
    : 1;
  const track = tone === 'dark' ? colors.bgInverse : colors.bgCard;

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'activate' && !disabled && !loading && !done) fire();
      }}
      onLayout={onLayout}
      style={[styles.track, { backgroundColor: track }, disabled && styles.disabled]}
    >
      <Animated.View style={[styles.hint, { opacity: hintOpacity }]} pointerEvents="none">
        <Text variant="button" color={tone === 'dark' ? 'inverse' : 'primary'}>
          {label}
        </Text>
      </Animated.View>
      {done && doneLabel ? (
        <View style={styles.done} pointerEvents="none">
          <Text variant="button" color={tone === 'dark' ? 'accent' : 'primary'}>
            {doneLabel}
          </Text>
        </View>
      ) : null}
      <Animated.View
        {...pan.panHandlers}
        testID={testID ? `${testID}-thumb` : undefined}
        style={[styles.thumb, { backgroundColor: colors.accent, transform: [{ translateX: x }] }]}
      >
        {loading ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : done ? (
          <Check size={26} color={colors.onAccent} strokeWidth={2.6} />
        ) : (
          <ChevronsRight size={28} color={colors.onAccent} strokeWidth={2.4} />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: HEIGHT,
    borderRadius: radius.full,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  disabled: { opacity: 0.5 },
  hint: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: THUMB,
  },
  done: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingLeft: space[6] },
  thumb: {
    position: 'absolute',
    left: PAD,
    width: THUMB,
    height: THUMB,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
