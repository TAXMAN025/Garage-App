import type { ColorScheme } from '@garage/ui-tokens';
import { semanticColors } from '@garage/ui-tokens';
import { DarkTheme, DefaultTheme, type Theme } from '@react-navigation/native';
import { fonts } from '@garage/ui-tokens';

export function navigationTheme(scheme: ColorScheme): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const c = semanticColors[scheme];
  return {
    ...base,
    dark: scheme === 'dark',
    colors: {
      ...base.colors,
      primary: c.primary,
      background: c.bgScreen,
      // Stack headers sit on the top of the screen glow.
      card: c.bgGlow,
      text: c.textPrimary,
      border: c.border,
      notification: c.danger,
    },
    fonts: {
      regular: { fontFamily: fonts.regular, fontWeight: 'normal' },
      medium: { fontFamily: fonts.medium, fontWeight: 'normal' },
      bold: { fontFamily: fonts.semibold, fontWeight: 'normal' },
      heavy: { fontFamily: fonts.bold, fontWeight: 'normal' },
    },
  };
}
