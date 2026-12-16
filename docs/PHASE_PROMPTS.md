# Garage — Phase-wise prompts for Claude Code

How to use: put `CLAUDE.md` at the repo root and `ARCHITECTURE.md` + `DESIGN_SYSTEM.md` in `docs/`. Run the prompts **in order, one per session**. After each one: review the diff, run the app/tests, commit, then move on. Each prompt ends with a "Done when" check so Claude Code knows when to stop.

Tip: start each session with "Read CLAUDE.md and docs/ first."

## UI-first order (chosen)

Build all screens on mock data first, then connect the backend. Run in this order:
**P0.1 → P0.2 → P0.3 → UI.1 → UI.2 → UI.3 → UI.4**, then **P0.4 → P0.5 → Phase 1 → Phase 2 …**, where each backend prompt also says "replace the mocks for these screens with the real API".

Keep data in one place so swapping is easy: screens call hooks in `features/*/api.ts`; for now those hooks read from `src/mocks/` (typed with `packages/shared-types`) behind `USE_MOCKS=true`.

### UI.1 Mock layer and navigation
```
Read CLAUDE.md and docs/. In apps/mobile create src/mocks/ with typed fake data (services, vehicles, mechanics, jobs in every
status, quotes, earnings, notifications) using the types in packages/shared-types. Feature hooks in features/*/api.ts return
mocks via TanStack Query when USE_MOCKS=true, with fake delays so loading states show. Build full navigation for both
roles in the one app (auth stack, role picker, customer tabs, mechanic tabs, modal routes) with placeholder screens.
Done when: every screen in the list below is reachable on my phone for both roles.
```

### UI.2 Customer screens
```
Using only components from src/components/ui and DESIGN_SYSTEM.md, build the customer screens on mock data:
splash, onboarding (3 slides), login (phone or email), OTP, role picker, profile setup, home (service grid + active job banner + SOS),
vehicles list/add, addresses with map pin, booking steps (service → vehicle → issue text/photos/voice → location → estimate → confirm),
searching animation, mechanic assigned, live tracking map, quote approval sheet, payment method, payment success + invoice,
rate mechanic, booking history + job detail, notifications, offers, profile/settings, help/support.
Include loading, empty and error states. Add a dev menu to jump a mock job through every status.
Done when: the whole booking journey can be clicked through end to end on mock data.
```

### UI.3 Mechanic screens
```
Build the mechanic screens (same app, mechanic role) on mock data: onboarding/KYC steps (info, skills, vehicle types, equipment,
documents, bank), under-review state, home with online toggle + today's earnings, incoming offer full-screen popup with
countdown, active job (navigate, arrived, enter customer OTP, diagnosis notes + photos, build quote with parts, waiting
for approval, in progress, complete, collect cash/online), earnings (day/week, commission, cash owed, payouts), job history,
ratings, profile, document status. Same dev menu to simulate offers and status changes.
Done when: the full job journey can be clicked through on mock data.
```

### UI.4 Admin panel screens
```
Build the Next.js admin UI on mock data (src/mocks): login, dashboard (KPI cards + live map), live operations table + job
detail timeline, customers, mechanics + KYC review, services and pricing table, zones map with polygon drawing, payments,
payouts, refunds, support tickets, reviews, offers, notifications, reports with export button, settings and admin roles.
Tailwind with ui-tokens, Karla, role-based sidebar.
Done when: every module page renders with realistic mock data.
```

---

## Phase 0 — Foundations (weeks 1–2)

### P0.1 Monorepo scaffold
```
Read CLAUDE.md and docs/. Create the pnpm + Turborepo monorepo exactly as in CLAUDE.md:
apps/api (NestJS), apps/admin (Next.js App Router + Tailwind), apps/mobile (React Native CLI, latest stable, TypeScript, NO Expo),
packages/shared-types, api-client, validation, ui-tokens, config. Shared eslint/prettier/tsconfig.
Configure Metro (watchFolders, nodeModulesPaths) so mobile can import packages/*; if needed use node-linker=hoisted.
Add root scripts from CLAUDE.md, .env.example files, and infra/docker-compose.yml with postgis/postgis:16, redis, minio.
Done when: pnpm install, pnpm typecheck and pnpm lint pass, and the default RN app runs on my Android phone.
```

### P0.2 One app, role-based navigation
```
apps/mobile is ONE app (applicationId com.garage.app, name "Garage") for both customers and mechanics. No product flavors.
If any flavor setup exists, remove it. Build RootNavigator: auth stack when logged out; after login read role from the
auth store and mount CustomerNavigator or MechanicNavigator. Mechanic with KYC not approved -> onboarding stack only.
Add a role picker on signup ("I need help" / "I'm a mechanic"). For now use a mock auth store with a dev switch to
log in as customer, mechanic (approved) or mechanic (pending KYC). Script: pnpm --filter mobile android.
Done when: the one app shows the right home for each of the three mock roles.
```

### P0.3 Design system in code
```
Implement docs/DESIGN_SYSTEM.md: packages/ui-tokens (colors, fonts, space, radius, typography, light/dark semantic tokens).
Add Karla fonts (400/500/600/700) to mobile via react-native.config.js + react-native-asset, and to admin via next/font.
Build mobile components in src/components/ui: Text (typography variants), Button (primary/secondary/ghost/danger),
Input, OtpInput, Card, StatusPill, BottomSheet, Skeleton, EmptyState, Toast. Add a dev-only "UI Kit" screen showing all of them.
Map tokens into the admin tailwind.config.ts.
Done when: UI Kit screen matches the spec in light and dark mode, no raw hex outside ui-tokens.
```

### P0.4 Database schema
```
Convert the SQL schema in docs/ARCHITECTURE.md into apps/api/prisma/schema.prisma (Prisma + PostgreSQL on Neon).
Geo columns as Unsupported("geography(Point, 4326)") / MultiPolygon; add a hand-written migration for: postgis + citext
extensions, GiST indexes, partial indexes (mech_match_gix, jobs_active_idx, one_active_job_per_customer, one_approved_quote),
and CHECK constraints. Use url (pooled) and directUrl (direct) for Neon. Include the login change: phone OR email, verified_at columns.
Write prisma/seed.ts: skills, equipment, the 5 MVP services with required skills, one Surat zone polygon (placeholder coordinates
covering Surat city), service_prices for 2W/4W/commercial, a super_admin user.
Done when: migrate dev + seed run cleanly on local Docker Postgres and on a Neon dev branch.
```

### P0.5 Auth
```
Build the auth module in apps/api: POST /v1/auth/otp/send and /verify with { channel: 'phone'|'email', value, role }.
OTP stored hashed in Redis with 5 min TTL, 5 attempts, rate limit per number/IP. OTP_DEV_MODE accepts 123456.
Issue JWT access (15 min) + refresh (30 days, rotated, stored hashed). Roles guard for customer/mechanic/admin.
Admin login with email + password (argon2). Mobile: phone/email login screens with OtpInput, token storage in Keychain,
auto refresh in http.ts, logout. Shared zod schemas in packages/validation.
Done when: I can log in as customer and as mechanic with 123456 and land on the right home and unit tests cover OTP expiry, attempts and refresh rotation.
```

---

## Phase 1 — Onboarding and catalogue (weeks 3–4)

### P1.1 Customer profile, vehicles, addresses
```
API + customer screens: profile edit, vehicles CRUD (type, brand, model, fuel, plate; one default),
saved addresses with map pin (react-native-maps, Google provider). Require verified phone before first booking
(prompt to add phone if user logged in by email). Follow DESIGN_SYSTEM.md.
Done when: CRUD works end to end with loading/empty/error states.
```

### P1.2 Mechanic onboarding and KYC
```
API + mechanic screens: multi-step onboarding — personal info, skills, vehicle types, equipment, documents
(Aadhaar, PAN, licence, selfie) uploaded via S3 presigned URLs to private storage, bank/UPI details.
Store only last 4 digits of ID numbers. kyc_status flow pending → submitted → approved/rejected.
Mechanic sees document status and rejection reasons.
Done when: a mechanic can submit full KYC and see "Under review".
```

### P1.3 Admin: login, KYC review, catalogue, zones, pricing
```
Admin panel: login, role-based sidebar, Mechanics list + KYC review page (view docs via presigned GET, approve/reject with reason),
Customers list (block/unblock), Services CRUD, service_prices table per zone × vehicle type, surcharges (night, highway),
Zones page with Google Maps polygon drawing saved as GeoJSON → PostGIS. Every admin write goes to admin_audit_log.
Done when: I can approve a mechanic and edit Surat prices from the admin panel.
```

### P1.4 Estimate API
```
GET /v1/services?lat&lng&vehicle_type returns active services for the zone containing the point (ST_Covers).
POST /v1/customer/estimates returns { min, max, breakdown, priceSnapshotId } using visit fee + labour range + active surcharges.
Unit-test the pricing calculator (night window across midnight, highway surcharge, per-km towing).
Done when: tests pass and the customer home service grid shows "from ₹X" per service.
```

---

## Phase 2 — Booking, matching, tracking (weeks 5–7)

### P2.1 Booking flow (customer)
```
Customer booking: pick service → pick vehicle → describe issue (text, up to 4 photos, voice note) → confirm location
(auto-detect + draggable pin) → estimate screen → confirm. POST /v1/customer/jobs creates the job in 'searching'
with price snapshot and job code (GRG-XXXXX). Enforce one active job per customer.
Done when: a job row is created with media and appears in a "Searching" screen.
```

### P2.2 Job state machine
```
Implement JobStateMachine in apps/api/src/modules/jobs exactly per the transition table in docs/ARCHITECTURE.md.
Single method transition(jobId, to, actor, meta) inside a Prisma transaction: validate, update, insert job_status_events,
then emit socket + push after commit. Reject illegal transitions with a typed error. Full unit tests for every allowed
and a sample of illegal transitions.
Done when: tests pass with 100% branch coverage on the state machine.
```

### P2.3 Matching and offers
```
Matching module: eligibility query from docs (PostGIS ST_DWithin + skills, vehicle type, equipment, online, approved, free),
nearest first, limit 5. BullMQ offer loop: send job:offer to top 3–5, 45 s expiry, then widen radius 5 → 10 → 15 km
(zone max), then 'no_mechanic'. Accept endpoint uses SELECT ... FOR UPDATE; others get job:offer_closed with 'lost'.
Write an integration test with 3 seeded mechanics racing to accept.
Done when: exactly one mechanic wins in the race test.
```

### P2.4 Mechanic availability, location, offer popup
```
Mechanic screens: online/offline toggle; while online run an Android foreground service streaming location
(socket mechanic:location every 3–5 s; HTTP fallback). Server writes Redis GEO and throttled Postgres copy.
Incoming offer: high-priority FCM data message + full-screen popup with countdown ring, service, distance, earnings,
issue photos; Accept / Reject. Handle permissions (fine + background location, notifications) with clear explainer screens.
Done when: on my phone, going online and receiving a test offer works with the app in background.
```

### P2.5 Live tracking and job flow
```
Customer: searching animation → assigned mechanic card (photo, rating, ETA) → live map with mechanic marker and route
(Directions API), call/chat buttons (masked number placeholder), SOS button, cancel with reason.
Mechanic: navigate (open Google Maps intent), Arrived (only within ~200 m), enter customer's 4-digit start OTP,
diagnosis notes + photos. Socket rooms per job; push as fallback.
Done when: full flow searching → accepted → arrived → in_diagnosis works across two phones.
```

---

## Phase 3 — Quotes, subscription, closing a job (weeks 8–9)

Payment model (decided 2026-12-16): mechanics pay ₹799/month; customers pay the mechanic directly; no commission. See "Business model and payments" in docs/ARCHITECTURE.md.

### P3.1 Revised quote
```
Mechanic builds a quote: visit fee (prefilled), labour, parts (name, qty, price), surcharges; sends → quote_pending.
Customer sees quote sheet (per DESIGN_SYSTEM.md) with Approve / Reject. Approve → in_progress; reject → back to
in_diagnosis with options (re-quote or cancel with visit fee only). Versioned quotes, one approved per job. Escalate-to-tow
creates a child towing job linked by parent_job_id.
Done when: approve, reject and escalate paths all work with tests.
```

### P3.2 Mechanic subscription (mock payment)
```
Read the "Business model and payments" section of docs/ARCHITECTURE.md. API subscriptions module: subscription_plans
(seed 'monthly' ₹799 = 79900 paise, 30 days), mechanic_subscriptions, subscription_payments and
mechanic_profiles.subscription_active_until per the schema. GET /v1/mechanic/subscription; POST
/v1/mechanic/subscription/purchase: with SUBSCRIPTION_PAYMENT_MODE=mock (refused in production) record a captured
'mock' payment at once (idempotency key). First purchase before KYC → paid_awaiting_kyc; KYC approval activates it for
30 days from approval in the same transaction; renewal while active adds 30 days to ends_at, after expiry starts now.
Going online and matching require an active subscription; expiry sweep marks expired, takes free mechanics offline,
pushes reminders 3 days and 1 day before; a job in progress always finishes. Set commission to 0 everywhere
(offer earning = full amount). Admin endpoints: list, revenue, extend (audit log).
Mobile: after phone verification a new mechanic sees "Buy subscription – ₹799/month" → loading → "Payment successful"
→ KYC → under review. Home and the online slide show the plan and end date; expired → "Renew – ₹799" screen.
Done when: unit tests cover the subscription dates and states; e2e: buy → KYC approve → active → online; expired →
can't go online; on the phone a new mechanic goes buy → success → KYC → under review.
```

### P3.2b Closing a job: customer pays the mechanic directly
```
Customer bill (GET /v1/customer/jobs/:id/bill): approved total and "Pay ₹X to the mechanic", with the mechanic's UPI ID.
Mechanic: POST /v1/mechanic/jobs/:id/payment-received {method: cash|upi} → completed → paid through JobStateMachine,
mechanic freed. Remove commission, cash owed, payouts and online checkout from the app screens. No cancellation fees.
Done when: a job goes in_progress → completed → paid on the phone with the bill and Payment received.
```

### P3.3 Invoices, earnings, reviews
```
No GST invoice per job (the platform doesn't collect the job's money); the bill screen is the customer's record.
Mechanic earnings screen: today/week totals from paid jobs' final_amount (all of it is the mechanic's), cash vs UPI.
Two-way ratings after payment; update rating_avg. Service history per vehicle + Rebook.
Done when: a paid job shows the bill, earnings and both reviews.
```

---

## Phase 4 — Admin operations and Surat launch (weeks 10–12)

### P4.1 Admin dashboard and live ops
```
Dashboard: live jobs, online mechanics, today's revenue, cancellations, avg response time, live map of active jobs
(admin socket namespace). Live Operations: filterable jobs table, job detail with timeline (job_status_events) and route trail,
reassign mechanic, cancel, escalate.
Done when: I can watch and reassign a live job from the admin panel.
```

### P4.2 Finance, support, reviews, notifications, reports
```
Subscriptions: list by status, monthly revenue, expiring soon, extend by hand, refund (for a rejected KYC; Razorpay refund API once real payments exist).
Support tickets with messages and quote disputes. Reviews moderation (flag low-rated mechanics). Push/SMS campaigns.
Reports: jobs by service/zone/time, revenue, mechanic utilisation, CSV/Excel export. Settings and admin roles.
Done when: each page works with role restrictions (ops, support, finance, super_admin).
```

### P4.3 Hardening and release
```
Add: Sentry (mobile + api + admin), request logging, rate limits, helmet, input validation audit, DB backup check on Neon,
crash-free error boundaries, offline handling in mobile. Write e2e tests for the full booking → paid flow. Replace the mock subscription gateway with Razorpay (order + verified webhook) and check Google Play's payments policy for in-app subscriptions first.
Set up GitHub Actions: lint, typecheck, test, Android release build (signed AAB). Production env checklist.
Done when: CI is green and the signed Garage AAB is built.
```

---

## Phase 5 — Grow (after MVP)
```
P5.1 Parts catalogue + parts picker in quotes.
P5.2 Membership / roadside assistance plans (purchase, free visits, coverage at booking).
P5.3 Coupons and referrals (admin + customer apply at estimate).
P5.4 Service reminders per vehicle (BullMQ scheduled push).
P5.5 Multi-city: add zones/prices per city, city picker in admin.
P5.6 iOS build of the Garage app (both roles).
```

## Phase 6 — Expand (later)
```
P6.1 Fleet / B2B accounts with monthly invoicing.
P6.2 Insurance partner integration (claim-linked jobs).
P6.3 AI diagnosis from issue photos (suggest service + likely parts).
P6.4 Dynamic pricing by demand/supply per zone.
```
