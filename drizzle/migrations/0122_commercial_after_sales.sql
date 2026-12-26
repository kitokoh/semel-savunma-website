-- Après-vente rattachée à la ligne de commande (#85). Additive uniquement.
CREATE TABLE IF NOT EXISTS "commercial_after_sales" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "commercial_orders"("id") ON DELETE CASCADE,
  "line_id" uuid REFERENCES "commercial_order_lines"("id") ON DELETE SET NULL,
  "kind" text NOT NULL DEFAULT 'return',
  "message" text,
  "attachment_reference" text,
  "status" text NOT NULL DEFAULT 'open',
  "resolution" text,
  "closed_at" timestamptz,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_after_sales_order_idx" ON "commercial_after_sales" ("order_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_after_sales_line_idx" ON "commercial_after_sales" ("line_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "commercial_after_sales_status_idx" ON "commercial_after_sales" ("status");
