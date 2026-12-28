-- Notifications commerciales : état de lecture persistant par compte client (#161).
-- Migration additive uniquement, aucune donnée existante modifiée.
CREATE TABLE IF NOT EXISTS "client_notification_reads" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "notification_key" text NOT NULL,
  "read_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "client_notification_reads_pk" PRIMARY KEY ("user_id", "notification_key")
);
