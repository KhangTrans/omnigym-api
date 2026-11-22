-- Existing check-in records remain NULL and require manual reconciliation.
ALTER TABLE "check_in_logs"
  ADD COLUMN "cpkg_id" UUID;

ALTER TABLE "check_in_logs"
  ADD CONSTRAINT "fk_check_in_logs_cpkg_id"
  FOREIGN KEY ("cpkg_id") REFERENCES "customer_packages"("cpkg_id")
  ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX "idx_checkin_cpkg" ON "check_in_logs"("cpkg_id");
