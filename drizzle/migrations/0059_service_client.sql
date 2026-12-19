CREATE TABLE "order_support" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "item_id" uuid NOT NULL REFERENCES "order_items"("id") ON DELETE CASCADE,
  "kind" text NOT NULL CHECK ("kind" IN ('private','return')),
  "quantity" integer,
  "message" text NOT NULL,
  "status" text NOT NULL DEFAULT 'new',
  "reply" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "support_item_idx" ON "order_support" ("item_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "support_active_return" ON "order_support" ("item_id") WHERE "kind"='return' AND "status" IN ('new','processing','approved');
