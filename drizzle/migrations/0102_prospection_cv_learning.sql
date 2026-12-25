-- Module de prospection : CV candidat, validation automatique, fournisseur IA
-- utilisé et apprentissage des préférences de rédaction.
ALTER TABLE prospect_campaigns
  ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'sales',
  ADD COLUMN IF NOT EXISTS auto_approve boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cv_name text,
  ADD COLUMN IF NOT EXISTS cv_text text,
  ADD COLUMN IF NOT EXISTS cv_profile jsonb,
  ADD COLUMN IF NOT EXISTS cv_uploaded_at timestamptz;

ALTER TABLE prospect_campaigns
  DROP CONSTRAINT IF EXISTS prospect_campaigns_mode_check;
ALTER TABLE prospect_campaigns
  ADD CONSTRAINT prospect_campaigns_mode_check CHECK (mode IN ('sales', 'recruitment'));

ALTER TABLE prospect_contacts
  ADD COLUMN IF NOT EXISTS draft_provider text,
  ADD COLUMN IF NOT EXISTS auto_approved boolean NOT NULL DEFAULT false;

-- Journal des signaux d'apprentissage : modifications humaines d'un brouillon,
-- approbations, rejets et réponses reçues. Aucune adresse e-mail n'est stockée
-- dans les signaux ; le lien passe par contact_id.
CREATE TABLE IF NOT EXISTS prospect_learning (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES prospect_campaigns(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES prospect_contacts(id) ON DELETE SET NULL,
  kind text NOT NULL,
  locale text,
  signal jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT prospect_learning_kind_check CHECK (kind IN ('edit', 'approve', 'reject', 'reply', 'auto_approve'))
);

CREATE INDEX IF NOT EXISTS prospect_learning_campaign_idx
  ON prospect_learning (campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS prospect_learning_kind_idx
  ON prospect_learning (kind, created_at DESC);
