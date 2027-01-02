ALTER TABLE "stock_bulletin_schedules" ADD COLUMN "campaign_id" uuid;
--> statement-breakpoint
CREATE TABLE "scheduled_greetings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "owner_id" uuid NOT NULL REFERENCES "users"("id"),
  "campaign" text NOT NULL,
  "mode" text NOT NULL CHECK ("mode" IN ('local','vds')),
  "due_at" timestamptz NOT NULL,
  "status" text NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending','running','cancelled','sent','failed','expired','uncertain')),
  "payload" jsonb,
  "audience_count" integer NOT NULL CHECK ("audience_count" > 0),
  "sent" integer NOT NULL DEFAULT 0,
  "skipped" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "scheduled_greetings_due_idx" ON "scheduled_greetings" ("mode","status","due_at");
