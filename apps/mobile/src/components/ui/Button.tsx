import { componentSize, iconSize, radius, space } from '@garage/ui-tokens';
import type { LucideIcon } from 'lucide-react-native';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../../theme';
import { Text, type TextColor } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: LucideIcon;
  /** Stretch to the container width (default true). */
  block?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon: Icon,
  block = true,
  style,
  testID,
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || loading;

  const palette = (pressed: boolean): { container: ViewStyle; text: TextColor; fg: string } => {
    switch (variant) {
      case 'primary':
        return {
          container: {
            backgroundColor: inactive
              ? colors.primaryDisabled
              : pressed
                ? colors.primaryPressed
                : colors.primary,
          },
          text: 'onPrimary',
          fg: colors.textOnPrimary,
        };
      case 'danger':
        return {
          container: {
            backgroundColor: colors.danger,
            opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
          },
          text: 'onPrimary',
          fg: colors.textOnPrimary,
        };
      case 'secondary':
        return {
          container: {
            backgroundColor: pressed ? colors.bgTint : colors.bgCard,
            borderWidth: 1.5,
            borderColor: inactive ? colors.primaryDisabled : colors.primary,
          },
          text: 'brand',
          fg: colors.primary,
        };
      case 'ghost':
        return {
          container: { backgroundColor: pressed ? colors.bgTint : 'transparent' },
          text: 'brand',
          fg: colors.primary,
        };
    }
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        !block && styles.inline,
        palette(pressed).container,
        variant !== 'primary' && variant !== 'danger' && inactive && styles.dimmed,
        style,
      ]}
    >
      {({ pressed }) => {
        const p = palette(pressed);
        return (
          <View style={styles.row}>
            {loading ? (
              <ActivityIndicator color={p.fg} />
            ) : Icon ? (
              <Icon size={iconSize.inline} color={p.fg} />
            ) : null}
            <Text variant="button" color={p.text}>
              {label}
            </Text>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: componentSize.buttonHeight,
    borderRadius: radius.md,
    paddingHorizontal: space[5],
    alignItems: 'center',
    justifyContent: 'center',
  },
  inline: { alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dimmed: { opacity: 0.5 },
});
