import { fonts, typography, type TypographyVariant } from '@garage/ui-tokens';
import type { TextStyle } from 'react-native';

/**
 * RN text style for a typography token. Space Grotesk and Inter ship as one static file per weight,
 * so the weight comes from fontFamily; setting fontWeight too makes Android fall back.
 */
export function textStyle(variant: TypographyVariant): TextStyle {
  const t = typography[variant];
  return {
    fontFamily: fonts[t.font],
    fontSize: t.fontSize,
    lineHeight: t.lineHeight,
    ...('letterSpacing' in t ? { letterSpacing: t.letterSpacing } : null),
    ...('textTransform' in t ? { textTransform: t.textTransform } : null),
  };
}
