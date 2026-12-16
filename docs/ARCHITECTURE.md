# Garage: Project Structure and Database Architecture

As of 2026-12-16

## Summary and tech stack

Garage is built as one monorepo: a bare React Native CLI codebase that ships one store app (Garage) used by both customers and mechanics, with the role deciding what each user sees, a NestJS API, and a Next.js admin panel. All three share one PostgreSQL + PostGIS database. Redis handles live locations and job-offer timers, and Socket.io pushes live status.

| Layer | Choice | Why |
| --- | --- | --- |
| Mobile apps | React Native CLI (no Expo), TypeScript | Full native control for background location, Razorpay SDK, FCM, call masking. One app for both roles: after login the user's role decides which navigator loads |
| Mobile state and data | Zustand (local state) + TanStack Query (server data) | Small and simple; Query handles caching and retries |
| Navigation | React Navigation (native stack + bottom tabs) | Standard for bare RN |
| Maps and location | react-native-maps (Google provider), react-native-background-geolocation or a custom foreground service | Mechanic location must stream while the app is backgrounded |
| Push | @react-native-firebase/messaging | FCM for both platforms |
| Backend | NestJS (Node.js, TypeScript) | Modules map cleanly to domains; guards for roles; built-in WebSocket gateway |
| ORM and migrations | Prisma, with raw SQL ($queryRaw) for PostGIS queries | Typed models and migrations. Prisma has no native PostGIS type, so geo columns are declared as Unsupported("geography(Point, 4326)") and queried with raw SQL |
| Database | PostgreSQL 16 + PostGIS, hosted on Neon | Relational money and job data plus fast nearest-mechanic search |
| Cache and queues | Redis + BullMQ | Live mechanic positions, offer timeouts, radius expansion, notifications |
| Real-time | Socket.io (NestJS gateway, Redis adapter) | Job status and tracking to customer, mechanic and admin |
| Admin panel | Next.js (App Router) + TanStack Table | Ops dashboards and CRUD screens |
| Payments | Mechanic subscription (₹799/month) through Razorpay Orders + webhook; a mock gateway until launch | Customers pay the mechanic directly (cash or UPI); the platform takes no commission. See [Business model and payments](#business-model-and-payments) |
| Storage | S3-compatible bucket with signed URLs | KYC documents, issue photos, voice notes, invoices |
| SMS / OTP / masking | MSG91 or Exotel (or Twilio) | OTP login and masked calls |
|  |  |  |

## Database choice

Use PostgreSQL 16 with the PostGIS extension as the single source of truth, with Redis beside it for fast-changing data. MongoDB or Firebase as the main store would make the money side (quotes, subscriptions and their payments) much harder to keep correct.

**Why PostgreSQL + PostGIS**

- **Money needs transactions.** Accepting a quote, closing a job, recording a subscription payment and activating the subscription must all succeed or all fail together. Postgres gives full ACID transactions.
- **The data is relational.** Users own vehicles, jobs link a customer, a mechanic, a vehicle, a service, a zone, quotes, payments and reviews. Foreign keys stop orphan rows.
- **Nearest-mechanic search is built in.** PostGIS `geography` columns with a GiST index answer "eligible mechanics within 5 km, nearest first" in milliseconds using `ST_DWithin` and the `<->` distance operator.
- **Zones are polygons.** Admin-drawn service areas are stored as PostGIS polygons; `ST_Contains` tells which zone (and price) a booking falls in.
- **Flexible where needed.** `jsonb` columns hold things that vary per service, like issue answers or app settings, without new tables.
- **Reporting.** Admin reports (jobs by zone, revenue, utilisation) are plain SQL, and read replicas can serve them later.
- **Hosting on Neon****.** Neon supports PostGIS (CREATE EXTENSION postgis). Point the API at Neon's pooled connection string and give Prisma the direct one as directUrl for migrations. Use a Neon branch per developer or for staging. Redis is hosted separately, for example on Upstash.

**What goes in Redis, not Postgres**

- Live mechanic positions while online (`GEOADD`), updated every 3 to 5 seconds. Postgres gets a throttled copy (about every 30 seconds) and the job's route trail.
- Job-offer state: which mechanics were offered a job and when the 30 to 60 second window ends.
- OTP codes with a short TTL, rate limits, and Socket.io pub/sub between server instances.

**Conventions**

- Primary keys are UUIDs (`uuid` v7 for time-ordered inserts). Jobs also get a short human code like `GRG-24A7K` for support calls.
- Money is stored as integers in paise (`bigint`), never as floats.
- Every table has `created_at` and `updated_at` (`timestamptz`). User-facing tables use soft delete (`deleted_at`).
- Status fields use Postgres enums or `text` with a `CHECK` constraint.

## Business model and payments

Decided 2026-12-16. **Mechanics pay a monthly subscription; nobody pays the app per job.**

- **One plan: ₹799 per month** (79 900 paise, 30 days). More plans can come later as rows in `subscription_plans`.
- **Customers book for free.** No booking fee, no visit fee to the app, no commission. The customer pays the mechanic directly, in cash or by UPI to the mechanic's own UPI ID, for the amount on the approved quote.
- **The app still runs the price.** The estimate, the mechanic's revised quote and the customer's approval stay in the app, so the customer knows the amount before work starts. The bill screen shows the approved total and says "Pay ₹X to the mechanic", with the mechanic's UPI ID.
- **The mechanic closes the job** by tapping "Payment received" (cash or UPI). That moves the job `completed → paid`.

**Mechanic flow**

1. Sign up and verify the phone.
2. **Buy subscription – ₹799/month.** Pay, then see "Payment successful".
3. KYC steps, then "In review".
4. Admin approves KYC. **The 30 days start at approval**, not at payment, so time spent in review isn't lost.
5. The mechanic can go online and receive jobs while the subscription is active.
6. **On expiry** the mechanic can't go online or receive offers and sees "Renew – ₹799". A job already in progress finishes normally; the mechanic is taken offline once it ends. Renewing while still active adds 30 days to the current end date; renewing after expiry starts 30 days from the payment.
7. Reminders (push) 3 days and 1 day before the end.

**KYC rejected after paying:** the mechanic can fix and resubmit; the paid period waits. If they give up, the ₹799 is refunded by an admin (real payments only; the mock gateway has nothing to refund).

**Payment gateway, mock first.** For now there is **no real Razorpay**. `SUBSCRIPTION_PAYMENT_MODE=mock` makes `POST /v1/mechanic/subscription/purchase` record a captured payment straight away (gateway `mock`) and the app shows "Payment successful" after a short loading state. The server still writes the payment and subscription rows, so every check (can go online, expiry, matching) is real from day one. The mock is refused in production, like `OTP_DEV_MODE`. Later, `SUBSCRIPTION_PAYMENT_MODE=razorpay`: the same endpoint returns a Razorpay order, the app opens checkout, and the subscription is activated **only** by the signature-verified `payment.captured` webhook (idempotent on `gateway_payment_id`). One-time payments each month, not auto-renew (UPI AutoPay mandates can come later).

**Not in the MVP:** commission, Razorpay Route, payouts, the job ledger, customer refunds, the customer wallet, cancellation fees and coupon cost sharing. The tables for them are listed under [Later: commission model](#later-commission-model) in case the model changes.

**To check before launch:** Google Play's payments policy for selling a subscription inside the app (an exemption for real-world services may not cover "access to customer leads"; India allows user choice billing), and GST on the ₹799 (₹677.12 + ₹121.88 at 18% if registered) with a CA.

## Entities and relationships

The MVP schema has about 40 tables in 8 domains, and `jobs` is the centre: almost everything else hangs off a job.

| Domain | Tables | Phase |
| --- | --- | --- |
| Identity | users, user_devices, otp_requests (Redis in practice), admin_users, roles | MVP |
| Customers | customer_profiles, vehicles, saved_addresses | MVP |
| Mechanics | mechanic_profiles, mechanic_documents, skills, mechanic_skills, mechanic_vehicle_types, equipment, mechanic_equipment, mechanic_bank_accounts, mechanic_locations | MVP |
| Catalogue and pricing | zones, services, service_required_skills, service_prices, surcharges | MVP |
| Jobs | jobs, job_media, job_offers, job_status_events, job_location_trail | MVP |
| Quotes and billing | quotes, quote_items | MVP (no tax invoice per job: the customer pays the mechanic directly) |
| Subscriptions | subscription_plans, mechanic_subscriptions, subscription_payments | MVP |
| Commission model | invoices, payments, refunds, ledger_entries, payouts | Later, only if the model changes |
| Engagement and support | reviews, notifications, support_tickets, ticket_messages, coupons, coupon_redemptions | MVP (coupons in Phase 2) |
| Phase 2 and 3 | membership_plans, memberships, parts_catalogue, service_reminders, fleet_accounts | Later |

_Diagram: core entities · arrows run from parent to child (one to many) (see the online doc)_

A job ties one customer, one mechanic, one vehicle, one service and one zone together; offers, events, quotes and reviews point back to it.

**Key relationships**

- One **user** has one role-specific profile: a customer_profile or a mechanic_profile. Admins live in a separate admin_users table so staff accounts never mix with app users.
- A **customer** has many vehicles and saved addresses.
- A **mechanic** has many skills, vehicle types and equipment (many-to-many), many KYC documents, and one or more bank accounts.
- A **service** (for example, Battery jumpstart) requires one or more skills and has a price row per zone and vehicle type.
- A **job** belongs to one customer, one vehicle, one service and one zone, and gets one mechanic once accepted. A job has many offers, many status events, many media files and many quotes (the estimate, then revisions).
- An escalated job (roadside visit that becomes a tow) creates a **child job** linked by `parent_job_id`.
- A **quote** has many line items (visit fee, labour, parts, surcharges). Exactly one quote per job is the approved one.
- A completed job is closed by the mechanic marking the customer's direct payment received (`payment_method` cash or UPI); no money for the job passes through the app.
- A **mechanic** has many **subscriptions** (one per paid month) and each has one or more **subscription payments**. At most one subscription is active at a time.
- Each job can have two **reviews**: customer rates mechanic, and mechanic rates customer.

## Schema: tables, key fields and indexes

The DDL below is the MVP schema in PostgreSQL. Common columns (`id uuid PK`, `created_at`, `updated_at`) are shown once and implied after that. Money columns are paise in `bigint`.

### Identity and customers

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE user_role AS ENUM ('customer', 'mechanic');
CREATE TYPE vehicle_type AS ENUM ('2W', '4W', 'commercial');

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone         varchar(15) NOT NULL,          -- E.164, login identity
  role          user_role   NOT NULL,
  name          varchar(120),
  email         citext,
  avatar_url    text,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active','blocked','deleted')),
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  UNIQUE (phone)          -- one account per phone; role picked at signup
);

CREATE TABLE user_devices (            -- FCM tokens, one row per device
  id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id),
  fcm_token text NOT NULL UNIQUE, platform text CHECK (platform IN ('android','ios')),
  app_version text, last_seen_at timestamptz
);
CREATE INDEX ON user_devices (user_id);

CREATE TABLE customer_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  referral_code varchar(12) UNIQUE, referred_by uuid REFERENCES users(id),
  wallet_balance bigint NOT NULL DEFAULT 0,      -- unused in the MVP (no wallet)
  rating_avg numeric(3,2) DEFAULT 0, rating_count int DEFAULT 0
);

CREATE TABLE vehicles (
  id uuid PRIMARY KEY, customer_id uuid NOT NULL REFERENCES users(id),
  type vehicle_type NOT NULL, brand text NOT NULL, model text NOT NULL,
  fuel text CHECK (fuel IN ('petrol','diesel','cng','ev','hybrid')),
  year smallint, plate_number varchar(15) NOT NULL,
  is_default boolean DEFAULT false, deleted_at timestamptz
);
CREATE INDEX ON vehicles (customer_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX ON vehicles (customer_id, plate_number) WHERE deleted_at IS NULL;

CREATE TABLE saved_addresses (
  id uuid PRIMARY KEY, customer_id uuid NOT NULL REFERENCES users(id),
  label text, address_line text NOT NULL,
  location geography(Point, 4326) NOT NULL
);
CREATE INDEX ON saved_addresses (customer_id);

CREATE TABLE admin_users (
  id uuid PRIMARY KEY, email citext NOT NULL UNIQUE, password_hash text NOT NULL,
  name text, role text NOT NULL CHECK (role IN ('super_admin','ops','support','finance')),
  is_active boolean DEFAULT true, last_login_at timestamptz
);
```

### Mechanics

```sql
CREATE TABLE mechanic_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  kyc_status text NOT NULL DEFAULT 'pending'
    CHECK (kyc_status IN ('pending','submitted','approved','rejected','suspended')),
  kyc_reviewed_by uuid REFERENCES admin_users(id), kyc_reviewed_at timestamptz,
  home_zone_id uuid REFERENCES zones(id),
  is_online boolean NOT NULL DEFAULT false,
  current_location geography(Point, 4326),     -- throttled copy of Redis position
  location_updated_at timestamptz,
  active_job_id uuid,                          -- set while busy; null = free
  rating_avg numeric(3,2) DEFAULT 0, rating_count int DEFAULT 0,
  jobs_completed int DEFAULT 0, acceptance_rate numeric(5,2),
  subscription_active_until timestamptz          -- copy of the active subscription's ends_at; null = none
);
-- the matching index: only online, approved, free mechanics
-- (matching and going online also need subscription_active_until > now(); now() can't go in a partial index)
CREATE INDEX mech_match_gix ON mechanic_profiles USING GIST (current_location)
  WHERE is_online AND kyc_status = 'approved' AND active_job_id IS NULL;

CREATE TABLE mechanic_documents (
  id uuid PRIMARY KEY, mechanic_id uuid NOT NULL REFERENCES users(id),
  doc_type text NOT NULL CHECK (doc_type IN ('aadhaar','pan','driving_licence','vehicle_rc','selfie','other')),
  file_key text NOT NULL,                       -- S3 object key, never a public URL
  doc_number_masked text,                       -- store only last 4 digits
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  rejection_reason text, reviewed_by uuid REFERENCES admin_users(id)
);
CREATE INDEX ON mechanic_documents (mechanic_id);
CREATE INDEX ON mechanic_documents (status) WHERE status = 'pending';

CREATE TABLE skills (id uuid PRIMARY KEY, code text UNIQUE NOT NULL, name text NOT NULL);
-- e.g. tyre_repair, battery, engine_diag, towing, fuel_delivery
CREATE TABLE mechanic_skills (
  mechanic_id uuid REFERENCES users(id), skill_id uuid REFERENCES skills(id),
  PRIMARY KEY (mechanic_id, skill_id)
);
CREATE INDEX ON mechanic_skills (skill_id);

CREATE TABLE mechanic_vehicle_types (
  mechanic_id uuid REFERENCES users(id), vehicle_type vehicle_type,
  PRIMARY KEY (mechanic_id, vehicle_type)
);

CREATE TABLE equipment (id uuid PRIMARY KEY, code text UNIQUE NOT NULL, name text NOT NULL);
-- e.g. tow_truck, flatbed, jumpstarter, air_compressor, fuel_can
CREATE TABLE mechanic_equipment (
  mechanic_id uuid REFERENCES users(id), equipment_id uuid REFERENCES equipment(id),
  PRIMARY KEY (mechanic_id, equipment_id)
);

CREATE TABLE mechanic_bank_accounts (
  id uuid PRIMARY KEY, mechanic_id uuid NOT NULL REFERENCES users(id),
  account_holder text, account_last4 varchar(4), ifsc varchar(11), upi_id text,
  -- upi_id is shown to the customer on the bill so they can pay the mechanic directly
  is_primary boolean DEFAULT true, verified_at timestamptz
);
```

### Catalogue, zones and pricing

```sql
CREATE TABLE zones (
  id uuid PRIMARY KEY, city text NOT NULL, name text NOT NULL,
  boundary geography(MultiPolygon, 4326) NOT NULL,
  match_radius_m int NOT NULL DEFAULT 5000,
  max_radius_m int NOT NULL DEFAULT 15000,
  is_active boolean DEFAULT true
);
CREATE INDEX zones_boundary_gix ON zones USING GIST (boundary);

CREATE TABLE services (
  id uuid PRIMARY KEY, code text UNIQUE NOT NULL,   -- tyre_puncture, battery_jumpstart, towing...
  name text NOT NULL, description text, icon_url text,
  needs_equipment_id uuid REFERENCES equipment(id), -- towing needs a tow truck
  issue_questions jsonb DEFAULT '[]',                -- dynamic questions on the booking form
  is_active boolean DEFAULT true, sort_order int
);

CREATE TABLE service_required_skills (
  service_id uuid REFERENCES services(id), skill_id uuid REFERENCES skills(id),
  PRIMARY KEY (service_id, skill_id)
);

CREATE TABLE service_prices (               -- the estimate shown before booking
  id uuid PRIMARY KEY,
  service_id uuid NOT NULL REFERENCES services(id),
  zone_id uuid NOT NULL REFERENCES zones(id),
  vehicle_type vehicle_type NOT NULL,
  visit_fee bigint NOT NULL,
  labour_min bigint NOT NULL, labour_max bigint NOT NULL,
  per_km_fee bigint DEFAULT 0,               -- towing / fuel delivery
  commission_pct numeric(5,2) NOT NULL DEFAULT 0, -- 0 under the subscription model
  UNIQUE (service_id, zone_id, vehicle_type)
);

CREATE TABLE surcharges (
  id uuid PRIMARY KEY, zone_id uuid REFERENCES zones(id),   -- null = all zones
  type text CHECK (type IN ('night','highway','peak','holiday')),
  amount bigint, percent numeric(5,2),
  starts_at time, ends_at time,               -- for night window
  is_active boolean DEFAULT true
);
```

### Jobs (the core)

```sql
CREATE TYPE job_status AS ENUM (
  'searching',        -- created, offers going out
  'no_mechanic',      -- search exhausted
  'accepted',         -- mechanic assigned, en route
  'arrived',
  'in_diagnosis',     -- started with customer OTP
  'quote_pending',    -- revised quote sent, waiting for customer
  'in_progress',      -- quote approved, work under way
  'completed',        -- work done, customer pays the mechanic directly
  'paid',             -- mechanic marked the payment received; closed
  'cancelled',
  'escalated'         -- converted to a tow; see child job
);

CREATE TABLE jobs (
  id uuid PRIMARY KEY,
  code varchar(12) UNIQUE NOT NULL,             -- GRG-24A7K
  customer_id uuid NOT NULL REFERENCES users(id),
  mechanic_id uuid REFERENCES users(id),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id),
  service_id uuid NOT NULL REFERENCES services(id),
  zone_id uuid NOT NULL REFERENCES zones(id),
  parent_job_id uuid REFERENCES jobs(id),       -- escalation link
  status job_status NOT NULL DEFAULT 'searching',
  issue_text text, issue_answers jsonb,
  pickup_location geography(Point, 4326) NOT NULL,
  pickup_address text,
  drop_location geography(Point, 4326),         -- towing destination
  drop_address text,
  estimate_min bigint, estimate_max bigint,     -- snapshot of price shown
  price_snapshot jsonb,                         -- visit fee, labour range, surcharges used
  start_otp_hash text,                          -- customer OTP to start job
  search_radius_m int, search_attempt smallint DEFAULT 0,
  accepted_at timestamptz, arrived_at timestamptz, started_at timestamptz,
  completed_at timestamptz, cancelled_at timestamptz,
  cancelled_by text CHECK (cancelled_by IN ('customer','mechanic','admin','system')),
  cancel_reason text,
  final_amount bigint,                          -- copy of approved quote total
  payment_method text CHECK (payment_method IN ('cash','upi')),   -- how the customer paid the mechanic
  is_sos boolean DEFAULT false
);
CREATE INDEX ON jobs (customer_id, created_at DESC);
CREATE INDEX ON jobs (mechanic_id, created_at DESC);
CREATE INDEX ON jobs (vehicle_id, created_at DESC);      -- service history per vehicle
CREATE INDEX ON jobs (zone_id, status);
CREATE INDEX jobs_active_idx ON jobs (status, created_at)
  WHERE status NOT IN ('paid','cancelled','no_mechanic');  -- live ops board
CREATE INDEX ON jobs USING GIST (pickup_location);
-- one active job per customer at a time
CREATE UNIQUE INDEX one_active_job_per_customer ON jobs (customer_id)
  WHERE status IN ('searching','accepted','arrived','in_diagnosis','quote_pending','in_progress');

CREATE TABLE job_media (
  id uuid PRIMARY KEY, job_id uuid NOT NULL REFERENCES jobs(id),
  uploaded_by uuid NOT NULL REFERENCES users(id),
  kind text CHECK (kind IN ('issue_photo','voice_note','diagnosis_photo','completion_photo')),
  file_key text NOT NULL, duration_s int
);
CREATE INDEX ON job_media (job_id);

CREATE TABLE job_offers (                    -- each mechanic a job was sent to
  id uuid PRIMARY KEY, job_id uuid NOT NULL REFERENCES jobs(id),
  mechanic_id uuid NOT NULL REFERENCES users(id),
  attempt smallint NOT NULL, distance_m int, est_earning bigint,
  sent_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
  response text CHECK (response IN ('accepted','rejected','expired','lost')),  -- lost = someone else won
  responded_at timestamptz,
  UNIQUE (job_id, mechanic_id)
);
CREATE INDEX ON job_offers (mechanic_id, sent_at DESC);   -- acceptance rate

CREATE TABLE job_status_events (             -- append-only audit trail
  id bigserial PRIMARY KEY, job_id uuid NOT NULL REFERENCES jobs(id),
  from_status job_status, to_status job_status NOT NULL,
  actor_type text CHECK (actor_type IN ('customer','mechanic','admin','system')),
  actor_id uuid, note text, meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON job_status_events (job_id, created_at);

CREATE TABLE job_location_trail (            -- mechanic path for this job (disputes, ETA audit)
  job_id uuid NOT NULL REFERENCES jobs(id),
  recorded_at timestamptz NOT NULL,
  location geography(Point, 4326) NOT NULL,
  PRIMARY KEY (job_id, recorded_at)
);   -- partition by month once volume grows
```

### Quotes and invoices

```sql
CREATE TABLE quotes (
  id uuid PRIMARY KEY, job_id uuid NOT NULL REFERENCES jobs(id),
  version smallint NOT NULL,                    -- 1 = system estimate, 2+ = mechanic revisions
  created_by uuid REFERENCES users(id),
  status text NOT NULL DEFAULT 'sent'
    CHECK (status IN ('sent','approved','rejected','superseded','disputed')),
  diagnosis_notes text,
  subtotal bigint NOT NULL, surcharge_total bigint DEFAULT 0,
  discount_total bigint DEFAULT 0, tax_total bigint DEFAULT 0, total bigint NOT NULL,
  responded_at timestamptz,
  UNIQUE (job_id, version)
);
CREATE UNIQUE INDEX one_approved_quote ON quotes (job_id) WHERE status = 'approved';

CREATE TABLE quote_items (
  id uuid PRIMARY KEY, quote_id uuid NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('visit_fee','labour','part','surcharge','towing_km','fuel')),
  description text NOT NULL, part_id uuid,          -- parts_catalogue in Phase 2
  quantity numeric(8,2) DEFAULT 1, unit_price bigint NOT NULL, amount bigint NOT NULL,
  hsn_sac_code varchar(8), gst_rate numeric(4,2)
);
CREATE INDEX ON quote_items (quote_id);
```

The bill the customer sees is built from the approved quote. There is no tax invoice per job in the MVP, because the platform doesn't collect the job's money.

### Subscriptions

```sql
CREATE TABLE subscription_plans (
  id uuid PRIMARY KEY, code text UNIQUE NOT NULL,      -- 'monthly'
  name text NOT NULL, price bigint NOT NULL,           -- 79900 paise
  period_days int NOT NULL DEFAULT 30,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE mechanic_subscriptions (
  id uuid PRIMARY KEY, mechanic_id uuid NOT NULL REFERENCES users(id),
  plan_id uuid NOT NULL REFERENCES subscription_plans(id),
  status text NOT NULL CHECK (status IN
    ('pending_payment','paid_awaiting_kyc','active','expired','refunded')),
  price bigint NOT NULL,                        -- copy of the plan price when bought
  starts_at timestamptz, ends_at timestamptz,   -- set at KYC approval (first) or on payment (renewals)
  extended_by uuid REFERENCES admin_users(id)   -- set when an admin extends it by hand
);
CREATE INDEX ON mechanic_subscriptions (mechanic_id, created_at DESC);
CREATE INDEX ON mechanic_subscriptions (status, ends_at);    -- expiry and reminder sweeps
CREATE UNIQUE INDEX one_open_subscription ON mechanic_subscriptions (mechanic_id)
  WHERE status IN ('pending_payment','paid_awaiting_kyc');

CREATE TABLE subscription_payments (
  id uuid PRIMARY KEY,
  subscription_id uuid NOT NULL REFERENCES mechanic_subscriptions(id),
  mechanic_id uuid NOT NULL REFERENCES users(id),
  amount bigint NOT NULL,
  gateway text NOT NULL CHECK (gateway IN ('mock','razorpay')),
  status text NOT NULL CHECK (status IN ('created','captured','failed','refunded')),
  gateway_order_id text, gateway_payment_id text UNIQUE,
  idempotency_key text UNIQUE NOT NULL,
  raw_response jsonb, captured_at timestamptz
);
CREATE INDEX ON subscription_payments (mechanic_id, created_at DESC);
```

Capturing a payment and moving the subscription forward (`pending_payment → paid_awaiting_kyc` before KYC approval, or straight to `active` for a renewal) happen in one transaction, together with `mechanic_profiles.subscription_active_until`. KYC approval activates a `paid_awaiting_kyc` subscription in the same transaction. A sweep (BullMQ repeatable job) marks ended subscriptions `expired`, takes free mechanics offline, and sends the reminders.

### Later: commission model

Kept from the first design in case the platform moves to a per-job commission. Not built in the MVP.

```sql
CREATE TABLE invoices (
  id uuid PRIMARY KEY, job_id uuid NOT NULL UNIQUE REFERENCES jobs(id),
  quote_id uuid NOT NULL REFERENCES quotes(id),
  invoice_number varchar(20) UNIQUE NOT NULL,       -- sequential per financial year for GST
  customer_gstin varchar(15), place_of_supply text,
  taxable_amount bigint, cgst bigint, sgst bigint, igst bigint, total bigint NOT NULL,
  pdf_file_key text, issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id uuid PRIMARY KEY, job_id uuid NOT NULL REFERENCES jobs(id),
  payer_id uuid NOT NULL REFERENCES users(id),
  method text NOT NULL CHECK (method IN ('upi','card','netbanking','wallet','cash')),
  amount bigint NOT NULL,
  status text NOT NULL CHECK (status IN ('created','authorized','captured','failed','refunded','cash_confirmed')),
  gateway text DEFAULT 'razorpay',
  gateway_order_id text, gateway_payment_id text UNIQUE,
  idempotency_key text UNIQUE NOT NULL,
  raw_response jsonb, captured_at timestamptz
);
CREATE INDEX ON payments (job_id);
CREATE INDEX ON payments (status, created_at);

CREATE TABLE refunds (
  id uuid PRIMARY KEY, payment_id uuid NOT NULL REFERENCES payments(id),
  amount bigint NOT NULL, reason text, status text,
  gateway_refund_id text UNIQUE, initiated_by uuid REFERENCES admin_users(id)
);

-- double-entry style ledger: every rupee movement is a row, balances are sums
CREATE TABLE ledger_entries (
  id bigserial PRIMARY KEY,
  account_type text NOT NULL CHECK (account_type IN ('mechanic','platform','customer_wallet')),
  account_id uuid,                              -- mechanic or customer id; null for platform
  job_id uuid REFERENCES jobs(id), payout_id uuid,
  entry_type text NOT NULL CHECK (entry_type IN
    ('job_earning','commission','cash_commission_due','payout','refund','adjustment','coupon_cost')),
  amount bigint NOT NULL,                       -- signed: + credit, - debit
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON ledger_entries (account_type, account_id, created_at DESC);
CREATE INDEX ON ledger_entries (job_id);

CREATE TABLE payouts (
  id uuid PRIMARY KEY, mechanic_id uuid NOT NULL REFERENCES users(id),
  period_start date, period_end date,
  gross bigint, cash_commission_adjusted bigint, net bigint NOT NULL,
  status text CHECK (status IN ('pending','processing','paid','failed')),
  gateway_transfer_id text, paid_at timestamptz
);
CREATE INDEX ON payouts (mechanic_id, created_at DESC);
```

### Reviews, notifications, support and offers

```sql
CREATE TABLE reviews (
  id uuid PRIMARY KEY, job_id uuid NOT NULL REFERENCES jobs(id),
  reviewer_id uuid NOT NULL REFERENCES users(id),
  reviewee_id uuid NOT NULL REFERENCES users(id),
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  tags text[], comment text, is_flagged boolean DEFAULT false,
  UNIQUE (job_id, reviewer_id)
);
CREATE INDEX ON reviews (reviewee_id, created_at DESC);

CREATE TABLE notifications (
  id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id),
  channel text CHECK (channel IN ('push','sms','whatsapp','in_app')),
  title text, body text, data jsonb, campaign_id uuid,
  status text, sent_at timestamptz, read_at timestamptz
);
CREATE INDEX ON notifications (user_id, created_at DESC);

CREATE TABLE support_tickets (
  id uuid PRIMARY KEY, job_id uuid REFERENCES jobs(id),
  raised_by uuid NOT NULL REFERENCES users(id),
  category text CHECK (category IN ('complaint','refund','quote_dispute','payment','safety','other')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  priority text DEFAULT 'normal', assigned_to uuid REFERENCES admin_users(id),
  subject text, resolved_at timestamptz
);
CREATE INDEX ON support_tickets (status, priority, created_at);

CREATE TABLE ticket_messages (
  id uuid PRIMARY KEY, ticket_id uuid NOT NULL REFERENCES support_tickets(id),
  author_type text, author_id uuid, body text, attachments jsonb
);

CREATE TABLE coupons (
  id uuid PRIMARY KEY, code citext UNIQUE NOT NULL,
  discount_type text CHECK (discount_type IN ('flat','percent')), value bigint,
  max_discount bigint, min_order bigint, valid_from timestamptz, valid_to timestamptz,
  usage_limit int, per_user_limit int DEFAULT 1, service_ids uuid[], zone_ids uuid[],
  is_active boolean DEFAULT true
);
CREATE TABLE coupon_redemptions (
  coupon_id uuid REFERENCES coupons(id), user_id uuid REFERENCES users(id),
  job_id uuid REFERENCES jobs(id), discount bigint,
  PRIMARY KEY (coupon_id, job_id)
);

CREATE TABLE app_settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_by uuid);
CREATE TABLE admin_audit_log (                -- who changed what in the admin panel
  id bigserial PRIMARY KEY, admin_id uuid REFERENCES admin_users(id),
  action text, entity text, entity_id uuid, before jsonb, after jsonb,
  created_at timestamptz DEFAULT now()
);
```

### Phase 2 and 3 tables (add later, no changes to the core)

- `membership_plans` (name, price, validity_days, free_visits, covered_service_ids) and `memberships` (customer_id, plan_id, starts_at, ends_at, visits_used).
- `parts_catalogue` (name, brand, hsn_code, mrp) so `quote_items.part_id` can point to a known part.
- `service_reminders` (vehicle_id, service_id, due_on, sent_at).
- `fleet_accounts` and `fleet_members` for B2B; `jobs` gets a nullable `fleet_account_id`.

**Migration order:** create `zones`, `skills` and `equipment` before `mechanic_profiles`, because the profile references `zones`.

## Job status engine and matching

Only the backend changes a job's status, through one `JobStateMachine` service that checks the allowed transition, updates `jobs.status`, writes a `job_status_events` row, and emits a Socket.io event, all in one transaction.

| From | To | Triggered by | Side effects |
| --- | --- | --- | --- |
| (new) | searching | Customer confirms booking | Estimate snapshot saved; matching job queued |
| searching | accepted | First mechanic accepts | `SELECT … FOR UPDATE` on the job so only one accept wins; other offers marked `lost`; mechanic `active_job_id` set |
| searching | no_mechanic | All radius steps exhausted | Customer told; ops alerted |
| accepted | arrived | Mechanic taps Arrived (within ~200 m of pickup) | Customer gets start OTP |
| arrived | in_diagnosis | Mechanic enters customer's OTP | `started_at` set |
| in_diagnosis | quote_pending | Mechanic sends revised quote | Quote v2+ created, previous one `superseded` |
| quote_pending | in_progress | Customer approves | Quote `approved`; `final_amount` set |
| quote_pending | in_diagnosis | Customer rejects | Mechanic can re-quote or the job is cancelled with visit fee only |
| in_progress / in_diagnosis | escalated | Mechanic or admin escalates to tow | Child towing job created with `parent_job_id`; it enters `searching` |
| in_progress | completed | Mechanic marks done | Customer sees the bill: "Pay ₹X to the mechanic" (cash or UPI) |
| completed | paid | Mechanic taps Payment received (cash or UPI) | `payment_method` saved; mechanic freed; review prompts sent |
| any active | cancelled | Customer, mechanic, admin or system | Mechanic freed (no cancellation fees in the MVP) |

**Why OTP is needed.** The app uses OTP in two places, and both protect money and trust.

- **Login OTP** proves the phone number belongs to the person, with no password to forget. The verified number is what masked calls, SMS updates and mechanic KYC are tied to.
- **Job start OTP** is a 4-digit code shown only in the customer's app. The mechanic enters it on arrival, which proves they actually reached the customer and the customer agreed the work can start. Without it, a mechanic could mark fake jobs as started, and no-show disputes can't be settled.
- **During development** you don't need to pay for SMS: use a fixed test code (for example 123456) behind an env flag, and switch on a real SMS provider before the Surat beta.

**Login with mobile or email.** Users can sign in with either a phone OTP or an email OTP (a magic code; Google sign-in can be added later). Changes from the schema above:

- `users.phone` becomes nullable, and `users.email` gets a unique index per role: `CREATE UNIQUE INDEX ON users (lower(email), role) WHERE email IS NOT NULL;` plus `CHECK (phone IS NOT NULL OR email IS NOT NULL)`.
- Add `phone_verified_at` and `email_verified_at` columns.
- Endpoints: `POST /auth/otp/send` and `/auth/otp/verify` take `{ channel: 'phone' | 'email', value }`. Email codes go out through a provider such as Resend or Amazon SES.
- A verified phone is still required before a customer books (masked calls and SMS alerts need it) and before a mechanic submits KYC. Email-only users are asked to add a phone at their first booking.

**Matching query.** The backend first finds the zone for the pickup point, then the eligible mechanics nearest first. Redis `GEOSEARCH` can pre-filter by live position, then Postgres applies skill, vehicle type and equipment rules.

```sql
-- 1. Which zone is the customer in?
SELECT id, match_radius_m FROM zones
WHERE is_active AND ST_Covers(boundary, ST_MakePoint(:lng, :lat)::geography);

-- 2. Eligible mechanics, nearest first
SELECT m.user_id,
       ST_Distance(m.current_location, ST_MakePoint(:lng, :lat)::geography) AS distance_m
FROM mechanic_profiles m
WHERE m.is_online AND m.kyc_status = 'approved' AND m.active_job_id IS NULL
  AND m.location_updated_at > now() - interval '2 minutes'
  AND ST_DWithin(m.current_location, ST_MakePoint(:lng, :lat)::geography, :radius_m)
  AND EXISTS (SELECT 1 FROM mechanic_vehicle_types v
              WHERE v.mechanic_id = m.user_id AND v.vehicle_type = :vehicle_type)
  AND NOT EXISTS (                                -- must have every required skill
        SELECT 1 FROM service_required_skills s
        WHERE s.service_id = :service_id
          AND s.skill_id NOT IN (SELECT skill_id FROM mechanic_skills ms WHERE ms.mechanic_id = m.user_id))
  AND (:needs_equipment_id IS NULL OR EXISTS (
        SELECT 1 FROM mechanic_equipment e
        WHERE e.mechanic_id = m.user_id AND e.equipment_id = :needs_equipment_id))
  AND NOT EXISTS (SELECT 1 FROM job_offers o WHERE o.job_id = :job_id AND o.mechanic_id = m.user_id)
ORDER BY m.current_location <-> ST_MakePoint(:lng, :lat)::geography
LIMIT 5;
```

**Offer loop (BullMQ job).** Send the request to the nearest 3 to 5 mechanics and set a 45 second timer. If nobody accepts, widen the radius (for example 5 km, then 10 km, then 15 km up to `zones.max_radius_m`) and repeat. After the last step, set `no_mechanic`. Driving ETA comes from the Google Distance Matrix API for the shortlisted few only, to keep API cost down.

## Folder structure

Use one monorepo (pnpm workspaces + Turborepo) so the mobile app, API and admin panel share TypeScript types, API clients and validation schemas.

### Monorepo root

```text
garage/
├── apps/
│   ├── mobile/            # bare React Native CLI, one app, role-based screens
│   ├── api/               # NestJS backend
│   └── admin/             # Next.js admin panel
├── packages/
│   ├── shared-types/      # enums (JobStatus, VehicleType), DTO types
│   ├── api-client/        # typed fetch client + socket event names
│   ├── validation/        # zod schemas used by mobile, admin and api
│   └── config/            # eslint, tsconfig, prettier presets
├── infra/
│   ├── docker-compose.yml # postgres+postgis, redis, minio for local dev
│   └── terraform/         # cloud resources later
├── .github/workflows/     # CI: lint, test, android build
├── pnpm-workspace.yaml
└── turbo.json
```

React Native's Metro bundler needs `watchFolders` and `nodeModulesPaths` set in `metro.config.js` to resolve `packages/*` in a pnpm monorepo. If that causes trouble, keep `apps/mobile` with a hoisted `node_modules` (`node-linker=hoisted` in `.npmrc`).

### Mobile app (React Native CLI, one app, role-based)

There is one store app, **Garage**. At signup the user picks "I need help" (customer) or "I'm a mechanic" (mechanic); that sets `users.role`. After login, `RootNavigator` reads the role from the auth session and mounts `CustomerNavigator` or `MechanicNavigator`. Mechanics whose KYC is not approved only see the onboarding stack. The API's role guards enforce the same split, so hiding screens is never the only protection. Mechanic-only native features (background location foreground service) start only when a mechanic goes online.

```text
apps/mobile/
├── android/
│   └── app/src/
│       └── main/          # single app: com.garage.app, one google-services.json
├── ios/
│   └── Garage/            # single iOS target
├── src/
│   ├── app/
│   │   ├── App.tsx                # providers + RootNavigator
│   │   ├── providers/             # QueryClient, Socket, Theme, Auth
│   │   └── navigation/
│   │       ├── RootNavigator.tsx      # auth stack, or role-based app below
│   │       ├── CustomerNavigator.tsx
│   │       └── MechanicNavigator.tsx
│   ├── features/
│   │   ├── auth/                  # shared: phone + OTP
│   │   ├── customer/
│   │   │   ├── vehicles/
│   │   │   ├── booking/           # service picker, issue form, location, estimate
│   │   │   ├── tracking/          # searching, live map, call/chat
│   │   │   ├── quote-approval/
│   │   │   ├── payment/           # bill: pay the mechanic directly
│   │   │   ├── history/
│   │   │   └── sos/
│   │   ├── mechanic/
│   │   │   ├── subscription/      # buy / renew ₹799, payment successful, expired
│   │   │   ├── onboarding-kyc/
│   │   │   ├── availability/      # online toggle + background location
│   │   │   ├── job-requests/      # incoming offer popup + timer
│   │   │   ├── active-job/        # navigate, arrived, OTP, diagnosis, quote, complete
│   │   │   └── earnings/
│   │   └── shared/
│   │       ├── profile/
│   │       ├── notifications/
│   │       └── reviews/
│   │   # each feature: screens/, components/, hooks/, api.ts, store.ts
│   ├── components/ui/             # Button, Input, Card, Sheet, MapMarker
│   ├── services/
│   │   ├── http.ts                # axios/fetch + token refresh
│   │   ├── socket.ts              # socket.io-client
│   │   ├── location.ts            # foreground service / background geolocation
│   │   ├── push.ts                # @react-native-firebase/messaging
│   │   ├── payments.ts            # react-native-razorpay (when real subscription payments land)
│   │   └── storage.ts             # MMKV + Keychain for tokens
│   ├── hooks/  utils/  theme/  i18n/
│   └── types/
├── .env                            # react-native-config
├── metro.config.js
└── package.json
```

**Key native libraries:** react-native-maps, react-native-permissions, react-native-background-geolocation (or a custom Android foreground service), @react-native-firebase/app + messaging, react-native-razorpay (once the mock gateway is replaced), react-native-config, react-native-mmkv, react-native-keychain, react-native-image-picker, react-native-audio-recorder-player, react-native-reanimated, @react-navigation/native-stack.

### Backend (NestJS)

```text
apps/api/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/                # includes raw SQL for PostGIS + partial indexes
│   └── seed.ts                    # services, skills, equipment, first zone
├── src/
│   ├── main.ts  app.module.ts
│   ├── config/                    # env validation
│   ├── common/                    # guards (JwtAuth, Roles), interceptors, filters, pagination
│   ├── database/                  # PrismaService, raw geo query helpers
│   ├── modules/
│   │   ├── auth/                  # OTP, JWT access + refresh, admin login
│   │   ├── users/
│   │   ├── customers/             # profile, vehicles, addresses
│   │   ├── mechanics/             # profile, KYC, skills, availability
│   │   ├── catalogue/             # services, skills, equipment
│   │   ├── zones/
│   │   ├── pricing/               # estimate calculator, surcharges
│   │   ├── jobs/                  # booking, JobStateMachine, escalation
│   │   ├── matching/              # eligibility query, offer loop (BullMQ)
│   │   ├── tracking/              # location ingest, Redis GEO, Socket gateway
│   │   ├── quotes/
│   │   ├── subscriptions/         # plans, purchase (mock or Razorpay order), webhook, expiry sweep
│   │   ├── reviews/
│   │   ├── notifications/         # FCM, SMS/WhatsApp, templates, campaigns
│   │   ├── media/                 # S3 presigned uploads
│   │   ├── support/               # tickets, disputes
│   │   ├── offers/                # coupons, referrals, memberships
│   │   ├── reports/
│   │   └── admin/                 # admin-only controllers, audit log
│   │   # each module: *.module.ts, *.controller.ts, *.service.ts, dto/, entities/
│   ├── gateways/                  # Socket.io namespaces: /customer, /mechanic, /admin
│   └── jobs-queue/                # BullMQ processors: offer-timeout, notify, subscription-expiry
├── test/
└── Dockerfile
```

### Admin panel (Next.js)

```text
apps/admin/
├── app/
│   ├── (auth)/login/
│   └── (dashboard)/
│       ├── page.tsx               # dashboard KPIs + live map
│       ├── live-ops/  customers/  mechanics/  kyc/
│       ├── services/  pricing/  zones/   # zones: polygon drawing on Google Maps
│       ├── subscriptions/         # list, revenue, expiring soon, extend, refund
│       ├── support/  reviews/  offers/  notifications/
│       ├── reports/  settings/  admins/
│       └── layout.tsx             # sidebar filtered by admin role
├── components/  lib/  hooks/
└── middleware.ts                  # session + role check
```

## Modules and API surface

The API is REST under `/v1`, split by caller: `/v1/customer/*`, `/v1/mechanic/*` and `/v1/admin/*`, each behind a role guard. Live updates go over Socket.io. A subscription payment is confirmed only by the server: the mock gateway in dev, later only the Razorpay webhook, never the app.

| Module | Apps that use it | Main endpoints |
| --- | --- | --- |
| Auth | All | `POST /auth/otp/send`, `POST /auth/otp/verify` (returns access + refresh JWT), `POST /auth/refresh`, `POST /auth/logout`, `POST /admin/auth/login` |
| Profile and devices | Customer, Mechanic | `GET/PATCH /me`, `POST /me/devices` (FCM token) |
| Vehicles and addresses | Customer | `GET/POST/PATCH/DELETE /customer/vehicles`, `/customer/addresses` |
| Catalogue and estimate | Customer | `GET /services?lat&lng&vehicle_type`, `POST /customer/estimates` (returns range + price snapshot id) |
| Media | Customer, Mechanic | `POST /media/upload-url` (S3 presigned PUT), `POST /jobs/:id/media` |
| Booking and jobs | Customer | `POST /customer/jobs`, `GET /customer/jobs/:id`, `POST /customer/jobs/:id/cancel`, `GET /customer/jobs?vehicle_id` (history), `POST /customer/jobs/:id/rebook`, `POST /customer/sos` |
| Quotes | Customer, Mechanic | `POST /mechanic/jobs/:id/quotes`, `POST /customer/quotes/:id/approve`, `POST /customer/quotes/:id/reject` |
| Subscription | Mechanic | `GET /mechanic/subscription` (plan, status, ends_at, can go online), `POST /mechanic/subscription/purchase` (mock: captured at once; Razorpay: returns an order), `POST /webhooks/razorpay` (later) |
| Bill | Customer | `GET /customer/jobs/:id/bill` (approved quote, amount to pay, mechanic's UPI ID) |
| Mechanic onboarding | Mechanic | `POST /mechanic/kyc/documents`, `PUT /mechanic/skills`, `PUT /mechanic/vehicle-types`, `PUT /mechanic/equipment`, `POST /mechanic/bank-account` |
| Availability and location | Mechanic | `POST /mechanic/online`, `POST /mechanic/offline`; location via socket `mechanic:location` (HTTP fallback `POST /mechanic/location`) |
| Job actions | Mechanic | `POST /mechanic/offers/:id/accept`, `/reject`, `POST /mechanic/jobs/:id/arrived`, `/start` (body: OTP), `/complete`, `/escalate`, `/payment-received` (body: cash or upi) |
| Earnings | Mechanic | `GET /mechanic/earnings?period=day/week` (sum of `final_amount` on paid jobs; all of it is the mechanic's) |
| Reviews | Customer, Mechanic | `POST /jobs/:id/review` |
| Support | Customer, Mechanic | `POST /support/tickets`, `GET /support/tickets/:id`, `POST /support/tickets/:id/messages` |
| Offers | Customer | `GET /customer/coupons`, `POST /customer/coupons/validate` |
| Admin: operations | Admin | `GET /admin/dashboard`, `GET /admin/jobs?status&zone`, `POST /admin/jobs/:id/reassign`, `/cancel`, `/escalate` |
| Admin: people | Admin | `GET /admin/customers`, `POST /admin/customers/:id/block`; `GET /admin/mechanics`, `POST /admin/mechanics/:id/kyc/approve`, `/reject`, `/suspend` |
| Admin: catalogue | Admin | CRUD `/admin/services`, `/admin/service-prices`, `/admin/surcharges`, `/admin/zones` (GeoJSON polygon) |
| Admin: subscriptions | Admin | `GET /admin/subscriptions?status`, `GET /admin/subscriptions/revenue`, `POST /admin/subscriptions/:id/extend`, `POST /admin/subscriptions/:id/refund` |
| Admin: other | Admin | `/admin/tickets`, `/admin/reviews` (flag), `/admin/coupons`, `/admin/campaigns`, `/admin/reports/*` (CSV/Excel export), `/admin/settings`, `/admin/admins` |

**Socket.io events**

| Event | Direction | Payload |
| --- | --- | --- |
| `job:offer` | server → mechanic | job summary, distance, estimated earning, `expires_at` |
| `job:offer_closed` | server → mechanic | job id (someone else accepted or it expired) |
| `job:status` | server → customer, mechanic, admin | job id, new status, timestamps |
| `job:quote` | server → customer | quote with line items |
| `mechanic:location` | mechanic → server | lat, lng, heading, speed, every 3 to 5 s while online |
| `job:mechanic_location` | server → customer, admin | lat, lng, ETA for the assigned job only |
| `admin:live_jobs` | server → admin | counts and markers for the dashboard map |

Push notifications (FCM) back up every important socket event, because the app may be closed. Offer popups for mechanics use a high-priority data message so the full-screen alert shows on Android.

## Milestones

The MVP follows the PDF's scope: three apps, 5 core services (tyre puncture, battery jumpstart, towing, fuel delivery, general breakdown), live tracking, quotes, customers paying the mechanic directly and a ₹799/month mechanic subscription, launching first in Surat. Week counts are my estimate for 2 to 3 developers and will move with team size.

_Diagram: build roadmap · 5 MVP milestones, then 2 phases (see the online doc)_

Each milestone ends with something you can demo end to end. Build the database and state machine first, because every screen in all three apps depends on them.

**Decisions**

- **First city: Surat.** Seed data needs Surat's zone polygon (or a few zones across the city), visit fees per vehicle type, and the subscription plan (₹799 / 30 days).
- **ORM: Prisma** with PostgreSQL. The SQL schema above becomes `schema.prisma`, with PostGIS columns, partial indexes and GiST indexes added in a hand-edited migration.
- **Database host: Neon.** Redis needs its own host, such as Upstash, since Neon only runs Postgres.
