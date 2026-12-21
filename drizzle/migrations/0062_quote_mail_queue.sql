-- Only new, validated catalogue requests create jobs. No legacy mail replay.
CREATE TABLE "quote_mail_queue" (
  "quote_id" uuid PRIMARY KEY REFERENCES "quote_requests"("id") ON DELETE CASCADE,
  "items" jsonb NOT NULL,
  "stage" text NOT NULL DEFAULT 'receipt',
  "due_at" timestamptz NOT NULL DEFAULT now(),
  "attempts" integer NOT NULL DEFAULT 0,
  "lease" uuid,
  "receipt_at" timestamptz,
  "completed_at" timestamptz,
  "result" text,
  "error_stage" text
);
--> statement-breakpoint
CREATE INDEX "quote_mail_due_idx" ON "quote_mail_queue" ("due_at") WHERE "completed_at" IS NULL;
