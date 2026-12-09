/**
 * Garage design tokens — the single source for docs/DESIGN_SYSTEM.md.
 * This package is the only place raw hex values and font names may appear
 * (enforced by the `garage/no-raw-hex` lint rule everywhere else).
 */

import type { JobStatus } from '@garage/shared-types';

// ── 1. Colour ────────────────────────────────────────────────────────────────

export const colors = {
  blue: {
    950: '#071524',
    900: '#0D2B48',
    800: '#14406D',
    700: '#1B5691',
    600: '#216BB5',
    500: '#3789DA',
    400: '#69A6E3',
    300: '#9BC4ED',
    200: '#CDE1F6',
    100: '#E6F0FA',
  },
  gray: { 50: '#F6F8FB', 200: '#E3E8EF', 500: '#6B7A8C' },
  white: '#FFFFFF',
  success: '#1F9D55',
  successBg: '#E3F6EC',
  warning: '#D98E04',
  warningBg: '#FDF3DC',
  danger: '#D64545',
  dangerBg: '#FBE6E6',
} as const;

export type ColorScheme = 'light' | 'dark';

/** Semantic colours from the design doc table, plus the few extras components need. */
export interface SemanticColors {
  bgScreen: string;
  bgCard: string;
  bgTint: string;
  textPrimary: string;
  textSecondary: string;
  textOnPrimary: string;
  primary: string;
  primaryPressed: string;
  primaryDisabled: string;
  border: string;
  focus: string;
  focusFill: string;
  selected: string;
  skeleton: string;
  skeletonHighlight: string;
  overlay: string;
  shadow: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  /** Text on success/warning/danger tinted backgrounds. */
  onStatusBg: string;
}

const status = {
  success: colors.success,
  successBg: colors.successBg,
  warning: colors.warning,
  warningBg: colors.warningBg,
  danger: colors.danger,
  dangerBg: colors.dangerBg,
  onStatusBg: colors.blue[900],
} as const;

export const semanticColors: Record<ColorScheme, SemanticColors> = {
  light: {
    bgScreen: colors.gray[50],
    bgCard: colors.white,
    bgTint: colors.blue[100],
    textPrimary: colors.blue[900],
    textSecondary: colors.gray[500],
    textOnPrimary: colors.white,
    primary: colors.blue[600],
    primaryPressed: colors.blue[700],
    primaryDisabled: colors.blue[300],
    border: colors.gray[200],
    focus: colors.blue[500],
    focusFill: colors.blue[100],
    selected: colors.blue[200],
    skeleton: colors.gray[200],
    skeletonHighlight: colors.blue[100],
    overlay: 'rgba(7, 21, 36, 0.48)',
    shadow: colors.blue[950],
    ...status,
  },
  dark: {
    bgScreen: colors.blue[950],
    bgCard: colors.blue[900],
    bgTint: colors.blue[800],
    textPrimary: colors.blue[100],
    textSecondary: colors.blue[300],
    textOnPrimary: colors.white,
    primary: colors.blue[500],
    primaryPressed: colors.blue[600],
    primaryDisabled: colors.blue[400],
    border: colors.blue[800],
    focus: colors.blue[400],
    focusFill: colors.blue[800],
    selected: colors.blue[800],
    skeleton: colors.blue[800],
    skeletonHighlight: colors.blue[700],
    overlay: 'rgba(0, 0, 0, 0.6)',
    shadow: colors.blue[950],
    ...status,
  },
};

/** Status pill colours keyed by JobStatus value (design doc §4 "Status pill"). */
export type PillTone =
  'searching' | 'enRoute' | 'quotePending' | 'inProgress' | 'completed' | 'cancelled' | 'neutral';

export const pillColors: Record<PillTone, { bg: string; fg: string }> = {
  searching: { bg: colors.blue[100], fg: colors.blue[700] },
  enRoute: { bg: colors.blue[200], fg: colors.blue[800] },
  quotePending: { bg: colors.warningBg, fg: colors.warning },
  inProgress: { bg: colors.blue[600], fg: colors.white },
  completed: { bg: colors.successBg, fg: colors.success },
  cancelled: { bg: colors.dangerBg, fg: colors.danger },
  neutral: { bg: colors.gray[200], fg: colors.gray[500] },
};

/** Maps each job_status value to a pill tone and a short label. */
export const jobStatusPill: Record<JobStatus, { tone: PillTone; label: string }> = {
  searching: { tone: 'searching', label: 'Searching' },
  no_mechanic: { tone: 'cancelled', label: 'No mechanic' },
  accepted: { tone: 'enRoute', label: 'En route' },
  arrived: { tone: 'enRoute', label: 'Arrived' },
  in_diagnosis: { tone: 'inProgress', label: 'Diagnosing' },
  quote_pending: { tone: 'quotePending', label: 'Quote pending' },
  in_progress: { tone: 'inProgress', label: 'In progress' },
  completed: { tone: 'completed', label: 'Completed' },
  paid: { tone: 'completed', label: 'Paid' },
  cancelled: { tone: 'cancelled', label: 'Cancelled' },
  escalated: { tone: 'quotePending', label: 'Escalated' },
};

// ── 2. Typography (Karla) ────────────────────────────────────────────────────

/** Font file / PostScript names. Mobile uses these as fontFamily. */
export const fonts = {
  regular: 'Karla-Regular',
  medium: 'Karla-Medium',
  semibold: 'Karla-SemiBold',
  bold: 'Karla-Bold',
} as const;

export type FontWeightToken = keyof typeof fonts;

export interface TypographyToken {
  fontSize: number;
  lineHeight: number;
  /** Which Karla file to use. Static fonts: pick the file, don't set fontWeight. */
  font: FontWeightToken;
  /** CSS weight for the web, matching `font`. */
  fontWeight: 400 | 500 | 600 | 700;
  letterSpacing?: number;
  textTransform?: 'uppercase';
}

export const typography = {
  display: { fontSize: 32, lineHeight: 40, font: 'bold', fontWeight: 700 },
  h1: { fontSize: 24, lineHeight: 32, font: 'bold', fontWeight: 700 },
  h2: { fontSize: 20, lineHeight: 28, font: 'semibold', fontWeight: 600 },
  h3: { fontSize: 17, lineHeight: 24, font: 'semibold', fontWeight: 600 },
  body: { fontSize: 15, lineHeight: 22, font: 'regular', fontWeight: 400 },
  bodyStrong: { fontSize: 15, lineHeight: 22, font: 'semibold', fontWeight: 600 },
  caption: { fontSize: 13, lineHeight: 18, font: 'regular', fontWeight: 400 },
  label: { fontSize: 13, lineHeight: 16, font: 'semibold', fontWeight: 600, letterSpacing: 0.2 },
  button: { fontSize: 16, lineHeight: 20, font: 'semibold', fontWeight: 600 },
  overline: {
    fontSize: 11,
    lineHeight: 14,
    font: 'bold',
    fontWeight: 700,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
} as const satisfies Record<string, TypographyToken>;

export type TypographyVariant = keyof typeof typography;

// ── 3. Spacing, radius, elevation, sizes ─────────────────────────────────────

export const space = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48] as const;

export const layout = {
  screenPadding: 16,
  cardPadding: 16,
  cardGap: 12,
  minTouchTarget: 48,
} as const;

export const radius = { sm: 8, md: 12, lg: 20, full: 999 } as const;

export const iconSize = { inline: 20, default: 24, tile: 32 } as const;

/** Shadows use blue-950 at the given opacity; Android uses `elevation`. */
export const elevation = {
  card: { shadowOpacity: 0.08, offsetY: 2, blur: 8, androidElevation: 2 },
  sheet: { shadowOpacity: 0.16, offsetY: -4, blur: 16, androidElevation: 8 },
} as const;

export const componentSize = {
  buttonHeight: 52,
  inputHeight: 52,
  otpBox: { width: 52, height: 56 },
  sosButton: 56,
  avatar: 56,
} as const;

// ── 5. Motion ────────────────────────────────────────────────────────────────

export const duration = { press: 150, sheet: 250, map: 400 } as const;
