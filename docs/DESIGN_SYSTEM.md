# Garage Design System

Font: **Karla** (Google Fonts). Palette: one blue scale, 50 to 900, plus status colours.
Applies to the Garage mobile app (both customer and mechanic screens, React Native CLI) and the Admin panel (Next.js).

## 1. Colour

### Brand scale (from the provided palette)

| Token | Hex | Main use |
| --- | --- | --- |
| `blue-950` | `#071524` | Dark mode background, darkest text |
| `blue-900` | `#0D2B48` | Primary text (light mode), dark surfaces |
| `blue-800` | `#14406D` | Headings on light tints, pressed primary |
| `blue-700` | `#1B5691` | Primary button pressed, links visited |
| `blue-600` | `#216BB5` | **Primary**: buttons, active tabs, links |
| `blue-500` | `#3789DA` | Primary in dark mode, focus ring, map route line |
| `blue-400` | `#69A6E3` | Secondary icons, disabled primary (dark mode) |
| `blue-300` | `#9BC4ED` | Borders on tinted cards, disabled primary |
| `blue-200` | `#CDE1F6` | Selected chip / card background, input focus fill |
| `blue-100` | `#E6F0FA` | App background tint, info banners |

### Neutrals and status (added; the palette has no greens/reds)

| Token | Hex | Use |
| --- | --- | --- |
| `white` | `#FFFFFF` | Cards, sheets |
| `gray-50` | `#F6F8FB` | Screen background |
| `gray-200` | `#E3E8EF` | Dividers, input borders |
| `gray-500` | `#6B7A8C` | Secondary text, placeholders |
| `success` | `#1F9D55` / bg `#E3F6EC` | Paid, completed, mechanic online |
| `warning` | `#D98E04` / bg `#FDF3DC` | Quote pending, surcharge notice |
| `danger` | `#D64545` / bg `#FBE6E6` | SOS, cancel, errors, offline |

### Semantic tokens

| Token | Light | Dark |
| --- | --- | --- |
| `bg.screen` | gray-50 | blue-950 |
| `bg.card` | white | blue-900 |
| `bg.tint` | blue-100 | blue-800 |
| `text.primary` | blue-900 | blue-100 |
| `text.secondary` | gray-500 | blue-300 |
| `text.onPrimary` | white | white |
| `primary` | blue-600 | blue-500 |
| `primary.pressed` | blue-700 | blue-600 |
| `border` | gray-200 | blue-800 |
| `focus` | blue-500 | blue-400 |

Contrast rules: white text only on blue-600 and darker (blue-600 on white = 5.3:1, passes AA). Never put body text on blue-400 or lighter backgrounds in white. SOS is always `danger`, never blue.

## 2. Typography (Karla)

Install: download Karla (400, 500, 600, 700) TTFs into `apps/mobile/src/assets/fonts/`, add `react-native.config.js` with `assets: ['./src/assets/fonts']`, run `npx react-native-asset`. Admin: `next/font/google` → `Karla`.

| Token | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| `display` | 32 / 40 | 700 | Price on estimate, onboarding hero |
| `h1` | 24 / 32 | 700 | Screen titles |
| `h2` | 20 / 28 | 600 | Section titles, sheet titles |
| `h3` | 17 / 24 | 600 | Card titles, mechanic name |
| `body` | 15 / 22 | 400 | Default text |
| `bodyStrong` | 15 / 22 | 600 | Emphasis, list values |
| `caption` | 13 / 18 | 400 | Meta info, timestamps |
| `label` | 13 / 16 | 600, +0.2 letter spacing | Buttons (small), chips, tags |
| `button` | 16 / 20 | 600 | Buttons |
| `overline` | 11 / 14 | 700, uppercase, +0.8 | Status labels |

Money uses `fontVariant: ['tabular-nums']`. Format: `₹1,250` (Indian grouping, `en-IN`).

## 3. Spacing, radius, elevation

- Spacing scale (4pt): `0, 4, 8, 12, 16, 20, 24, 32, 40, 48`. Screen padding 16; card padding 16; gap between cards 12.
- Radius: `sm 8` (inputs, chips), `md 12` (cards, buttons), `lg 20` (bottom sheets), `full` (avatars, FAB, status pills).
- Elevation: `card` = shadow blue-950 at 8% opacity, y 2, blur 8 (Android elevation 2). `sheet` = 16% opacity, y -4, blur 16 (elevation 8).
- Touch targets ≥ 48×48. Icons 24 (default), 20 (inline), 32 (service tiles). Icon set: `lucide-react-native` / `lucide-react`.

## 4. Components

| Component | Spec |
| --- | --- |
| Button / primary | height 52, radius 12, bg primary, text `button` white; pressed primary.pressed; disabled blue-300 |
| Button / secondary | white bg, 1.5 border primary, text primary |
| Button / ghost | no bg, text primary |
| Button / danger | bg danger (Cancel job, SOS) |
| Input | height 52, radius 8, border gray-200, focus border blue-500 + bg blue-100; error border danger + caption below |
| OTP input | 4 or 6 boxes 52×56, `h2` digits, auto-advance, SMS autofill (Android SMS Retriever) |
| Service tile | 2-column grid, white card, 32 icon in blue-100 circle, `h3` name, caption "from ₹299" |
| Status pill | radius full, `overline`; colours: searching blue-100/blue-700, en route blue-200/blue-800, quote pending warning, in progress blue-600/white, completed success, cancelled danger |
| Mechanic card | avatar 56, `h3` name, rating ★ (warning colour), ETA chip, call + chat icon buttons |
| Quote sheet | bottom sheet radius 20, line items (label left, amount right, tabular nums), divider, total in `display`, Approve (primary) + Reject (secondary) |
| Offer popup (mechanic) | full-screen, circular countdown ring in blue-500, earnings in `display`, Accept (primary, success variant allowed) / Reject (ghost) |
| Online toggle (mechanic) | large switch, success when online, gray-500 offline, header turns success tint |
| SOS button | 56 circular FAB, danger, always visible on tracking screen |
| Map | Google Maps light style; route line blue-500 width 5; customer pin blue-600; mechanic marker blue-900 with heading |
| Toast / banner | radius 12, status bg colour, 15 body text |
| Empty state | 120 illustration in blue tones, `h3` + body, one primary action |

## 5. Motion and states

- Durations: 150 ms (press), 250 ms (sheets, fades), 400 ms (map camera). Easing: standard ease-out. Use `react-native-reanimated`.
- Searching screen: pulsing ring blue-500 → blue-200.
- Every list has loading (skeleton in gray-200/blue-100), empty and error states.
- Respect reduced motion; disable pulse when on.

## 6. Code tokens

`packages/ui-tokens/src/index.ts` exports these and the mobile app and admin panel import from it:

```ts
export const colors = {
  blue: { 950: '#071524', 900: '#0D2B48', 800: '#14406D', 700: '#1B5691', 600: '#216BB5',
          500: '#3789DA', 400: '#69A6E3', 300: '#9BC4ED', 200: '#CDE1F6', 100: '#E6F0FA' },
  gray: { 50: '#F6F8FB', 200: '#E3E8EF', 500: '#6B7A8C' },
  white: '#FFFFFF',
  success: '#1F9D55', successBg: '#E3F6EC',
  warning: '#D98E04', warningBg: '#FDF3DC',
  danger: '#D64545', dangerBg: '#FBE6E6',
} as const;

export const fonts = {
  regular: 'Karla-Regular', medium: 'Karla-Medium', semibold: 'Karla-SemiBold', bold: 'Karla-Bold',
} as const;

export const space = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48] as const;
export const radius = { sm: 8, md: 12, lg: 20, full: 999 } as const;
```

Admin panel: map the same values into `tailwind.config.ts` (`colors.blue`, `fontFamily.sans: ['var(--font-karla)']`).
