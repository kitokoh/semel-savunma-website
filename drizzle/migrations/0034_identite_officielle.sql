-- ── Identité officielle de la société (documents officiels) ─────────────────
-- Les valeurs ci-dessous viennent de deux documents fournis par la société :
--   1. la plaque fiscale (Vergi Levhası, Gelir İdaresi Başkanlığı, 28.11.2024) :
--      ticaret unvanı « SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED
--      ŞİRKETİ », vergi kimlik no 6191302258, vergi dairesi Selçuk (Konya),
--      adres Tatlıcak Mah. Mesnevi-1 Sk. A Blok No: 43 B Karatay/Konya ;
--   2. la fiche NCAGE TN127 (TASNİF DIŞI, 20.11.2025) : NCAGE **TN127** actif.
--
-- Elles remplacent les valeurs importées de l'ancien site (« MES ARGE SAVUNMA
-- YATIRIM … », NCAGE TL832, vergi no 6191187066), qui n'étaient plus les
-- bonnes. Les seeds `0004`/`0025` restent inchangés (une migration appliquée ne
-- se réécrit pas) ; c'est cette migration qui fait autorité pour une base
-- existante.
--
-- Migration idempotente : réexécutée, elle réapplique les mêmes valeurs.
-- La raison sociale et le NCAGE sont mis à jour sans condition (ce sont des
-- corrections, pas des saisies libres) ; le reste aussi, pour la même raison.

UPDATE site_settings SET value = 'SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LİMİTED ŞİRKETİ'
  WHERE key = 'company.legal';

UPDATE site_settings SET value = 'TN127' WHERE key = 'company.ncage';

UPDATE site_settings SET value = '6191302258' WHERE key = 'contact.tax_number';

UPDATE site_settings SET value = 'NCAGE TN127 · NSPA eProcurement' WHERE key = 'contact.nspa';

-- Adresse postale officielle, telle qu'elle figure sur la plaque fiscale.
UPDATE site_settings
  SET value = 'Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye'
  WHERE key = 'contact.address';

-- ── Référence de l'ancien site encore affichée ──────────────────────────────
-- `footer.demo` portait l'ancienne raison sociale (« MES ARGE SAVUNMA YATIRIM
-- SANAYİ TİCARET LTD. ŞTİ. »). Elle est remplacée dans les cinq langues : un
-- visiteur ne doit pas lire deux raisons sociales différentes selon la page.
UPDATE content_entries
  SET value = 'SEMEL SAVUNMA TEKNOLOJİ SANAYİ VE TİCARET LTD. ŞTİ. · NCAGE TN127'
  WHERE key = 'footer.demo'
    AND (value LIKE '%MES ARGE%' OR value LIKE '%TL832%');
