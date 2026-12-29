-- DATA-SAFETY-REVIEWED: Colonnes additives uniquement, aucune ligne existante n'est modifiee. catalogue_labels.width_mm / height_mm : dimensions personnalisees de l'etiquette (#149), NULL = gabarit du modele. Sauvegarde pg_dump avant deploiement. Retour arriere : ALTER TABLE "catalogue_labels" DROP COLUMN "width_mm", DROP COLUMN "height_mm".
ALTER TABLE "catalogue_labels" ADD COLUMN IF NOT EXISTS "width_mm" integer;
-->> statement-breakpoint
ALTER TABLE "catalogue_labels" ADD COLUMN IF NOT EXISTS "height_mm" integer;
-->> statement-breakpoint
ALTER TABLE "catalogue_labels" DROP CONSTRAINT IF EXISTS "catalogue_labels_size_check";
-->> statement-breakpoint
ALTER TABLE "catalogue_labels" ADD CONSTRAINT "catalogue_labels_size_check" CHECK (("width_mm" IS NULL OR ("width_mm" >= 20 AND "width_mm" <= 300)) AND ("height_mm" IS NULL OR ("height_mm" >= 20 AND "height_mm" <= 300)));
