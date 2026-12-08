-- ── Données société complètes (issue #13) ────────────────────────────────────
-- Les coordonnées publiées par la société sur son site d'origine existent déjà
-- dans `site_settings` (migration 0019) : téléphone, adresse, e-mail. Il manque
-- les deux identifiants qui ne s'affichent que dans le pied de page et la page
-- contact : le numéro de TVA et l'inscription NSPA eProcurement (NCAGE TL832
-- est déjà un réglage).
--
-- `ON CONFLICT (key) DO NOTHING` : une valeur saisie depuis Admin → Réglages
-- n'est jamais écrasée par la migration.
INSERT INTO site_settings (key, value, label, "group", kind)
  VALUES ('contact.tax_number', '6191187066', 'Numéro de TVA', 'contact', 'text')
  ON CONFLICT (key) DO NOTHING;
INSERT INTO site_settings (key, value, label, "group", kind)
  VALUES ('contact.nspa', 'NCAGE TL832 · NSPA eProcurement', 'Inscription OTAN', 'contact', 'text')
  ON CONFLICT (key) DO NOTHING;
