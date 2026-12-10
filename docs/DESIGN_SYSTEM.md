# Garage Design System

**Look:** light and airy, friendly and premium. A soft blue glow at the top of each screen, white cards with generous 24 px corners and soft shadows, pill buttons and chips, pastel tiles per service, and a floating rounded tab bar.
**Font:** Plus Jakarta Sans. **Palette:** azure blue for actions, navy ink for text, sunny yellow for highlights, plus pastel tones.

This applies to the Garage mobile app (customer and mechanic, React Native CLI) and the Admin panel (Next.js). All values live in `packages/ui-tokens/src/index.ts`; app code never uses raw hex or font names.

## 1. Colour

### Brand and neutrals

| Token | Hex | Main use |
| --- | --- | --- |
| `blue-600` | `#1E63E9` | **Primary**: buttons, active tab, links, selected chips (white text 5.2:1) |
| `blue-700` | `#1546A0` | Primary pressed |
| `blue-500` | `#3B82F6` | Focus ring, route line, pulse |
| `blue-300` | `#A6C8FC` | Disabled primary |
| `blue-100` | `#EAF2FF` | Top glow, tints, selected rows |
| `blue-50` | `#F5F9FF` | Input focus fill |
| `ink-900` | `#0F172A` | Primary text |
| `ink-500` | `#5A6A80` | Secondary text, placeholders |
| `ink-200` | `#E4E9F0` | Borders, dividers |
| `ink-50` | `#F4F6FA` | Screen background |
| `sun-500` | `#FFC531` | Accent: badges, stars, toggle track (navy text on it, 11:1) |
| `sun-100` | `#FFF4D1` | Accent background, avatar fill, warm glow |
| `navy-950/900/800` | `#0A1222` / `#131D33` / `#1A2742` | Dark mode background / cards / tints |

### Status

| Token | Hex | Use |
| --- | --- | --- |
| `success` | `#15803D` / bg `#E3F7EE` | Paid, completed, online dot |
| `warning` | `#B45309` / bg `#FEF3DC` | Surcharges, cash owed |
| `danger` | `#D6363C` / bg `#FDECEC` | SOS, cancel, errors |

### Pastel tones (service tiles, stat cards)

| Tone | Background / icon | Used for |
| --- | --- | --- |
| blue | `#EAF2FF` / `#1E63E9` | Tyre puncture, Jobs stat |
| sun | `#FFF4D1` / `#8A5A00` | Battery jumpstart, Earned stat |
| peach | `#FFEDE3` / `#C2410C` | Towing, Cash owed stat |
| mint | `#E3F7EE` / `#15803D` | Fuel delivery |
| lilac | `#F0EBFF` / `#6D28D9` | General breakdown, "En route" pill |

### Semantic tokens

| Token | Light | Dark |
| --- | --- | --- |
| `bgScreen` | ink-50 | navy-950 |
| `bgGlow` (top of screen, headers) | blue-100 | navy-800 |
| `bgCard` | white | navy-900 |
| `bgTint` | blue-100 | navy-800 |
| `textPrimary` / `textSecondary` | ink-900 / ink-500 | ink-100 / ink-300 |
| `primary` / `primaryPressed` | blue-600 / blue-700 | blue-600 / blue-700 |
| `accent` / `accentBg` / `onAccent` | sun-500 / sun-100 / ink-900 | sun-500 / navy-800 / ink-900 |
| `border` | ink-200 | navy-800 |
| `tabBar` | white | navy-900 |

The app opens in **light** mode (the design is light-first); Settings → Appearance can switch to dark or follow the system.

Contrast rules: white text only on blue-600 or darker, danger, or navy. Text on sunny yellow is always ink-900. Secondary text (ink-500) passes AA on white and ink-50. SOS is always `danger`.

## 2. Typography (Plus Jakarta Sans)

Static TTFs (400, 500, 600, 700) live in `apps/mobile/src/assets/fonts/`, linked with `pnpm exec react-native-asset` (OFL licence alongside). Each weight is its own file, so pick the file via `fonts.*` and never set `fontWeight` on Android. Admin: `next/font/google` → `Plus_Jakarta_Sans`.

| Token | Size / line height | Weight | Tracking | Use |
| --- | --- | --- | --- | --- |
| `display` | 32 / 40 | 700 | -0.8 | Home headline (second line in primary blue), prices |
| `h1` | 26 / 34 | 700 | -0.5 | Screen titles, hero titles |
| `h2` | 19 / 26 | 700 | -0.2 | Section titles, sheet titles |
| `h3` | 16 / 22 | 600 | | Card titles, tile names |
| `body` | 15 / 22 | 400 | | Default text |
| `bodyStrong` | 15 / 22 | 600 | | Row titles, emphasis |
| `caption` | 13 / 18 | 500 | | Secondary lines, hints |
| `label` | 13 / 16 | 600 | | Chips, badges, field labels, step count |
| `button` | 16 / 20 | 600 | | Buttons |
| `overline` | 11 / 14 | 700 | +0.6, caps | Status pills, small section tags |

Money always uses tabular digits.

## 3. Spacing, radius, elevation

- Spacing (4 pt): `0, 4, 8, 12, 16, 20, 24, 32, 40, 48`. Screen padding **20**, card padding **18**, gap between blocks **14**.
- Radius: `sm 10`, `md 16` (inputs), `lg 24` (cards, tiles, list rows, hero), `xl 32` (tab bar, sheets), `full` (buttons, chips, pills, avatars, icon buttons).
- Elevation (shadow tinted blue-950): `card` 7% y6 blur20 (Android 3), `float` 12% y10 blur28 (Android 8; tab bar, hero and primary banners use it tinted with primary), `sheet` 16% y-4 blur24 (Android 12).
- Touch targets ≥ 48. Icons: 20 inline, 24 default, 30 in service tiles (`lucide-react-native` / `lucide-react`).

## 4. Components

| Component | Spec |
| --- | --- |
| Screen | `bgScreen` with the `Backdrop` glow (blue-100 fading down, warm sun haze top-right); sticky footer sits on the background, no divider |
| Button / primary | height 56, pill, primary bg with a soft primary shadow, white `button` text |
| Button / secondary | white pill, hairline border, ink text (e.g. "Get help now" on the hero) |
| Button / ghost, danger | ghost: no bg, primary text. danger: red pill |
| Icon button | 46–48 round white button with card shadow, ink icon (bell, back, call) |
| Card | white, radius 24, card shadow. `tint` = blue-100, no shadow. `selected` = 2 px primary ring |
| List row | white floating row, radius 24, 42 tinted icon circle, chevron |
| Chip | pill, white with hairline border; selected = filled primary, white text |
| Input | height 54, radius 16, white, hairline border; focus = blue-500 border + blue-50 fill |
| Service tile | pastel tone background, radius 24, icon in a white bubble (58), `h3` name, caption "from ₹299"; the odd last tile spans the full width as a row |
| Home header | white pill with avatar + first name + "Welcome back" (mechanic: online dot), round bell on the right |
| Home hero | primary-blue card, radius 24: sunny "Verified mechanics" badge, "Pay after the work" badge, `h1` title, white "Get help now" pill |
| Live job banner | primary-blue card with status pill, white text and a white round chevron |
| Status pill | pill, `overline`; searching blue, en route lilac, quote pending sun, in progress primary/white, completed success, cancelled danger |
| Mechanic online card | white when offline; primary blue with a sunny switch when online |
| Stat cards (mechanic) | pastel tone cards (sun earned, blue jobs, peach cash owed), no shadow |
| Tab bar | floating white bar, radius 32, height 66, 16 side margins above the safe area, `float` shadow; active tint primary |
| Step header | "Step 3 of 6" label in primary, 6 px rounded progress bar, `h1` title |
| Mechanic card | avatar, `h3` name, sunny star rating, ETA chip, round call / chat buttons |
| Map | route line blue-500, customer pin blue-600, mechanic marker navy |
| SOS | 56 round danger FAB, always on home and tracking |

## 5. Motion and states

- Durations: 150 ms press, 250 ms sheets/fades, 400 ms map camera. Pressed cards and tiles scale to ~0.98.
- Searching screen: pulsing ring blue-500 → blue-200. Respect reduced motion.
- Every list has loading (skeleton ink-200 / ink-100), empty and error states.

## 6. Code tokens

`packages/ui-tokens/src/index.ts` exports `colors`, `semanticColors`, `tones`, `serviceTones`, `pillColors`, `jobStatusPill`, `fonts`, `typography`, `space`, `layout`, `radius`, `iconSize`, `elevation`, `componentSize`, `duration`. The mobile app reads semantic colours through `useTheme()`; the admin panel maps them to CSS variables (`lib/themeVars.ts`) and Tailwind (`colors.blue`, `colors.gray`, `fontFamily.sans: ['var(--font-jakarta)']`).
