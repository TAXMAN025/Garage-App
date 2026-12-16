import { layout, radius } from '@garage/ui-tokens';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { shadow, useTheme } from '../../theme';

export interface CardProps {
  children: ReactNode;
  /** `tint` = lime info surface; `selected` = chosen option; `inverse` = black hero card. */
  variant?: 'default' | 'tint' | 'selected' | 'inverse';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Card({ children, variant = 'default', onPress, style, testID }: CardProps) {
  const { colors } = useTheme();
  const surface: ViewStyle =
    variant === 'tint'
      ? { backgroundColor: colors.bgTint }
      : variant === 'inverse'
        ? { backgroundColor: colors.bgInverse, borderRadius: radius.xl }
        : variant === 'selected'
          ? {
              backgroundColor: colors.bgCard,
              borderColor: colors.primary,
              borderWidth: 2,
              ...shadow('card', colors.shadow),
            }
          : { backgroundColor: colors.bgCard, ...shadow('card', colors.shadow) };

  if (!onPress) {
    return (
      <View testID={testID} style={[styles.base, surface, style]}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.base, surface, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg, padding: layout.cardPadding },
  pressed: { opacity: 0.9, transform: [{ scale: 0.985 }] },
});
