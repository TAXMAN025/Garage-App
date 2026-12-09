import { radius as radii } from '@garage/ui-tokens';
import { useEffect, useState } from 'react';
import { Animated, type DimensionValue, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion, useTheme } from '../../theme';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  testID?: string;
}

/** Loading placeholder: gray-200 pulsing to blue-100 (static when reduced motion is on). */
export function Skeleton({
  width = '100%',
  height = 16,
  radius = radii.sm,
  testID,
}: SkeletonProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 700,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reducedMotion]);

  return (
    <View
      testID={testID}
      accessibilityLabel="Loading"
      style={{
        width,
        height,
        borderRadius: radius,
        backgroundColor: colors.skeleton,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.skeletonHighlight, opacity: pulse },
        ]}
      />
    </View>
  );
}
