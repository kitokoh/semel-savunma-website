CREATE TABLE "customer_order_packing_lists" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "customer_orders"("id") ON DELETE RESTRICT,
  "number" text NOT NULL,
  "partner_type" text NOT NULL DEFAULT 'forwarder',
  "partner_name" text NOT NULL,
  "partner_email" text,
  "partner_contact" text,
  "partner_address" text,
  "tracking_number" text,
  "incoterm" text,
  "packages" integer NOT NULL DEFAULT 1,
  "gross_weight_kg" numeric(12, 2),
  "net_weight_kg" numeric(12, 2),
  "notes" text,
  "status" text NOT NULL DEFAULT 'draft',
  "sent_at" timestamptz,
  "sent_to" text,
  "delivery_status" text,
  "delivery_detail" text,
  "message_id" text,
  "pdf_base64" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "customer_order_packing_lists_order_idx" ON "customer_order_packing_lists" ("order_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "customer_order_packing_lists_number_uq" ON "customer_order_packing_lists" ("number");
