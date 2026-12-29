-- Release control: maintenance switch, explicit deployment decisions and their
-- audit trail. Additive only: no existing table or row is modified.
CREATE TABLE IF NOT EXISTS "production_release_control" (
  "id" integer PRIMARY KEY,
  "maintenance" boolean NOT NULL DEFAULT false,
  "maintenance_message" text,
  "maintenance_until" timestamptz,
  "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

INSERT INTO "production_release_control" ("id", "maintenance")
VALUES (1, false)
ON CONFLICT ("id") DO NOTHING;

CREATE TABLE IF NOT EXISTS "production_release_decisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "action" text NOT NULL,
  "tag" text,
  "commit_sha" text,
  "status" text NOT NULL DEFAULT 'requested',
  "detail" text,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "actor_email" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "finished_at" timestamptz
);

CREATE INDEX IF NOT EXISTS "production_release_decisions_created_idx"
  ON "production_release_decisions" ("created_at" DESC);

-- At most one deployment or rollback may be in flight at a time.
CREATE UNIQUE INDEX IF NOT EXISTS "production_release_decisions_single_active_idx"
  ON "production_release_decisions" ("action")
  WHERE "status" IN ('requested', 'running');
