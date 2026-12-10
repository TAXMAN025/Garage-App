import { semanticColors, type ColorScheme } from '@garage/ui-tokens';

/** CSS custom properties (`--g-bgScreen`, ...) for one colour scheme, from ui-tokens. */
export function semanticCssVars(scheme: ColorScheme): string {
  return Object.entries(semanticColors[scheme])
    .map(([key, value]) => `--g-${key}:${value};`)
    .join('');
}

/**
 * Light by default (the design is light-first, like the app). Dark stays available by setting
 * `data-theme="dark"` on <html>. Injected once in the root layout.
 */
export const themeCss = `:root{${semanticCssVars('light')}color-scheme:light}:root[data-theme='dark']{${semanticCssVars('dark')}color-scheme:dark}`;
