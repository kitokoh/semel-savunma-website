CREATE TABLE "customer_orders" (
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
  "items" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "status" text NOT NULL DEFAULT 'received',
  "note" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX "customer_orders_reference_uq" ON "customer_orders" ("reference");
--> statement-breakpoint
CREATE INDEX "customer_orders_status_idx" ON "customer_orders" ("status");
--> statement-breakpoint
CREATE INDEX "customer_orders_email_idx" ON "customer_orders" ("customer_email");
--> statement-breakpoint
CREATE INDEX "customer_orders_created_idx" ON "customer_orders" ("created_at");
--> statement-breakpoint
CREATE TABLE "customer_order_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "customer_orders"("id") ON DELETE CASCADE,
  "kind" text NOT NULL,
  "number" text NOT NULL,
  "token_hash" text,
  "token_expires_at" timestamptz,
  "amount" numeric(14, 2),
  "currency" text,
  "valid_until" date,
  "sent_at" timestamptz,
  "sent_to" text,
  "delivery_status" text,
  "delivery_detail" text,
  "message_id" text,
  "accepted_at" timestamptz,
  "accepted_by" text,
  "accepted_ip" text,
  "signed_at" timestamptz,
  "signed_name" text,
  "signed_ip" text,
  "provider_uuid" text,
  "provider_status" text,
  "provider_error" text,
  "issued_at" timestamptz,
  "pdf_base64" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "customer_order_documents_order_idx" ON "customer_order_documents" ("order_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "customer_order_documents_token_uq" ON "customer_order_documents" ("token_hash");
--> statement-breakpoint
CREATE INDEX "customer_order_documents_kind_idx" ON "customer_order_documents" ("kind");
