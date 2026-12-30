-- Programme partenaire distributeur (#165, lot P).
-- Migration strictement additive : aucune table, colonne ni ligne existante
-- n'est modifiée ou supprimée. Le statut commercial est une proposition
-- acceptée explicitement ; il ne touche ni users.role ni inventory_access.
CREATE TABLE IF NOT EXISTS "distributor_program_settings" (
  "id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
  "threshold" integer NOT NULL DEFAULT 3,
  "period_days" integer NOT NULL DEFAULT 365,
  "benefits_approved" boolean NOT NULL DEFAULT false,
  "approved_rule_at" timestamptz,
  "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "distributor_program_settings_threshold_ck" CHECK ("threshold" BETWEEN 1 AND 50),
  CONSTRAINT "distributor_program_settings_period_ck" CHECK ("period_days" BETWEEN 30 AND 1095)
);
--> statement-breakpoint
INSERT INTO "distributor_program_settings" ("id", "threshold", "period_days", "benefits_approved")
VALUES (1, 3, 365, false)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "distributor_proposals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "customer_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "customer_email" text NOT NULL,
  "zone_code" text NOT NULL,
  "zone_label" text NOT NULL,
  "exclusive" boolean NOT NULL DEFAULT false,
  "terms_version" text NOT NULL,
  "duration_days" integer NOT NULL,
  "commitment" text NOT NULL,
  "benefits" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "state" text NOT NULL DEFAULT 'proposed',
  "issued_at" timestamptz NOT NULL DEFAULT now(),
  "issued_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "valid_until" timestamptz NOT NULL,
  "decided_at" timestamptz,
  "decided_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "decision_note" text,
  "revoked_at" timestamptz,
  "revoked_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "revoked_reason" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "distributor_proposals_state_ck" CHECK ("state" IN ('proposed','accepted','declined','expired','revoked')),
  CONSTRAINT "distributor_proposals_duration_ck" CHECK ("duration_days" BETWEEN 1 AND 3650)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "distributor_proposals_customer_idx" ON "distributor_proposals" ("customer_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "distributor_proposals_zone_idx" ON "distributor_proposals" ("zone_code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "distributor_proposals_state_idx" ON "distributor_proposals" ("state");
--> statement-breakpoint
-- Un seul titulaire exclusif actif par zone : la base refuse la seconde
-- acceptation concurrente, même si le contrôle applicatif a été contourné.
CREATE UNIQUE INDEX IF NOT EXISTS "distributor_proposals_zone_exclusive_uq"
  ON "distributor_proposals" ("zone_code")
  WHERE "exclusive" AND "state" = 'accepted';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "distributor_proposal_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "proposal_id" uuid NOT NULL REFERENCES "distributor_proposals"("id") ON DELETE CASCADE,
  "action" text NOT NULL,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "actor_role" text NOT NULL DEFAULT 'admin',
  "terms_version" text NOT NULL,
  "detail" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "distributor_proposal_events_action_ck" CHECK ("action" IN ('issued','accepted','declined','expired','revoked'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "distributor_proposal_events_proposal_idx" ON "distributor_proposal_events" ("proposal_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "distributor_proposal_events_created_idx" ON "distributor_proposal_events" ("created_at");
