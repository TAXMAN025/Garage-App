/**
 * Garage design tokens — the single source for docs/DESIGN_SYSTEM.md.
 * This package is the only place raw hex values and font names may appear
 * (enforced by the `garage/no-raw-hex` lint rule everywhere else).
 * Look: light and airy (soft blue glow, white 24-radius cards, pill buttons),
 * azure primary, navy ink text, sunny accent, Plus Jakarta Sans.
 */

import type { JobStatus } from '@garage/shared-types';

// ── 1. Colour ────────────────────────────────────────────────────────────────

/** Raw palette: azure brand blue, navy ink, sunny accent, pastel service tones. */
export const colors = {
  blue: {
    950: '#06142B',
    900: '#0B2148',
    800: '#0F3270',
    700: '#1546A0',
    600: '#1E63E9',
    500: '#3B82F6',
    400: '#6EA4F9',
    300: '#A6C8FC',
    200: '#D4E5FE',
    100: '#EAF2FF',
    50: '#F5F9FF',
  },
  ink: {
    900: '#0F172A',
    700: '#334155',
    500: '#5A6A80',
    300: '#CBD5E1',
    200: '#E4E9F0',
    100: '#EEF2F7',
    50: '#F4F6FA',
  },
  /** Neutral alias used by the admin Tailwind config. */
  gray: { 50: '#F4F6FA', 200: '#E4E9F0', 500: '#5A6A80' },
  navy: { 950: '#0A1222', 900: '#131D33', 800: '#1A2742', 700: '#24345A' },
  sun: { 500: '#FFC531', 200: '#FFE7A3', 100: '#FFF4D1', 700: '#8A5A00' },
  white: '#FFFFFF',
  success: '#15803D',
  successBg: '#E3F7EE',
  warning: '#B45309',
  warningBg: '#FEF3DC',
  danger: '#D6363C',
  dangerBg: '#FDECEC',
  // Pastel tones for service tiles and stat cards (fg passes AA on its bg).
  mint: { bg: '#E3F7EE', fg: '#15803D' },
  peach: { bg: '#FFEDE3', fg: '#C2410C' },
  lilac: { bg: '#F0EBFF', fg: '#6D28D9' },
} as const;

export type ColorScheme = 'light' | 'dark';

/** Semantic colours from the design doc table, plus the few extras components need. */
export interface SemanticColors {
  bgScreen: string;
  /** Top of the soft backdrop gradient that fades into bgScreen. */
  bgGlow: string;
  bgCard: string;
  bgTint: string;
  textPrimary: string;
  textSecondary: string;
  textOnPrimary: string;
  primary: string;
  primaryPressed: string;
  primaryDisabled: string;
  /** Sunny highlight: promos, ratings, earnings. Text on it uses onAccent. */
  accent: string;
  accentBg: string;
  onAccent: string;
  border: string;
  focus: string;
  focusFill: string;
  selected: string;
  skeleton: string;
  skeletonHighlight: string;
  overlay: string;
  shadow: string;
  /** Floating tab bar surface. */
  tabBar: string;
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
  onStatusBg: colors.ink[900],
} as const;

export const semanticColors: Record<ColorScheme, SemanticColors> = {
  light: {
    bgScreen: colors.ink[50],
    bgGlow: colors.blue[100],
    bgCard: colors.white,
    bgTint: colors.blue[100],
    textPrimary: colors.ink[900],
    textSecondary: colors.ink[500],
    textOnPrimary: colors.white,
    primary: colors.blue[600],
    primaryPressed: colors.blue[700],
    primaryDisabled: colors.blue[300],
    accent: colors.sun[500],
    accentBg: colors.sun[100],
    onAccent: colors.ink[900],
    border: colors.ink[200],
    focus: colors.blue[500],
    focusFill: colors.blue[50],
    selected: colors.blue[100],
    skeleton: colors.ink[200],
    skeletonHighlight: colors.ink[100],
    overlay: 'rgba(15, 23, 42, 0.45)',
    shadow: colors.blue[950],
    tabBar: colors.white,
    ...status,
  },
  dark: {
    bgScreen: colors.navy[950],
    bgGlow: colors.navy[800],
    bgCard: colors.navy[900],
    bgTint: colors.navy[800],
    textPrimary: colors.ink[100],
    textSecondary: colors.ink[300],
    textOnPrimary: colors.white,
    primary: colors.blue[600],
    primaryPressed: colors.blue[700],
    primaryDisabled: colors.navy[700],
    accent: colors.sun[500],
    accentBg: colors.navy[800],
    onAccent: colors.ink[900],
    border: colors.navy[800],
    focus: colors.blue[400],
    focusFill: colors.navy[800],
    selected: colors.navy[700],
    skeleton: colors.navy[800],
    skeletonHighlight: colors.navy[700],
    overlay: 'rgba(0, 0, 0, 0.6)',
    shadow: colors.blue[950],
    tabBar: colors.navy[900],
    ...status,
    onStatusBg: colors.ink[900],
  },
};

/** Pastel tone per service (tile background + icon colour). */
export type Tone = 'blue' | 'sun' | 'mint' | 'peach' | 'lilac';

export const tones: Record<Tone, { bg: string; fg: string }> = {
  blue: { bg: colors.blue[100], fg: colors.blue[600] },
  sun: { bg: colors.sun[100], fg: colors.sun[700] },
  mint: colors.mint,
  peach: colors.peach,
  lilac: colors.lilac,
};

export const serviceTones: Record<string, Tone> = {
  tyre_puncture: 'blue',
  battery_jumpstart: 'sun',
  towing: 'peach',
  fuel_delivery: 'mint',
  general_breakdown: 'lilac',
};

/** Status pill colours keyed by JobStatus value (design doc §4 "Status pill"). */
export type PillTone =
  'searching' | 'enRoute' | 'quotePending' | 'inProgress' | 'completed' | 'cancelled' | 'neutral';

export const pillColors: Record<PillTone, { bg: string; fg: string }> = {
  searching: { bg: colors.blue[100], fg: colors.blue[700] },
  enRoute: { bg: colors.lilac.bg, fg: colors.lilac.fg },
  quotePending: { bg: colors.sun[100], fg: colors.sun[700] },
  inProgress: { bg: colors.blue[600], fg: colors.white },
  completed: { bg: colors.successBg, fg: colors.success },
  cancelled: { bg: colors.dangerBg, fg: colors.danger },
  neutral: { bg: colors.ink[100], fg: colors.ink[500] },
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

// ── 2. Typography (Plus Jakarta Sans) ───────────────────────────────────────

/** Font file / PostScript names. Mobile uses these as fontFamily. */
export const fonts = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semibold: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
} as const;

export type FontWeightToken = keyof typeof fonts;

export interface TypographyToken {
  fontSize: number;
  lineHeight: number;
  /** Which font file to use. Static fonts: pick the file, don't set fontWeight. */
  font: FontWeightToken;
  /** CSS weight for the web, matching `font`. */
  fontWeight: 400 | 500 | 600 | 700;
  letterSpacing?: number;
  textTransform?: 'uppercase';
}

export const typography = {
  display: { fontSize: 32, lineHeight: 40, font: 'bold', fontWeight: 700, letterSpacing: -0.8 },
  h1: { fontSize: 26, lineHeight: 34, font: 'bold', fontWeight: 700, letterSpacing: -0.5 },
  h2: { fontSize: 19, lineHeight: 26, font: 'bold', fontWeight: 700, letterSpacing: -0.2 },
  h3: { fontSize: 16, lineHeight: 22, font: 'semibold', fontWeight: 600 },
  body: { fontSize: 15, lineHeight: 22, font: 'regular', fontWeight: 400 },
  bodyStrong: { fontSize: 15, lineHeight: 22, font: 'semibold', fontWeight: 600 },
  caption: { fontSize: 13, lineHeight: 18, font: 'medium', fontWeight: 500 },
  label: { fontSize: 13, lineHeight: 16, font: 'semibold', fontWeight: 600 },
  button: { fontSize: 16, lineHeight: 20, font: 'semibold', fontWeight: 600 },
  overline: {
    fontSize: 11,
    lineHeight: 14,
    font: 'bold',
    fontWeight: 700,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
} as const satisfies Record<string, TypographyToken>;

export type TypographyVariant = keyof typeof typography;

// ── 3. Spacing, radius, elevation, sizes ─────────────────────────────────────

export const space = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48] as const;

export const layout = {
  screenPadding: 20,
  cardPadding: 18,
  cardGap: 14,
  minTouchTarget: 48,
} as const;

/** Soft, generous corners: cards 24, inputs 16, buttons and chips are pills. */
export const radius = { sm: 10, md: 16, lg: 24, xl: 32, full: 999 } as const;

export const iconSize = { inline: 20, default: 24, tile: 30 } as const;

/** Soft, wide shadows tinted with blue-950; Android uses `elevation`. */
export const elevation = {
  card: { shadowOpacity: 0.07, offsetY: 6, blur: 20, androidElevation: 3 },
  float: { shadowOpacity: 0.12, offsetY: 10, blur: 28, androidElevation: 8 },
  sheet: { shadowOpacity: 0.16, offsetY: -4, blur: 24, androidElevation: 12 },
} as const;

export const componentSize = {
  buttonHeight: 56,
  inputHeight: 54,
  otpBox: { width: 50, height: 58 },
  sosButton: 56,
  avatar: 56,
  iconButton: 46,
  tabBarHeight: 66,
} as const;

// ── 5. Motion ────────────────────────────────────────────────────────────────

export const duration = { press: 150, sheet: 250, map: 400 } as const;
