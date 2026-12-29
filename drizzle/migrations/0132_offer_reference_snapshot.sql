-- Optional catalogue identifiers captured with each new offer draft.
-- Do not reconstruct missing identifiers for already-issued documents.
ALTER TABLE "commercial_offer_lines"
  ADD COLUMN IF NOT EXISTS "nsn" text,
  ADD COLUMN IF NOT EXISTS "part_number" text;
