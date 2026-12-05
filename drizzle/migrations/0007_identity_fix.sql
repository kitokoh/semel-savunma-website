-- ── Identité de la société : valeurs exactes publiées ──
-- Corrige les valeurs abrégées introduites lors du rebrand. Idempotent :
-- un UPDATE ne touche que la ligne existante et n'écrase jamais un réglage
-- volontairement édité depuis /admin/parametres avec la même valeur.
UPDATE site_settings
   SET value = 'MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ'
 WHERE key = 'company.legal';

UPDATE site_settings
   SET value = 'Fevziçakmak Mahallesi, 10560 Sokak, No: 5
Karatay / Konya, Türkiye'
 WHERE key = 'contact.address';

INSERT INTO site_settings (key, value, label, "group", kind)
  VALUES ('company.founded', '2014', 'Année de création', 'company', 'text')
  ON CONFLICT (key) DO NOTHING;
