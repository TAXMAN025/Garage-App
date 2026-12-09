# Progress

One entry per prompt from docs/PHASE_PROMPTS.md. Newest last.

| Prompt | Status | Date | Notes |
| --- | --- | --- | --- |
| P0.1 Monorepo scaffold | Done | 2026-12-09 | pnpm 10 + Turborepo, hoisted node_modules. API is ESM + Vitest (Nest 12 is ESM-only; Jest can't load it). TS pinned ~6.0 (typescript-eslint doesn't support 7). Verified on Moto g37. |
| P0.2 Role-based navigation | Done | 2026-12-09 | RootNavigator + selectAppStack; mock auth store with dev switch for 3 roles. 14 tests. Verified all three homes on device. |
| P0.3 Design system in code | Done | 2026-12-09 | ui-tokens: palette, light/dark semantic colours, Karla type scale, spacing, radius, elevation, motion, JobStatus pill map. Karla 400/500/600/700 static TTFs cut from Google's variable font (OFL licence in apps/mobile/src/assets). Mobile: ThemeProvider + 10 components in src/components/ui, dev-only UI Kit (modal, light/dark/system switch). Admin: tailwind.config.mts maps tokens; semantic colours as CSS vars that follow the OS scheme. Lint rule bans raw hex and literal fontFamily outside ui-tokens. 21 mobile tests. Checked on device in light and dark. |

## Open notes

- **Dark-mode primary contrast:** the spec puts white text on `blue-500` in dark mode (about 3.4:1), but its own rule says white text only on blue-600 or darker. Implemented as specified; needs a design call.
- **Animations** use React Native's Animated API for now (sheet slide, skeleton pulse, toast fade, all respecting reduced motion). react-native-reanimated can come in UI.2 with the searching pulse.
- **Lucide icons** are stubbed in Jest (the package ships `.mjs` only).
