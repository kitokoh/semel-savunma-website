-- ── Identité de société éditable depuis l'administration ────────────────────
-- La raison sociale, les identifiants fiscaux et le NCAGE étaient des
-- constantes du code (`client/src/content/legal.ts`) : les changer demandait un
-- déploiement. Ils passent en réglages, modifiables dans Admin → Réglages.
--
-- Les valeurs ici sont celles des documents officiels (plaque fiscale du
-- 28.11.2024, fiche NCAGE TN127 du 20.11.2025). `ON CONFLICT DO NOTHING` : une
-- valeur déjà saisie par l'administrateur n'est jamais écrasée.
--
-- MERSİS et sicil sont créés **vides** : le formulaire les propose, la page ne
-- les affiche pas tant qu'ils sont vides (aucun identifiant inventé).

INSERT INTO site_settings (key, value, label, "group", kind) VALUES
  ('company.legal', 'SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ', 'Raison sociale', 'company', 'text'),
  ('company.ncage', 'TN127', 'Code NCAGE (OTAN)', 'company', 'text'),
  ('company.mersis', '', 'Numéro MERSİS', 'company', 'text'),
  ('company.sicil', '', 'Numéro de registre du commerce (Sicil)', 'company', 'text'),
  ('contact.tax_office', 'Selçuk (Konya)', 'Centre fiscal (Vergi dairesi)', 'contact', 'text'),
  ('contact.tax_number', '6191302258', 'Numéro fiscal (Vergi no)', 'contact', 'text'),
  ('contact.address', 'Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye', 'Adresse complète', 'contact', 'textarea'),
  ('contact.address_short', 'Tatlıcak Mah., Mesnevi-1 Sk., A Blok No: 43 B, Karatay / Konya', 'Adresse courte (pied de page)', 'contact', 'text'),
  ('contact.nspa', 'NCAGE TN127 · NSPA eProcurement', 'Inscription OTAN', 'contact', 'text')
ON CONFLICT (key) DO NOTHING;
