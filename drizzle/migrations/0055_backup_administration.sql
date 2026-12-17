CREATE TABLE "production_backup_control" (
  "id" integer PRIMARY KEY CHECK ("id" = 1),
  "enabled" boolean NOT NULL DEFAULT false,
  "ready" boolean NOT NULL DEFAULT false,
  "checked_at" timestamptz
);
--> statement-breakpoint
INSERT INTO "production_backup_control" ("id") VALUES (1);
--> statement-breakpoint
CREATE TABLE "production_backup_activity" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "status" text NOT NULL CHECK ("status" IN ('running','success','failed','skipped','enabled','disabled')),
  "reason" text CHECK ("reason" IN ('setup','paused','external_media','budget','run_failed')),
  "started_at" timestamptz NOT NULL DEFAULT now(),
  "finished_at" timestamptz
);
--> statement-breakpoint
CREATE INDEX "production_backup_activity_started_idx" ON "production_backup_activity" ("started_at" DESC);
