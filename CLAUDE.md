# CLAUDE.md — Garage

On-demand roadside assistance: customers book nearby mechanics (puncture, battery, towing, fuel, breakdown). Uber-style matching, but price = visit fee + labour + parts, with a revised quote the customer approves before work.

**Business model:** mechanics pay a ₹799/month subscription (bought before KYC; the 30 days start at KYC approval). Customers book free and pay the mechanic directly (cash or UPI); the app takes no commission and no job money passes through it. See "Business model and payments" in `docs/ARCHITECTURE.md`.

## Repo layout (pnpm + Turborepo monorepo)

The admin panel (Next.js) lives in its own repository, **Garage-admin**, with a copy of `packages/`; keep shared types and tokens in sync in both.

```
apps/mobile   React Native CLI (NO Expo). ONE app for customers and mechanics; role from the session picks the navigator
apps/api      NestJS + Prisma + PostgreSQL/PostGIS (Neon) + Redis (Upstash) + BullMQ + Socket.io
packages/shared-types  packages/api-client  packages/validation (zod)  packages/ui-tokens  packages/config
```

Reference docs: `docs/ARCHITECTURE.md` (schema, state machine, API), `docs/DESIGN_SYSTEM.md` (direction C: Space Grotesk + Inter, ink and lime, light-first).

## Commands

```bash
pnpm install
pnpm dev:api                 # NestJS on :3000
pnpm --filter mobile start   # Metro
pnpm --filter mobile android          # react-native run-android
pnpm --filter api prisma migrate dev
pnpm --filter api prisma db seed
pnpm lint && pnpm typecheck && pnpm test
adb devices / adb logcat *:E ReactNativeJS:V   # real device debugging
```

## Hard rules

- **One mobile app, role-based.** `users.role` is customer or mechanic, chosen at signup. RootNavigator mounts CustomerNavigator or MechanicNavigator; unapproved mechanics see onboarding only. Every API route is also role-guarded. No build flavors.

- **Never use Expo** packages or `expo-*` modules. Use bare RN libraries that autolink.
- TypeScript strict everywhere. No `any` without a comment explaining why.
- **Money is integer paise (`bigint`/`number`)**, never floats. Format only at display time (`en-IN`, ₹).
- All geo columns are PostGIS `geography(Point,4326)`; Prisma declares them `Unsupported(...)` and they are read/written with `$queryRaw` in `apps/api/src/database/geo.ts` only.
- Job status changes go **only** through `JobStateMachine` (apps/api/src/modules/jobs). It validates the transition, writes `job_status_events`, and emits the socket event in one transaction.
- Accepting an offer uses `SELECT ... FOR UPDATE` so only one mechanic wins.
- A subscription payment is confirmed **only** by the server, never by the app: the mock gateway while `SUBSCRIPTION_PAYMENT_MODE=mock` (never in production), later only the signature-verified Razorpay webhook (idempotent).
- Every subscription payment writes a `subscription_payments` row in the same transaction that moves the subscription; `mechanic_profiles.subscription_active_until` is a copy of the active subscription's end, never edited on its own.
- A mechanic can go online and be matched only with approved KYC **and** an active subscription. A job in progress finishes even if the subscription ends.
- No commission, payouts, job ledger, wallet or cancellation fees in the MVP; don't build them unless the docs change.
- Login: phone OTP or email OTP. Verified phone required before booking / KYC. Dev uses OTP `123456` when `OTP_DEV_MODE=true`; never enable in production.
- KYC files go to private storage with presigned URLs; store only the last 4 digits of ID numbers.
- Mechanic location is shared only while online; stream to Redis GEO every 3 to 5 s, persist to Postgres every ~30 s.
- UI uses tokens from `packages/ui-tokens` only: no raw hex, no font names other than Space Grotesk (headings) and Inter (body). Follow `docs/DESIGN_SYSTEM.md`.
- Shared types/enums (JobStatus, VehicleType) live in `packages/shared-types`; don't redefine them per app.
- Secrets live in `.env` files that are git-ignored; update `.env.example` when adding a variable.

## Conventions

- Mobile: feature folders `src/features/<area>/{screens,components,hooks,api.ts,store.ts}`; server data with TanStack Query, local state with Zustand; tokens in Keychain, cache in MMKV.
- API: one Nest module per domain; DTOs validated with zod or class-validator; routes under `/v1/customer`, `/v1/mechanic`, `/v1/admin` with role guards.
- Tests: Jest for API services (state machine, pricing, subscriptions must have unit tests); e2e with supertest against a Neon branch or local Docker Postgres.
- Commits: small, conventional (`feat(api): ...`). Run lint + typecheck + tests before saying a task is done.

## Launch context

First city: **Surat**. MVP services: tyre puncture, battery jumpstart, towing, fuel delivery, general breakdown. Vehicle types: 2W, 4W, commercial.
