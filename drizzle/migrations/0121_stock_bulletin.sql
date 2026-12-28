-- Bulletin de stock opt-in (issue #185) : consentements, planification et
-- historique des envois. Additif uniquement : aucune table existante modifiée.
CREATE TABLE IF NOT EXISTS "stock_bulletin_opt_ins" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email" text NOT NULL,
  "locale" text NOT NULL DEFAULT 'fr',
  "consent_at" timestamptz NOT NULL,
  "consent_source" text NOT NULL,
  "unsubscribed_at" timestamptz,
  "excluded" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "stock_bulletin_opt_ins_email_uq"
  ON "stock_bulletin_opt_ins" (lower("email"));

CREATE INDEX IF NOT EXISTS "stock_bulletin_opt_ins_active_idx"
  ON "stock_bulletin_opt_ins" ("excluded", "unsubscribed_at");

CREATE TABLE IF NOT EXISTS "stock_bulletin_schedules" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "frequency" text NOT NULL DEFAULT 'weekly',
  "weekday" integer,
  "day_of_month" integer,
  "hour_utc" integer NOT NULL DEFAULT 8,
  "categories" text[] NOT NULL DEFAULT ARRAY[]::text[],
  "references" text[] NOT NULL DEFAULT ARRAY[]::text[],
  "show_quantities" boolean NOT NULL DEFAULT true,
  "enabled" boolean NOT NULL DEFAULT false,
  "next_run_at" timestamptz,
  "last_run_at" timestamptz,
  "last_slot_key" text,
  "last_error" text,
  "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "stock_bulletin_schedules_due_idx"
  ON "stock_bulletin_schedules" ("enabled", "next_run_at");

CREATE TABLE IF NOT EXISTS "stock_bulletin_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slot_key" text NOT NULL,
  "generated_at" timestamptz NOT NULL,
  "subject" text NOT NULL,
  "body" text NOT NULL,
  "audience" integer NOT NULL DEFAULT 0,
  "sent" integer NOT NULL DEFAULT 0,
  "failed" integer NOT NULL DEFAULT 0,
  "trigger" text NOT NULL DEFAULT 'manual',
  "status" text NOT NULL DEFAULT 'sent',
  "error" text,
  "cancelled_at" timestamptz,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "stock_bulletin_runs_slot_uq"
  ON "stock_bulletin_runs" ("slot_key");

CREATE INDEX IF NOT EXISTS "stock_bulletin_runs_created_idx"
  ON "stock_bulletin_runs" ("created_at" DESC);
