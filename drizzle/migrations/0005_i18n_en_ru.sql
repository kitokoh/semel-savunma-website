-- ── Multilingue : colonnes EN / RU du catalogue produits ─────────────────────
-- Le catalogue passe de TR/FR/AR à TR/FR/EN/AR/RU. Les colonnes EN et RU sont
-- nullables : une valeur absente retombe sur l'anglais puis le turc côté client
-- (voir pickLocalized), donc aucune donnée existante n'est perdue.
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "name_en" text;
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "name_ru" text;
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "spec_en" text;
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "spec_ru" text;
