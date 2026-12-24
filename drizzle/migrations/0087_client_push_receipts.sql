ALTER TABLE "push_dispatches"
  ADD COLUMN "received_at" timestamptz,
  ADD COLUMN "opened_at" timestamptz;
--> statement-breakpoint
CREATE INDEX "push_dispatches_inbox_idx" ON "push_dispatches" ("recipient", "created_at");
