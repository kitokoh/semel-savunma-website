-- Supports de communication : documents PDF privés, classés et recherchables par l'administration.
CREATE TABLE IF NOT EXISTS "communication_supports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "title" text NOT NULL,
  "category" text NOT NULL DEFAULT 'Général',
  "filename" text NOT NULL,
  "size" integer NOT NULL,
  "pdf_base64" text NOT NULL,
  "uploaded_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "communication_supports_category_idx" ON "communication_supports" ("category");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "communication_supports_created_idx" ON "communication_supports" ("created_at");
