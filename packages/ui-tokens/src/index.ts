/**
 * Garage design tokens — the single source for docs/DESIGN_SYSTEM.md.
 * This package is the only place raw hex values and font names may appear
 * (enforced by the `garage/no-raw-hex` lint rule everywhere else).
 * Look (direction C, "bold modern"): white ground, near-black ink and hero cards,
 * electric lime accent with black text on it, Space Grotesk headings, Inter body.
 */

import type { JobStatus } from '@garage/shared-types';

// ── 1. Colour ────────────────────────────────────────────────────────────────

/** Raw palette: ink (black to paper greys), lime accent, Indian number-plate blue. */
export const colors = {
  ink: {
    950: '#0A0A0A',
    900: '#141414',
    800: '#1C1C1C',
    700: '#262626',
    600: '#3A3A37',
    500: '#55554F',
    400: '#8A8A85',
    300: '#BDBDB7',
    200: '#E4E4E0',
    100: '#EDEDEA',
    50: '#F1F1EF',
  },
  lime: { 500: '#D4F84A', 300: '#E6FB94', 100: '#F4FDD2', 700: '#7AA300' },
  /** The blue IND strip on Indian number plates. */
  plate: '#1F4FBF',
  /** Neutral alias used by the admin Tailwind config. */
  gray: { 50: '#F1F1EF', 200: '#E4E4E0', 500: '#55554F' },
  white: '#FFFFFF',
  success: '#15803D',
  successBg: '#E3F7EE',
  warning: '#B45309',
  warningBg: '#FEF3DC',
  danger: '#D6363C',
  dangerBg: '#FDECEC',
} as const;

export type ColorScheme = 'light' | 'dark';

/** Semantic colours from the design doc table, plus the few extras components need. */
export interface SemanticColors {
  bgScreen: string;
  /** Top of the backdrop gradient that fades into bgScreen (flat in direction C). */
  bgGlow: string;
  /** Grey surface cards sit on (white screen, paper-grey cards). */
  bgCard: string;
  /** Lime-tinted info surface. */
  bgTint: string;
  /** Black hero surface: hero card, mechanic card, sheets that need weight. */
  bgInverse: string;
  /** Raised control on an inverse surface. */
  bgInverseRaised: string;
  /** Fields and white surfaces inside a card. */
  bgField: string;
  textPrimary: string;
  textSecondary: string;
  /** Text on bgInverse. */
  textInverse: string;
  textInverseSecondary: string;
  /** Text on primary (lime on black). */
  textOnPrimary: string;
  primary: string;
  primaryPressed: string;
  primaryDisabled: string;
  /** Electric lime: main calls to action, highlights, progress. Text on it uses onAccent. */
  accent: string;
  accentBg: string;
  onAccent: string;
  /** Rating stars and other small marks that must read on bgScreen. */
  mark: string;
  /** Number-plate IND strip. */
  plate: string;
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
  tabActive: string;
  tabInactive: string;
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
  onStatusBg: colors.ink[950],
} as const;

export const semanticColors: Record<ColorScheme, SemanticColors> = {
  light: {
    bgScreen: colors.white,
    bgGlow: colors.white,
    bgCard: colors.ink[50],
    bgTint: colors.lime[100],
    bgInverse: colors.ink[950],
    bgInverseRaised: colors.ink[700],
    bgField: colors.white,
    textPrimary: colors.ink[950],
    textSecondary: colors.ink[500],
    textInverse: colors.white,
    textInverseSecondary: colors.ink[300],
    textOnPrimary: colors.lime[500],
    primary: colors.ink[950],
    primaryPressed: colors.ink[700],
    primaryDisabled: colors.ink[300],
    accent: colors.lime[500],
    accentBg: colors.lime[100],
    onAccent: colors.ink[950],
    mark: colors.ink[950],
    plate: colors.plate,
    border: colors.ink[200],
    focus: colors.ink[950],
    focusFill: colors.lime[100],
    selected: colors.lime[100],
    skeleton: colors.ink[100],
    skeletonHighlight: colors.ink[50],
    overlay: 'rgba(10, 10, 10, 0.55)',
    shadow: colors.ink[950],
    tabBar: colors.ink[950],
    tabActive: colors.lime[500],
    tabInactive: colors.ink[300],
    ...status,
  },
  dark: {
    bgScreen: colors.ink[950],
    bgGlow: colors.ink[950],
    bgCard: colors.ink[800],
    bgTint: colors.ink[700],
    bgInverse: colors.ink[800],
    bgInverseRaised: colors.ink[700],
    bgField: colors.ink[900],
    textPrimary: colors.ink[50],
    textSecondary: colors.ink[300],
    textInverse: colors.white,
    textInverseSecondary: colors.ink[300],
    textOnPrimary: colors.ink[950],
    primary: colors.lime[500],
    primaryPressed: colors.lime[300],
    primaryDisabled: colors.ink[600],
    accent: colors.lime[500],
    accentBg: colors.ink[700],
    onAccent: colors.ink[950],
    mark: colors.lime[500],
    plate: colors.plate,
    border: colors.ink[700],
    focus: colors.lime[500],
    focusFill: colors.ink[800],
    selected: colors.ink[700],
    skeleton: colors.ink[800],
    skeletonHighlight: colors.ink[700],
    overlay: 'rgba(0, 0, 0, 0.65)',
    shadow: colors.ink[950],
    tabBar: colors.ink[800],
    tabActive: colors.lime[500],
    tabInactive: colors.ink[400],
    ...status,
  },
};

/** Tile tone per service (tile background + icon colour). Direction C: paper grey, one lime. */
export type Tone = 'paper' | 'lime';

export const tones: Record<Tone, { bg: string; fg: string }> = {
  paper: { bg: colors.ink[50], fg: colors.lime[500] },
  lime: { bg: colors.lime[500], fg: colors.lime[500] },
};

export const serviceTones: Record<string, Tone> = {
  tyre_puncture: 'paper',
  battery_jumpstart: 'lime',
  towing: 'paper',
  fuel_delivery: 'paper',
  general_breakdown: 'paper',
};

/** Status pill colours keyed by JobStatus value (design doc §4 "Status pill"). */
export type PillTone =
  'searching' | 'enRoute' | 'quotePending' | 'inProgress' | 'completed' | 'cancelled' | 'neutral';

export const pillColors: Record<PillTone, { bg: string; fg: string }> = {
  searching: { bg: colors.lime[500], fg: colors.ink[950] },
  enRoute: { bg: colors.ink[950], fg: colors.lime[500] },
  quotePending: { bg: colors.warningBg, fg: colors.warning },
  inProgress: { bg: colors.ink[950], fg: colors.white },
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

// ── 2. Typography (Space Grotesk headings, Inter body) ──────────────────────

/** Font file / PostScript names. Mobile uses these as fontFamily. */
export const fonts = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
  displayMedium: 'SpaceGrotesk-Medium',
  display: 'SpaceGrotesk-Bold',
} as const;

/** CSS font stacks for the web (admin). */
export const fontStacks = {
  body: "Inter, system-ui, sans-serif",
  display: "'Space Grotesk', Inter, system-ui, sans-serif",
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
  hero: { fontSize: 44, lineHeight: 44, font: 'display', fontWeight: 700, letterSpacing: -1.6 },
  display: { fontSize: 34, lineHeight: 38, font: 'display', fontWeight: 700, letterSpacing: -1.1 },
  h1: { fontSize: 28, lineHeight: 32, font: 'display', fontWeight: 700, letterSpacing: -0.8 },
  h2: { fontSize: 21, lineHeight: 26, font: 'display', fontWeight: 700, letterSpacing: -0.4 },
  h3: { fontSize: 16, lineHeight: 22, font: 'semibold', fontWeight: 600 },
  body: { fontSize: 15, lineHeight: 22, font: 'regular', fontWeight: 400 },
  bodyStrong: { fontSize: 15, lineHeight: 22, font: 'semibold', fontWeight: 600 },
  caption: { fontSize: 13, lineHeight: 18, font: 'medium', fontWeight: 500 },
  label: { fontSize: 13, lineHeight: 16, font: 'semibold', fontWeight: 600 },
  button: { fontSize: 16, lineHeight: 20, font: 'display', fontWeight: 700 },
  overline: {
    fontSize: 12,
    lineHeight: 16,
    font: 'semibold',
    fontWeight: 600,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  plate: { fontSize: 15, lineHeight: 18, font: 'display', fontWeight: 700, letterSpacing: 1.2 },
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

/** Chunky corners: cards 24, hero cards 32, inputs 16, buttons and chips are pills. */
export const radius = { sm: 10, md: 16, lg: 24, xl: 32, full: 999 } as const;

export const iconSize = { inline: 20, default: 24, tile: 30 } as const;

/** Shadows are rare in direction C (flat surfaces); kept for floating UI. Android uses `elevation`. */
export const elevation = {
  card: { shadowOpacity: 0, offsetY: 0, blur: 0, androidElevation: 0 },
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
