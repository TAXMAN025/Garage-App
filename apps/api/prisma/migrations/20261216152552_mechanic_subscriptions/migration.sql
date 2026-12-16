-- AlterTable
ALTER TABLE "mechanic_profiles" ADD COLUMN     "subscription_active_until" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "service_prices" ALTER COLUMN "commission_pct" SET DEFAULT 0;

-- CreateTable
CREATE TABLE "subscription_plans" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" BIGINT NOT NULL,
    "period_days" INTEGER NOT NULL DEFAULT 30,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mechanic_subscriptions" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "mechanic_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "price" BIGINT NOT NULL,
    "starts_at" TIMESTAMPTZ(6),
    "ends_at" TIMESTAMPTZ(6),
    "extended_by" UUID,
    "reminded_3d_at" TIMESTAMPTZ(6),
    "reminded_1d_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mechanic_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_payments" (
    "id" UUID NOT NULL DEFAULT uuid_generate_v7(),
    "subscription_id" UUID NOT NULL,
    "mechanic_id" UUID NOT NULL,
    "amount" BIGINT NOT NULL,
    "gateway" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "gateway_order_id" TEXT,
    "gateway_payment_id" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "raw_response" JSONB,
    "captured_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plans_code_key" ON "subscription_plans"("code");

-- CreateIndex
CREATE INDEX "mechanic_subscriptions_mechanic_id_created_at_idx" ON "mechanic_subscriptions"("mechanic_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "mechanic_subscriptions_status_ends_at_idx" ON "mechanic_subscriptions"("status", "ends_at");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_payments_gateway_payment_id_key" ON "subscription_payments"("gateway_payment_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_payments_idempotency_key_key" ON "subscription_payments"("idempotency_key");

-- CreateIndex
CREATE INDEX "subscription_payments_mechanic_id_created_at_idx" ON "subscription_payments"("mechanic_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "mechanic_subscriptions" ADD CONSTRAINT "mechanic_subscriptions_mechanic_id_fkey" FOREIGN KEY ("mechanic_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mechanic_subscriptions" ADD CONSTRAINT "mechanic_subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mechanic_subscriptions" ADD CONSTRAINT "mechanic_subscriptions_extended_by_fkey" FOREIGN KEY ("extended_by") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_subscription_id_fkey" FOREIGN KEY ("subscription_id") REFERENCES "mechanic_subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_mechanic_id_fkey" FOREIGN KEY ("mechanic_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------------------------------
-- Hand-written: CHECK constraints, partial index, the monthly plan, no commission
-- ---------------------------------------------------------------------------------------------------
ALTER TABLE "subscription_plans" ADD CONSTRAINT "subscription_plans_price_check" CHECK (price > 0);
ALTER TABLE "subscription_plans" ADD CONSTRAINT "subscription_plans_period_check" CHECK (period_days > 0);
ALTER TABLE "mechanic_subscriptions" ADD CONSTRAINT "mechanic_subscriptions_status_check"
  CHECK (status IN ('pending_payment', 'paid_awaiting_kyc', 'active', 'expired', 'refunded'));
ALTER TABLE "mechanic_subscriptions" ADD CONSTRAINT "mechanic_subscriptions_period_check"
  CHECK ((starts_at IS NULL AND ends_at IS NULL) OR (starts_at IS NOT NULL AND ends_at > starts_at));
ALTER TABLE "mechanic_subscriptions" ADD CONSTRAINT "mechanic_subscriptions_active_dates_check"
  CHECK (status NOT IN ('active', 'expired') OR ends_at IS NOT NULL);
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_gateway_check"
  CHECK (gateway IN ('mock', 'razorpay'));
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_status_check"
  CHECK (status IN ('created', 'captured', 'failed', 'refunded'));
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_amount_check" CHECK (amount > 0);

-- At most one subscription waiting for payment or for KYC per mechanic.
CREATE UNIQUE INDEX "one_open_subscription" ON "mechanic_subscriptions" ("mechanic_id")
  WHERE status IN ('pending_payment', 'paid_awaiting_kyc');

INSERT INTO "subscription_plans" ("code", "name", "price", "period_days")
VALUES ('monthly', 'Garage Pro monthly', 79900, 30)
ON CONFLICT ("code") DO NOTHING;

UPDATE "service_prices" SET "commission_pct" = 0;
