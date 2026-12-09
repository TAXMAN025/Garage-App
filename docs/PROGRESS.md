# Progress

One entry per prompt from docs/PHASE_PROMPTS.md. Newest last.

| Prompt | Status | Date | Notes |
| --- | --- | --- | --- |
| P0.1 Monorepo scaffold | Done | 2026-12-09 | pnpm 10 + Turborepo, hoisted node_modules. API is ESM + Vitest (Nest 12 is ESM-only; Jest can't load it). TS pinned ~6.0 (typescript-eslint doesn't support 7). Verified on Moto g37. |
| P0.2 Role-based navigation | Done | 2026-12-09 | RootNavigator + selectAppStack; mock auth store with dev switch for 3 roles. 14 tests. Verified all three homes on device. |
| P0.3 Design system in code | Done | 2026-12-09 | ui-tokens: palette, light/dark semantic colours, Karla type scale, spacing, radius, elevation, motion, JobStatus pill map. Karla 400/500/600/700 static TTFs cut from Google's variable font (OFL licence in apps/mobile/src/assets). Mobile: ThemeProvider + 10 components in src/components/ui, dev-only UI Kit (modal, light/dark/system switch). Admin: tailwind.config.mts maps tokens; semantic colours as CSS vars that follow the OS scheme. Lint rule bans raw hex and literal fontFamily outside ui-tokens. 21 mobile tests. Checked on device in light and dark. |
| UI.1 Mock layer and navigation | Done | 2026-12-10 | DTO types + `formatPaise` (en-IN) in shared-types. Typed mocks in apps/mobile/src/mocks (services, vehicles, addresses, mechanics, a job in every status, quote, invoice, earnings, ledger, payouts, notifications, offers, reviews) with 600 ms fake latency. TanStack Query hooks in features/*/api.ts via `fromSource` (mock when USE_MOCKS=true, API otherwise); react-native-config reads apps/mobile/.env. Full navigation from one registry (app/navigation/registry.ts): auth 6 screens, customer 4 tabs + 22 screens, mechanic 4 tabs + 16 screens, KYC 7 screens; all are stubs showing live mock data with loading/error states. Floating DEV menu: role switch, All screens directory, UI Kit. Tests open every registered screen for all 4 roles (26 tests). Checked on device. |

| UI.2 Customer screens | Done | 2026-12-10 | All customer screens real on mock data: splash, 3-slide onboarding, phone/email login (zod), OTP (dev 123456, resend timer), role picker, profile setup; home (service grid, active-job banner, SOS sheet); vehicles list/add/default/delete; addresses + add with draggable map pin; 6 booking steps (service, vehicle, issue answers/text/photos via image picker/voice note, location + towing drop, estimate, confirm with coupon); searching (Reanimated pulse, cancel, no-mechanic), mechanic assigned with start code, live tracking (map, SOS, cancel), quote approval (approve/reject), payment methods, payment success + invoice, rating; bookings history, job detail timeline, notifications, offers + referral, profile, edit profile, settings (theme), help (FAQ + ticket). A job simulator stands in for the state machine; screens follow status like socket pushes. Dev menu: jump the live job to any status, fail requests, empty lists. Loading/empty/error via QueryState everywhere. 29 tests incl. full book → pay → rate journey. Checked on device. |

| UI.3 Mechanic screens | Done | 2026-12-10 | KYC in 6 steps (info + photo, skills, vehicle types, equipment, documents with last-4-digits only + photos/selfie, bank or UPI keeping only account last 4) then under-review with per-document status; home with online toggle (success tint), today's earnings, cash owed, active-job banner; full-screen offer with 45 s SVG countdown ring; active job: navigate (Google Maps intent, masked call), start code, diagnosis notes + photos, quote builder (labour + parts, integer paise via `rupeesInputToPaise`), waiting for approval, in progress, complete with commission split, collect cash/online; earnings day/week with bars and ledger, payouts, job history + detail, ratings with distribution, profile, document status with re-upload. Shares the job simulator with the customer side. Dev menu: approve KYC, simulate offer, auto-simulate toggle. 43 tests incl. KYC and full mechanic job journeys. Checked on device. |

## Open notes

- **Google Maps key needed:** maps render but tiles are blank until `GOOGLE_MAPS_API_KEY` is set in `apps/mobile/.env` (Maps SDK for Android enabled), then rebuild.
- **Voice note is simulated** (timer only). Real recording + upload lands with the media module; photos already use the real picker.
- **Patched dependencies** (`patches/`, versions pinned): react-native-image-picker 8.3.0 reads compileSdk from the root project (RN 0.89's fbjni needs 36+); react-native-maps 1.29.11 builds its pre-generated JNI spec without `-Werror` for one deprecated fbjni overload. Drop each patch when upstream fixes it.
- **Current location is mocked** (Adajan). GPS + permissions come with tracking.
- **Mock visit fee** in the mechanic quote builder is ₹199; the API supplies it from the job's price snapshot.
- **Commission** shown on Job complete uses 15% (service_prices.commission_pct default) until pricing is wired.

- **Dark-mode primary contrast:** the spec puts white text on `blue-500` in dark mode (about 3.4:1), but its own rule says white text only on blue-600 or darker. Implemented as specified; needs a design call.
- **Animations** use React Native's Animated API for now (sheet slide, skeleton pulse, toast fade, all respecting reduced motion). react-native-reanimated can come in UI.2 with the searching pulse.
- **Lucide icons** are stubbed in Jest (the package ships `.mjs` only).
- **Mock-to-API swap:** each hook's `api:` side already names its intended endpoint; backend prompts implement those routes and flip `USE_MOCKS=false`.
- **Test noise:** TanStack Query logs `act(...)` warnings in the navigation sweep; harmless, tidy up when real screens land.
