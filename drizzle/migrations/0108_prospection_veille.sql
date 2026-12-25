-- Prospection : rubrique « Veille » (liens utiles + historique des visites).
CREATE TABLE IF NOT EXISTS prospect_veille_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_key text NOT NULL UNIQUE,
  category text NOT NULL,
  label text NOT NULL,
  url text NOT NULL,
  description text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  archived boolean NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS prospect_veille_links_category_idx
  ON prospect_veille_links (category);

CREATE TABLE IF NOT EXISTS prospect_veille_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  link_key text NOT NULL,
  user_id uuid,
  user_label text,
  visited_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS prospect_veille_visits_link_idx
  ON prospect_veille_visits (link_key, visited_at);
