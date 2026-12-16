import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View, type TextStyle } from 'react-native';
import { useReducedMotion } from '../theme';
import { Text } from './ui';
import type { TextColor } from './ui';
import type { TypographyVariant } from '@garage/ui-tokens';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

function Digit({
  d,
  height,
  variant,
  color,
  style,
}: {
  d: number;
  height: number;
  variant: TypographyVariant;
  color: TextColor;
  style?: TextStyle;
}) {
  const reduced = useReducedMotion();
  const [y] = useState(() => new Animated.Value(-d * height));
  useEffect(() => {
    if (reduced) {
      y.setValue(-d * height);
      return;
    }
    Animated.spring(y, {
      toValue: -d * height,
      useNativeDriver: true,
      friction: 9,
      tension: 60,
    }).start();
  }, [d, height, reduced, y]);
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={{ transform: [{ translateY: y }] }}>
        {DIGITS.map((n) => (
          <Text
            key={n}
            variant={variant}
            color={color}
            style={[style, { height, lineHeight: height }]}
          >
            {n}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/**
 * Odometer-style number: each digit rolls to its new value. Non-digits (₹, commas, spaces)
 * are drawn as plain text. Screen readers hear the whole value once.
 */
export function RollingNumber({
  value,
  height,
  variant = 'display',
  color = 'primary',
  style,
  testID,
}: {
  value: string;
  /** Row height in px; match the font's line height. */
  height: number;
  variant?: TypographyVariant;
  color?: TextColor;
  style?: TextStyle;
  testID?: string;
}) {
  return (
    <View testID={testID} accessible accessibilityLabel={value} style={styles.row}>
      {value.split('').map((ch, i) =>
        /\d/.test(ch) ? (
          // Key by position from the right, so units stay units when the length changes.
          <Digit
            key={`d${value.length - i}`}
            d={Number(ch)}
            height={height}
            variant={variant}
            color={color}
            style={style}
          />
        ) : (
          <Text
            key={`c${value.length - i}`}
            variant={variant}
            color={color}
            style={[style, { height, lineHeight: height }]}
          >
            {ch}
          </Text>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });
