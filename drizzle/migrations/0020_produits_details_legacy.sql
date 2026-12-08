-- Détails des fiches publiées sur le site d'origine : références alternatives
-- et tableau technique (FSG, NIIN, INC…), absents des migrations de catalogue.
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "alternates" text[] DEFAULT '{}'::text[] NOT NULL;
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "attributes" jsonb;
