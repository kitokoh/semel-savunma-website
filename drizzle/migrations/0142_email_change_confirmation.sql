-- Preserve prior requests. Legacy links have no verified source address.
ALTER TABLE "email_change_requests" ADD COLUMN "previous_email" text,
  ADD COLUMN "confirmation_id" uuid;
--> statement-breakpoint
CREATE UNIQUE INDEX "email_change_pending_target_uq" ON "email_change_requests" ("target_email")
  WHERE used_at IS NULL AND cancelled_at IS NULL AND previous_email IS NOT NULL;
--> statement-breakpoint
DROP INDEX "email_change_requests_target_uq";
