-- Parcours commercial B2B unifié (#158/#159/#160/#162).
-- Migration strictement additive : aucune table ni ligne existante n'est
-- modifiée ou supprimée. Les historiques (quote_requests, customer_orders,
-- orders) restent en place et sont rattachés par les colonnes legacy_*.
CREATE TABLE IF NOT EXISTS "commercial_dossiers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "reference" text NOT NULL,
  "customer_name" text NOT NULL,
  "customer_email" text NOT NULL,
  "customer_company" text,
  "customer_phone" text,
  "customer_address" text,
  "customer_country" text,
  "customer_tax_id" text,
  "customer_tax_office" text,
  "locale" text NOT NULL DEFAULT 'fr',
  "currency" text NOT NULL DEFAULT 'EUR',
  "status" text NOT NULL DEFAULT 'open',
  "customer_message" text,
  "internal_note" text,
  "legacy_quote_request_id" uuid,
  "legacy_customer_order_id" uuid,
  "legacy_order_id" uuid,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_dossiers_reference_uq" ON "commercial_dossiers" ("reference");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_dossiers_email_idx" ON "commercial_dossiers" ("customer_email");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_dossiers_status_idx" ON "commercial_dossiers" ("status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_dossiers_created_idx" ON "commercial_dossiers" ("created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_dossiers_legacy_quote_uq" ON "commercial_dossiers" ("legacy_quote_request_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_dossiers_legacy_customer_order_uq" ON "commercial_dossiers" ("legacy_customer_order_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_dossier_lines" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "dossier_id" uuid NOT NULL REFERENCES "commercial_dossiers"("id") ON DELETE CASCADE,
  "position" integer NOT NULL DEFAULT 0,
  "product_code" text NOT NULL,
  "product_name" text NOT NULL,
  "quantity" integer NOT NULL DEFAULT 1,
  "internal_unit_cost" numeric(14, 2),
  "fulfillment_path" text NOT NULL DEFAULT 'stock',
  "promised_quantity" integer,
  "target_date" date,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_dossier_lines_dossier_idx" ON "commercial_dossier_lines" ("dossier_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_dossier_lines_pos_uq" ON "commercial_dossier_lines" ("dossier_id", "position");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_offers" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "dossier_id" uuid NOT NULL REFERENCES "commercial_dossiers"("id") ON DELETE CASCADE,
  "revision" integer NOT NULL DEFAULT 1,
  "number" text NOT NULL,
  "status" text NOT NULL DEFAULT 'draft',
  "currency" text NOT NULL DEFAULT 'EUR',
  "subtotal" numeric(14, 2) NOT NULL DEFAULT '0',
  "shipping_amount" numeric(14, 2),
  "tax_amount" numeric(14, 2),
  "total" numeric(14, 2) NOT NULL DEFAULT '0',
  "valid_until" date,
  "customer_message" text,
  "internal_note" text,
  "pdf_base64" text,
  "token_hash" text,
  "token_expires_at" timestamptz,
  "sent_at" timestamptz,
  "sent_to" text,
  "delivery_status" text,
  "delivery_detail" text,
  "message_id" text,
  "accepted_at" timestamptz,
  "accepted_by" text,
  "accepted_ip" text,
  "declined_at" timestamptz,
  "declined_reason" text,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_offers_dossier_rev_uq" ON "commercial_offers" ("dossier_id", "revision");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_offers_number_uq" ON "commercial_offers" ("number");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_offers_token_uq" ON "commercial_offers" ("token_hash");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_offers_dossier_idx" ON "commercial_offers" ("dossier_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_offers_status_idx" ON "commercial_offers" ("status");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_offer_lines" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "offer_id" uuid NOT NULL REFERENCES "commercial_offers"("id") ON DELETE CASCADE,
  "position" integer NOT NULL DEFAULT 0,
  "product_code" text NOT NULL,
  "product_name" text NOT NULL,
  "quantity" integer NOT NULL DEFAULT 1,
  "unit_price" numeric(14, 2) NOT NULL,
  "line_total" numeric(14, 2) NOT NULL,
  "fulfillment_path" text NOT NULL DEFAULT 'stock',
  "promised_quantity" integer,
  "target_date" date
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_offer_lines_offer_idx" ON "commercial_offer_lines" ("offer_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_offer_lines_pos_uq" ON "commercial_offer_lines" ("offer_id", "position");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "dossier_id" uuid NOT NULL REFERENCES "commercial_dossiers"("id") ON DELETE RESTRICT,
  "offer_id" uuid NOT NULL REFERENCES "commercial_offers"("id") ON DELETE RESTRICT,
  "reference" text NOT NULL,
  "status" text NOT NULL DEFAULT 'confirmed',
  "currency" text NOT NULL DEFAULT 'EUR',
  "total" numeric(14, 2) NOT NULL DEFAULT '0',
  "idempotency_key" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_orders_offer_uq" ON "commercial_orders" ("offer_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_orders_reference_uq" ON "commercial_orders" ("reference");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_orders_idem_uq" ON "commercial_orders" ("idempotency_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_orders_dossier_idx" ON "commercial_orders" ("dossier_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_orders_status_idx" ON "commercial_orders" ("status");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_order_lines" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "commercial_orders"("id") ON DELETE CASCADE,
  "offer_line_id" uuid REFERENCES "commercial_offer_lines"("id") ON DELETE SET NULL,
  "position" integer NOT NULL DEFAULT 0,
  "product_code" text NOT NULL,
  "product_name" text NOT NULL,
  "quantity" integer NOT NULL DEFAULT 1,
  "unit_price" numeric(14, 2) NOT NULL,
  "fulfillment_path" text NOT NULL DEFAULT 'stock',
  "status" text NOT NULL DEFAULT 'pending',
  "shipped_quantity" integer NOT NULL DEFAULT 0,
  "delivered_quantity" integer NOT NULL DEFAULT 0,
  "target_date" date,
  "actual_date" date,
  "owner" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_order_lines_order_idx" ON "commercial_order_lines" ("order_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "commercial_order_lines_pos_uq" ON "commercial_order_lines" ("order_id", "position");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_order_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "commercial_orders"("id") ON DELETE CASCADE,
  "line_id" uuid REFERENCES "commercial_order_lines"("id") ON DELETE SET NULL,
  "type" text NOT NULL,
  "status" text,
  "note" text,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "actor_email" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_order_events_order_idx" ON "commercial_order_events" ("order_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_order_events_line_idx" ON "commercial_order_events" ("line_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_shipments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "commercial_orders"("id") ON DELETE CASCADE,
  "carrier" text,
  "tracking_number" text,
  "shipped_at" timestamptz,
  "delivered_at" timestamptz,
  "proof_reference" text,
  "status" text NOT NULL DEFAULT 'prepared',
  "note" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_shipments_order_idx" ON "commercial_shipments" ("order_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_shipments_tracking_idx" ON "commercial_shipments" ("tracking_number");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_date_changes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "commercial_orders"("id") ON DELETE CASCADE,
  "line_id" uuid REFERENCES "commercial_order_lines"("id") ON DELETE SET NULL,
  "previous_date" date,
  "new_date" date,
  "reason_internal" text,
  "customer_message" text,
  "locale" text NOT NULL DEFAULT 'fr',
  "notified_at" timestamptz,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_date_changes_order_idx" ON "commercial_date_changes" ("order_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "commercial_notifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "dossier_id" uuid REFERENCES "commercial_dossiers"("id") ON DELETE CASCADE,
  "order_id" uuid REFERENCES "commercial_orders"("id") ON DELETE CASCADE,
  "channel" text NOT NULL DEFAULT 'email',
  "recipient" text,
  "template" text NOT NULL,
  "locale" text NOT NULL DEFAULT 'fr',
  "status" text NOT NULL,
  "detail" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_notifications_dossier_idx" ON "commercial_notifications" ("dossier_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_notifications_order_idx" ON "commercial_notifications" ("order_id");
