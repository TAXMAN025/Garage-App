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
import { shadow, useTheme } from '../../theme';
import { Text, type TextColor } from './Text';

/** primary = black pill, lime label; accent = lime pill, black label (the one big CTA). */
export type ButtonVariant =
  | 'primary'
  | 'accent'
  | 'secondary'
  | 'ghost'
  /** Ghost on a black surface: white label. */
  | 'ghostInverse'
  | 'danger'
  | 'dangerSoft';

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
            ...(inactive ? null : shadow('card', colors.primary)),
          },
          text: inactive ? 'secondary' : 'onPrimary',
          fg: inactive ? colors.textSecondary : colors.textOnPrimary,
        };
      case 'accent':
        return {
          container: {
            backgroundColor: inactive ? colors.border : colors.accent,
            opacity: pressed ? 0.85 : 1,
          },
          text: inactive ? 'secondary' : 'onAccent',
          fg: inactive ? colors.textSecondary : colors.onAccent,
        };
      case 'danger':
        return {
          container: {
            backgroundColor: colors.danger,
            opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
          },
          text: 'inverse',
          fg: colors.textInverse,
        };
      case 'dangerSoft':
        return {
          container: {
            backgroundColor: colors.dangerBg,
            opacity: inactive ? 0.5 : pressed ? 0.8 : 1,
          },
          text: 'danger',
          fg: colors.danger,
        };
      case 'secondary':
        return {
          container: {
            backgroundColor: pressed ? colors.bgCard : colors.bgScreen,
            borderWidth: 2,
            borderColor: colors.textPrimary,
          },
          text: 'primary',
          fg: colors.textPrimary,
        };
      case 'ghostInverse':
        return {
          container: { backgroundColor: pressed ? colors.bgInverseRaised : 'transparent' },
          text: 'inverse',
          fg: colors.textInverse,
        };
      case 'ghost':
        return {
          container: { backgroundColor: pressed ? colors.bgTint : 'transparent' },
          text: 'primary',
          fg: colors.textPrimary,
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
        variant !== 'primary' &&
          variant !== 'accent' &&
          variant !== 'danger' &&
          variant !== 'dangerSoft' &&
          inactive &&
          styles.dimmed,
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
    borderRadius: radius.full,
    paddingHorizontal: space[6],
    alignItems: 'center',
    justifyContent: 'center',
  },
  inline: { alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dimmed: { opacity: 0.5 },
});
