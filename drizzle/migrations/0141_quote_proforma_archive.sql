-- Immutable first quote reply, separate from invoicing after acceptance.
CREATE TABLE "quote_proforma_archive" (
  "quote_id" uuid PRIMARY KEY REFERENCES "quote_requests"("id") ON DELETE CASCADE,
  "revision" integer NOT NULL DEFAULT 1 CHECK ("revision" > 0),
  "number" text NOT NULL UNIQUE,
  "recipient" text NOT NULL,
  "subject" text NOT NULL,
  "html" text NOT NULL,
  "pdf_base64" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
