-- Module de prospection : campagnes et contacts (import fichier ou découverte web).
CREATE TABLE IF NOT EXISTS prospect_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  brief text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS prospect_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES prospect_campaigns(id) ON DELETE CASCADE,
  email text NOT NULL,
  owner_name text,
  interest text,
  source text NOT NULL DEFAULT 'import',
  source_url text,
  status text NOT NULL DEFAULT 'pending',
  draft_locale text NOT NULL DEFAULT 'fr',
  subject text,
  body text,
  error text,
  approved_by uuid,
  approved_at timestamptz,
  sent_at timestamptz,
  message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT prospect_contacts_status_check CHECK (status IN ('candidate','pending','drafted','approved','sending','sent','failed','skipped')),
  CONSTRAINT prospect_contacts_source_check CHECK (source IN ('import','web'))
);

CREATE UNIQUE INDEX IF NOT EXISTS prospect_contacts_campaign_email_uq
  ON prospect_contacts (campaign_id, lower(email));
CREATE INDEX IF NOT EXISTS prospect_contacts_campaign_status_idx
  ON prospect_contacts (campaign_id, status);

-- Serialize delivery by mailbox, including concurrent campaigns.
CREATE UNIQUE INDEX IF NOT EXISTS prospect_one_delivery_per_address
  ON prospect_contacts (lower(email)) WHERE status = 'sending';
