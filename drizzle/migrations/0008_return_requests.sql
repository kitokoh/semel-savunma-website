-- Demandes d'annulation / retour / panne (formulaire /iade-ve-iptal-formu
-- du site d'origine : e-mail + numéro de commande).
CREATE TABLE IF NOT EXISTS "return_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "order_reference" text NOT NULL,
  "kind" text DEFAULT 'iade' NOT NULL,
  "message" text,
  "locale" text DEFAULT 'tr' NOT NULL,
  "status" text DEFAULT 'new' NOT NULL,
  "email_sent" boolean DEFAULT false NOT NULL,
  "email_error" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "returns_created_idx" ON "return_requests" ("created_at");
CREATE INDEX IF NOT EXISTS "returns_email_idx" ON "return_requests" ("email");
