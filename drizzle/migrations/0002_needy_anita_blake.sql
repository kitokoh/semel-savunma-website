CREATE TABLE "content_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"locale" text NOT NULL,
	"value" text NOT NULL,
	"section" text DEFAULT 'general' NOT NULL,
	"page_slug" text DEFAULT 'home' NOT NULL,
	"label" text,
	"kind" text DEFAULT 'text' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid
);
--> statement-breakpoint
CREATE TABLE "content_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"key" text,
	"locale" text,
	"before" text,
	"after" text,
	"action" text DEFAULT 'update' NOT NULL,
	"user_id" uuid,
	"user_email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"storage_key" text NOT NULL,
	"url" text NOT NULL,
	"filename" text NOT NULL,
	"content_type" text,
	"size" bigint,
	"width" integer,
	"height" integer,
	"alt_fr" text,
	"alt_en" text,
	"alt_ar" text,
	"alt_tr" text,
	"alt_ru" text,
	"alt_uk" text,
	"folder" text DEFAULT 'general' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"uploaded_by" uuid
);
--> statement-breakpoint
CREATE TABLE "site_pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"path" text NOT NULL,
	"title_fr" text NOT NULL,
	"title_en" text,
	"title_ar" text,
	"title_tr" text,
	"title_ru" text,
	"title_uk" text,
	"seo_title_fr" text,
	"seo_title_en" text,
	"seo_title_ar" text,
	"seo_title_tr" text,
	"seo_title_ru" text,
	"seo_title_uk" text,
	"seo_desc_fr" text,
	"seo_desc_en" text,
	"seo_desc_ar" text,
	"seo_desc_tr" text,
	"seo_desc_ru" text,
	"seo_desc_uk" text,
	"system" boolean DEFAULT true NOT NULL,
	"published" boolean DEFAULT true NOT NULL,
	"in_nav" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"label" text,
	"group" text DEFAULT 'general' NOT NULL,
	"kind" text DEFAULT 'text' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "content_entries" ADD CONSTRAINT "content_entries_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_revisions" ADD CONSTRAINT "content_revisions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "content_entries_key_locale_uq" ON "content_entries" USING btree ("key","locale");--> statement-breakpoint
CREATE INDEX "content_entries_page_idx" ON "content_entries" USING btree ("page_slug");--> statement-breakpoint
CREATE INDEX "content_entries_section_idx" ON "content_entries" USING btree ("section");--> statement-breakpoint
CREATE INDEX "content_revisions_entity_idx" ON "content_revisions" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "content_revisions_created_idx" ON "content_revisions" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "media_storage_key_uq" ON "media" USING btree ("storage_key");--> statement-breakpoint
CREATE INDEX "media_folder_idx" ON "media" USING btree ("folder");--> statement-breakpoint
CREATE UNIQUE INDEX "site_pages_slug_uq" ON "site_pages" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "site_pages_order_idx" ON "site_pages" USING btree ("sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "site_settings_key_uq" ON "site_settings" USING btree ("key");