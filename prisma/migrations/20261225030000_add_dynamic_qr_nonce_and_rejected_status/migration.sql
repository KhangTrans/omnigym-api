-- AlterEnum
ALTER TYPE "checkin_status_enum" ADD VALUE IF NOT EXISTS 'REJECTED';

-- AlterTable
ALTER TABLE "check_in_logs" ADD COLUMN IF NOT EXISTS "qr_nonce" VARCHAR(64);
ALTER TABLE "check_in_logs" ADD COLUMN IF NOT EXISTS "notes" VARCHAR(500);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "check_in_logs_qr_nonce_key" ON "check_in_logs"("qr_nonce");

-- CreateTable
CREATE TABLE IF NOT EXISTS "check_in_challenges" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "cus_id" UUID NOT NULL,
    "staff_id" UUID,
    "gate_id" VARCHAR(64),
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "responded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "check_in_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_checkin_challenge_cus_status" ON "check_in_challenges"("cus_id", "status");
