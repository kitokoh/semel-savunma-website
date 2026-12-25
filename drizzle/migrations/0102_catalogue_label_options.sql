-- Champs optionnels d'étiquette (lot, série, emplacement, code-barres, QR) et marge.
-- Migration additive uniquement : aucune donnée existante n'est modifiée.
ALTER TABLE "catalogue_labels" ADD COLUMN IF NOT EXISTS "lot" text;
ALTER TABLE "catalogue_labels" ADD COLUMN IF NOT EXISTS "serial" text;
ALTER TABLE "catalogue_labels" ADD COLUMN IF NOT EXISTS "location" text;
ALTER TABLE "catalogue_labels" ADD COLUMN IF NOT EXISTS "barcode" text;
ALTER TABLE "catalogue_labels" ADD COLUMN IF NOT EXISTS "qr" text;
ALTER TABLE "catalogue_labels" ADD COLUMN IF NOT EXISTS "margin_mm" integer;
