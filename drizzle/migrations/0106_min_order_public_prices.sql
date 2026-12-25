-- DATA-SAFETY-REVIEWED: Colonnes additives uniquement, aucune ligne existante n'est modifiee. products.min_order_qty (defaut 1 = pas de minimum ; 1 = echantillon/numune accepte), product_prices.public_visible (defaut false = prix prive, jamais affiche au public) et product_prices.sample_amount (prix echantillon/numune optionnel quand la quantite 1 est sous le minimum). Sauvegarde pg_dump avant deploiement. Retour arriere : ALTER TABLE ... DROP COLUMN des trois colonnes ajoutees.

ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "min_order_qty" integer NOT NULL DEFAULT 1;

--> statement-breakpoint

ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "products_min_order_qty_check";

--> statement-breakpoint

ALTER TABLE "products" ADD CONSTRAINT "products_min_order_qty_check" CHECK ("min_order_qty" >= 1);

--> statement-breakpoint

ALTER TABLE "product_prices" ADD COLUMN IF NOT EXISTS "public_visible" boolean NOT NULL DEFAULT false;

--> statement-breakpoint

ALTER TABLE "product_prices" ADD COLUMN IF NOT EXISTS "sample_amount" numeric(14, 2);

--> statement-breakpoint

ALTER TABLE "product_prices" DROP CONSTRAINT IF EXISTS "product_prices_sample_amount_check";

--> statement-breakpoint

ALTER TABLE "product_prices" ADD CONSTRAINT "product_prices_sample_amount_check" CHECK ("sample_amount" IS NULL OR "sample_amount" > 0);
