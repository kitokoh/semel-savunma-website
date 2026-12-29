-- Décision client par ligne sur une offre versionnée (#158/#159/#160).
-- Migration strictement additive : aucune table ni ligne existante n'est
-- modifiée ou supprimée. Les lignes déjà présentes restent « pending » et
-- l'acceptation d'une offre sans décision par ligne accepte toutes ses lignes.
ALTER TABLE "commercial_offer_lines" ADD COLUMN IF NOT EXISTS "decision" text NOT NULL DEFAULT 'pending';
--> statement-breakpoint
ALTER TABLE "commercial_offer_lines" ADD COLUMN IF NOT EXISTS "decided_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "commercial_offer_lines" ADD COLUMN IF NOT EXISTS "decision_reason" text;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_offer_lines_decision_idx" ON "commercial_offer_lines" ("offer_id", "decision");
