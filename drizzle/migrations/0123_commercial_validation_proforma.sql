-- Validation par rôle habilité (#81) et proforma distincte de la facture
-- fiscale (#81/#85). Additive uniquement.
ALTER TABLE "commercial_offers" ADD COLUMN IF NOT EXISTS "validated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE "commercial_offers" ADD COLUMN IF NOT EXISTS "validated_at" timestamptz;
--> statement-breakpoint
ALTER TABLE "commercial_offers" ADD COLUMN IF NOT EXISTS "validation_note" text;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_proformas" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "commercial_orders"("id") ON DELETE CASCADE,
  "number" text NOT NULL,
  "currency" text NOT NULL DEFAULT 'EUR',
  "subtotal" numeric(14, 2) NOT NULL DEFAULT '0',
  "shipping_amount" numeric(14, 2),
  "tax_amount" numeric(14, 2),
  "total" numeric(14, 2) NOT NULL DEFAULT '0',
  "delivery_terms" text,
  "valid_until" date,
  "pdf_base64" text,
  "issued_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "issued_at" timestamptz NOT NULL DEFAULT now(),
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_proformas_number_uq" ON "commercial_proformas" ("number");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_proformas_order_idx" ON "commercial_proformas" ("order_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_shipment_lines" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "shipment_id" uuid NOT NULL REFERENCES "commercial_shipments"("id") ON DELETE CASCADE,
  "order_line_id" uuid NOT NULL REFERENCES "commercial_order_lines"("id") ON DELETE CASCADE,
  "quantity" integer NOT NULL DEFAULT 1,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_shipment_lines_shipment_idx" ON "commercial_shipment_lines" ("shipment_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_shipment_lines_line_idx" ON "commercial_shipment_lines" ("order_line_id");
