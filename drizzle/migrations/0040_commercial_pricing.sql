-- Tarifs internes datés et réponse par e-mail aux demandes de devis.
CREATE TABLE IF NOT EXISTS "product_prices" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
  "amount" numeric(14,2) NOT NULL CHECK ("amount" > 0),
  "currency" text NOT NULL DEFAULT 'EUR' CHECK ("currency" IN ('EUR','TRY','USD','GBP')),
  "valid_from" date NOT NULL,
  "valid_until" date,
  "note" text,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CHECK ("valid_until" IS NULL OR "valid_until" >= "valid_from")
);
CREATE INDEX IF NOT EXISTS "product_prices_product_period_idx" ON "product_prices" ("product_id", "valid_from", "valid_until");

ALTER TABLE "quote_requests" ADD COLUMN IF NOT EXISTS "quotation_unit_price" numeric(14,2);
ALTER TABLE "quote_requests" ADD COLUMN IF NOT EXISTS "quotation_currency" text;
ALTER TABLE "quote_requests" ADD COLUMN IF NOT EXISTS "quotation_valid_until" date;
ALTER TABLE "quote_requests" ADD COLUMN IF NOT EXISTS "quotation_admin_note" text;
ALTER TABLE "quote_requests" ADD COLUMN IF NOT EXISTS "quotation_sent_at" timestamptz;
ALTER TABLE "quote_requests" ADD COLUMN IF NOT EXISTS "quotation_email_id" text;
