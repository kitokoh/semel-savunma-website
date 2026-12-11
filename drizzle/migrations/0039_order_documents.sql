-- Documents d'une commande : devis, facture proforma, facture, transport.
-- L'acheteur à l'étranger les récupère depuis son espace client ; l'admin les
-- dépose ou les génère (récapitulatif PDF).
CREATE TABLE IF NOT EXISTS "order_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "order_id" uuid NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "kind" text NOT NULL DEFAULT 'invoice',
  "title" text NOT NULL,
  "file_name" text NOT NULL,
  "storage_key" text,
  "size" bigint,
  "content_type" text,
  "generated" boolean NOT NULL DEFAULT false,
  "locale" text NOT NULL DEFAULT 'tr',
  "uploaded_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "order_documents_order_idx" ON "order_documents" ("order_id");
CREATE INDEX IF NOT EXISTS "order_documents_created_idx" ON "order_documents" ("created_at");
