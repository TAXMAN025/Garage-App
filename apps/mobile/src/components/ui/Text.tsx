import type { SemanticColors, TypographyVariant } from '@garage/ui-tokens';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { textStyle, useTheme } from '../../theme';

export type TextColor =
  | 'primary'
  | 'secondary'
  | 'onPrimary'
  | 'onAccent'
  | 'inverse'
  | 'inverseSecondary'
  | 'accent'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger';

const colorKey: Record<TextColor, keyof SemanticColors> = {
  primary: 'textPrimary',
  secondary: 'textSecondary',
  onPrimary: 'textOnPrimary',
  onAccent: 'onAccent',
  inverse: 'textInverse',
  inverseSecondary: 'textInverseSecondary',
  /** Lime: only on bgInverse, never on white. */
  accent: 'accent',
  brand: 'primary',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
};

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  color?: TextColor;
  /** Tabular digits, for money and counters. */
  tabular?: boolean;
  align?: TextStyle['textAlign'];
}

export function Text({
  variant = 'body',
  color = 'primary',
  tabular,
  align,
  style,
  ...rest
}: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[
        textStyle(variant),
        { color: colors[colorKey[color]] },
        tabular && { fontVariant: ['tabular-nums'] },
        align && { textAlign: align },
        style,
      ]}
    />
  );
}
