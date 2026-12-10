import {
  colors,
  componentSize,
  elevation,
  radius,
  semanticColors,
  space,
  tones,
  typography,
  type TypographyVariant,
} from '@garage/ui-tokens';
import type { Config } from 'tailwindcss';

const px = (n: number) => `${n}px`;

/** typography tokens → `text-h1`, `text-body`, ... with line height, weight and tracking. */
const fontSize = Object.fromEntries(
  (Object.keys(typography) as TypographyVariant[]).map((key) => {
    const t = typography[key];
    return [
      key,
      [
        px(t.fontSize),
        {
          lineHeight: px(t.lineHeight),
          fontWeight: String(t.fontWeight),
          ...('letterSpacing' in t ? { letterSpacing: px(t.letterSpacing) } : {}),
        },
      ],
    ];
  }),
);

/**
 * Semantic colours flip with the OS colour scheme via CSS variables set in
 * app/globals.css from these same tokens (see `semanticCssVars`).
 */
const semantic = Object.fromEntries(
  Object.keys(semanticColors.light).map((key) => [key, `var(--g-${key})`]),
);

/** elevation tokens → `shadow-card`, `shadow-float` (tinted with the token shadow colour). */
const shadowOf = (e: (typeof elevation)[keyof typeof elevation]) =>
  `0 ${px(e.offsetY)} ${px(e.blur)} ${colors.blue[950]}${Math.round(e.shadowOpacity * 255)
    .toString(16)
    .padStart(2, '0')}`;

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        blue: colors.blue,
        gray: colors.gray,
        white: colors.white,
        success: { DEFAULT: colors.success, bg: colors.successBg },
        warning: { DEFAULT: colors.warning, bg: colors.warningBg },
        danger: { DEFAULT: colors.danger, bg: colors.dangerBg },
        tone: Object.fromEntries(
          Object.entries(tones).map(([k, v]) => [k, { DEFAULT: v.bg, fg: v.fg }]),
        ),
        ...semantic,
      },
      fontFamily: { sans: ['var(--font-jakarta)'] },
      fontSize,
      spacing: Object.fromEntries(space.map((v, i) => [`g${i}`, px(v)])),
      borderRadius: {
        sm: px(radius.sm),
        md: px(radius.md),
        lg: px(radius.lg),
        xl: px(radius.xl),
        full: px(radius.full),
      },
      boxShadow: { card: shadowOf(elevation.card), float: shadowOf(elevation.float) },
      height: { control: px(componentSize.inputHeight) },
    },
  },
};

export default config;
