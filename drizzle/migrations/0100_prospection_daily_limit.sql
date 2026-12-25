-- Module de prospection : limite d'envoi quotidienne par campagne.
ALTER TABLE prospect_campaigns
  ADD COLUMN IF NOT EXISTS daily_limit integer NOT NULL DEFAULT 50;

ALTER TABLE prospect_campaigns
  DROP CONSTRAINT IF EXISTS prospect_campaigns_daily_limit_check;
ALTER TABLE prospect_campaigns
  ADD CONSTRAINT prospect_campaigns_daily_limit_check CHECK (daily_limit >= 1 AND daily_limit <= 5000);

CREATE INDEX IF NOT EXISTS prospect_contacts_campaign_sent_idx
  ON prospect_contacts (campaign_id, sent_at);
