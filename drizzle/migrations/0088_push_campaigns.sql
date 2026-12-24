ALTER TABLE "push_dispatches"
  ADD COLUMN "campaign_id" uuid,
  ADD COLUMN "scheduled_at" timestamptz;
--> statement-breakpoint
CREATE INDEX "push_dispatches_due_idx" ON "push_dispatches" ("status", "scheduled_at");
--> statement-breakpoint
CREATE UNIQUE INDEX "push_campaign_recipient_idx" ON "push_dispatches" ("campaign_id", "recipient");
