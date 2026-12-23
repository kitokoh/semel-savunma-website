-- Module de prospection : planification d'envoi, qualification et relances.
ALTER TABLE prospect_contacts
  ADD COLUMN IF NOT EXISTS qualification text,
  ADD COLUMN IF NOT EXISTS qualification_note text,
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz,
  ADD COLUMN IF NOT EXISTS sequence_step integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_contacted_at timestamptz,
  ADD COLUMN IF NOT EXISTS replied_at timestamptz,
  ADD COLUMN IF NOT EXISTS reply_outcome text,
  ADD COLUMN IF NOT EXISTS next_follow_up_at timestamptz,
  ADD COLUMN IF NOT EXISTS follow_up_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS unsubscribed_at timestamptz;

CREATE INDEX IF NOT EXISTS prospect_contacts_scheduled_idx
  ON prospect_contacts (status, scheduled_at);
CREATE INDEX IF NOT EXISTS prospect_contacts_email_idx
  ON prospect_contacts (lower(email));

-- Adresses à ne plus jamais prospecter (désinscription, client, demande explicite).
CREATE TABLE IF NOT EXISTS prospect_suppressions (
  email text PRIMARY KEY,
  reason text NOT NULL DEFAULT 'unsubscribe',
  created_at timestamptz NOT NULL DEFAULT now()
);
