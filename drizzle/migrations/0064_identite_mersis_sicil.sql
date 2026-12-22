-- ── MERSİS et Sicil : identifiants fournis par la société ────────────────────
-- La migration 0035 les avait créés vides (aucun identifiant inventé). La
-- société a confirmé les deux valeurs ; elles sont écrites ici pour la base
-- existante. `ON CONFLICT (key) DO NOTHING` : une valeur déjà saisie depuis
-- Admin → Réglages n'est jamais écrasée.
--
-- Les numéros sont aussi repris dans `client/src/content/legal.ts` (constante
-- de repli) et dans `scripts/parity-report.mjs` (contrôle de parité).

INSERT INTO site_settings (key, value, label, "group", kind)
  VALUES ('company.mersis', '0619118706600001', 'Numéro MERSİS', 'company', 'text')
  ON CONFLICT (key) DO NOTHING;

INSERT INTO site_settings (key, value, label, "group", kind)
  VALUES ('company.sicil', '64584', 'Numéro de registre du commerce (Sicil)', 'company', 'text')
  ON CONFLICT (key) DO NOTHING;
