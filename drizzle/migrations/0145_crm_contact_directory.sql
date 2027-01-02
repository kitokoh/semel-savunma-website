CREATE TABLE "crm_organizations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text NOT NULL,
  "customer_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX "crm_organizations_name_uq" ON "crm_organizations" (lower(btrim("name")));
--> statement-breakpoint
CREATE UNIQUE INDEX "crm_organizations_customer_uq" ON "crm_organizations" ("customer_id");
--> statement-breakpoint
CREATE TABLE "crm_directory" (
  "email" text PRIMARY KEY,
  "name" text,
  "organization_id" uuid REFERENCES "crm_organizations"("id") ON DELETE SET NULL,
  "phones" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "whatsapps" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "crm_directory_organization_idx" ON "crm_directory" ("organization_id");
