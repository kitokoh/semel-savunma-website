-- DATA-SAFETY-REVIEWED: Colonne additive uniquement, aucune ligne existante n'est modifiee. product_prices.min_qty (quantite minimale facultative par ligne de prix, NULL = reprise du minimum produit). Sauvegarde pg_dump avant deploiement. Retour arriere : ALTER TABLE "product_prices" DROP COLUMN "min_qty".
ALTER TABLE "product_prices" ADD COLUMN IF NOT EXISTS "min_qty" integer;

ALTER TABLE "product_prices" DROP CONSTRAINT IF EXISTS "product_prices_min_qty_check";
-->> statement-breakpoint
ALTER TABLE "product_prices" ADD CONSTRAINT "product_prices_min_qty_check" CHECK ("min_qty" IS NULL OR "min_qty" > 0);
