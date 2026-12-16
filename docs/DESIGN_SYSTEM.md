# Garage Design System

Direction **C · Bold modern** (picked December 2026 from the premium reference reel). White ground, near-black ink and hero cards, one electric-lime accent with black text on it, Space Grotesk headlines over Inter body text. It borrows its signature pieces from a car: hazard lights, a speedometer, a fuel gauge, number plates and a workshop job card.

Light is the default; dark mode keeps the same structure on ink-950 with lime as the primary.

## 1. Colour

### Palette

| Token | Hex | Use |
| --- | --- | --- |
| ink-950 | `#0A0A0A` | text, primary buttons, hero / inverse cards, tab bar |
| ink-800 / 700 | `#1C1C1C` / `#262626` | raised controls on black (stat tiles, call buttons) |
| ink-500 | `#55554F` | secondary text (7:1 on white) |
| ink-300 / 200 / 100 / 50 | `#BDBDB7` `#E4E4E0` `#EDEDEA` `#F1F1EF` | text on black, borders, skeleton, paper-grey cards |
| lime-500 | `#D4F84A` | the accent: big CTA, search screen, progress, start code. Black text on it; lime text only on black |
| lime-100 / 300 | `#F4FDD2` / `#E6FB94` | tint surfaces, focus fill |
| plate | `#1F4FBF` | the IND strip on number plates |
| white | `#FFFFFF` | screen, number plates, ticket |

Lime is never used for text or icons on white (it fails contrast); it sits on black or behind black text.

### Status

success `#15803D` on `#E3F7EE`, warning `#B45309` on `#FEF3DC`, danger `#D6363C` on `#FDECEC`.

### Semantic tokens (light)

| Token | Value |
| --- | --- |
| bgScreen / bgCard / bgTint | white / ink-50 / lime-100 |
| bgInverse / bgInverseRaised | ink-950 / ink-700 |
| textPrimary / textSecondary | ink-950 / ink-500 |
| textInverse / textInverseSecondary | white / ink-300 |
| primary / textOnPrimary | ink-950 / lime-500 (black pill, lime label) |
| accent / onAccent | lime-500 / ink-950 |
| mark | ink-950 (rating stars) |
| tabBar / tabActive / tabInactive | ink-950 / lime-500 / ink-300 |

Dark: bgScreen ink-950, bgCard ink-800, primary lime-500 with ink-950 text.

## 2. Typography (Space Grotesk + Inter)

Static TTFs in `apps/mobile/src/assets/fonts` (linked with `npx react-native-asset`). Weight comes from the file, never `fontWeight`.

| Variant | Font | Size / line | Notes |
| --- | --- | --- | --- |
| hero | Space Grotesk Bold | 44 / 44 | -1.6 tracking; home hero |
| display | Space Grotesk Bold | 34 / 38 | -1.1; totals, big statements |
| h1 | Space Grotesk Bold | 28 / 32 | -0.8; screen titles |
| h2 | Space Grotesk Bold | 21 / 26 | -0.4 |
| h3 | Inter SemiBold | 16 / 22 | |
| body / bodyStrong | Inter Regular / SemiBold | 15 / 22 | |
| caption / label | Inter Medium / SemiBold | 13 | |
| button | Space Grotesk Bold | 16 / 20 | |
| overline | Inter SemiBold | 12 / 16 | uppercase, +1 tracking |
| plate | Space Grotesk Bold | 15 / 18 | number plates, +1.2 tracking |

## 3. Spacing, radius, elevation

- Spacing (4 pt): `0, 4, 8, 12, 16, 20, 24, 32, 40, 48`. Screen padding **20**, card padding **18**, gap **14**.
- Radius: `sm 10`, `md 16`, `lg 24` (cards, tiles), `xl 32` (hero / inverse cards, tab bar), `full` (buttons, chips, sliders).
- Flat surfaces: cards have no shadow. `float` (12%) is kept for the floating tab bar and sheets.
- Touch targets ≥ 48; sliders are 72 tall.

## 4. Components

| Component | Spec |
| --- | --- |
| Screen | white; `background` prop paints the whole screen (search = lime, quote = paper grey) |
| Button / primary | 56 pill, black, lime Space Grotesk label |
| Button / accent | lime pill, black label |
| Button / secondary | white pill, 2 px black border, black label ("Share live trip") |
| Button / ghost, danger | ghost: black text; danger: red pill |
| Card | paper grey, radius 24. `tint` lime-100, `selected` 2 px black ring, `inverse` black radius 32 |
| List row / service tile | paper grey; icon = lime glyph in a black rounded square (44, radius 14). Battery tile is lime |
| Chip | pill; selected = black with lime text |
| Input | 54, radius 16, paper grey; focus = black border + lime-100 fill |
| Tab bar | floating black pill, lime active tint |
| **SlideToConfirm** | 72 pill track, 60 lime thumb with chevrons; slide past 85% to fire, short vibration; screen readers get a button (activate). Used for "Slide to get help" and "Slide to approve" |
| **Home hero (hazard switch)** | black card radius 32, blinking lime hazard triangle, "Broke down? / We roll out." (`hero`, second line lime), slide to get help |
| **Search screen** | full lime, black pulse rings, black "Searching · code" pill, black Cancel pill |
| **Mechanic found** | full-screen lime "Mechanic found" flash (~1.4 s, vibration) fading into the pro card |
| **ProCard** | black card: lime monogram, name, shimmering lime "KYC verified" badge, three stat tiles (rating ★, jobs done, reviews), "Coming on" + the bike's number plate; flips in once. Only real data (no invented years or skills) |
| **NumberPlate** | white plate, black rim, blue IND strip; sm / md / lg. `lg` shows the start code |
| **Start code card** | lime card with the code on a large number plate |
| **EtaGauge** | 240° speedometer: needle and black arc sweep FAR → HERE as the distance drops; minutes roll like an odometer |
| **JobProgressGauge** | fuel gauge E → F, five segments Found / On way / Arrived / Fixing / Done; black = done, lime = now |
| **WaitChecklist** | "While you wait" safety ticks (hazards on, move aside, stand away from traffic) |
| Mechanic strip | black strip: lime monogram, name, ★ rating · jobs · start code, lime call button |
| **Job-card quote** | white ticket on paper grey: JOB CARD · code + vehicle plate, perforation with side notches, items with black icon squares, stacked visit / labour / parts bar, total rolling from the estimate to the quote, zig-zag torn edge; approving thuds a lime APPROVED stamp with a shake |
| Status pill | searching lime, en route black/lime, quote pending warning, in progress black, completed success, cancelled danger |
| Map | route ink-950, pickup lime pin, mechanic plate-blue pin |
| SOS | 56 round danger FAB, on home and tracking |

## 5. Motion and states

- Press 150 ms; sheets 250 ms; gauge 900 ms; odometer digits spring.
- Hazard light blinks ~1 Hz; KYC badge shimmer every ~2.3 s. With reduced motion every loop, flip, flash and roll is skipped and values show directly.
- Haptics: slide confirm (40 ms), mechanic found (double pulse), quote approved (double pulse).
- Every list has loading (skeleton ink-100 / ink-50), empty and error states.

## 6. Code tokens

`packages/ui-tokens/src/index.ts` exports `colors`, `semanticColors`, `tones`, `serviceTones`, `pillColors`, `jobStatusPill`, `fonts`, `fontStacks`, `typography`, `space`, `layout`, `radius`, `iconSize`, `elevation`, `componentSize`, `duration`. The mobile app reads semantic colours through `useTheme()`. The admin panel (Garage-admin repository) still carries the previous azure tokens in its own copy of `packages/`; bring it over when the admin is restyled.
