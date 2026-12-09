import { semanticColors, type ColorScheme } from '@garage/ui-tokens';

/** CSS custom properties (`--g-bgScreen`, ...) for one colour scheme, from ui-tokens. */
export function semanticCssVars(scheme: ColorScheme): string {
  return Object.entries(semanticColors[scheme])
    .map(([key, value]) => `--g-${key}:${value};`)
    .join('');
}

/** Light by default, dark when the OS prefers it. Injected once in the root layout. */
export const themeCss = `:root{${semanticCssVars('light')}color-scheme:light}@media (prefers-color-scheme: dark){:root{${semanticCssVars('dark')}color-scheme:dark}}`;
