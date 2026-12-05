CREATE TABLE "product_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name_tr" text NOT NULL,
	"name_fr" text NOT NULL,
	"name_ar" text NOT NULL,
	"image_key" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "part_number" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "stock_code" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "category_slugs" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "product_categories_slug_uq" ON "product_categories" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "product_categories_order_idx" ON "product_categories" USING btree ("sort_order");--> statement-breakpoint
CREATE INDEX "products_nsn_idx" ON "products" USING btree ("nsn");