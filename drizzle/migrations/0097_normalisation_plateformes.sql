-- DATA-SAFETY-REVIEWED: normalise la graphie des plateformes du catalogue
-- (source: docs/normalisation-plateformes.md). 13 variantes -> 7 valeurs retenues,
-- 1 039 fiches actives. Chaque UPDATE est limite a la valeur exacte de platform :
-- aucune autre fiche, aucun autre champ n'est touche. Aucune suppression.
-- Sauvegarde pg_dump avant deploiement. Retour arriere : restaurer la sauvegarde.

-- LEOPARD 1A5 : 69 fiche(s) -> LEO 1A5
UPDATE products SET platform = 'LEO 1A5', updated_at = now()
 WHERE active IS TRUE AND platform = 'LEOPARD 1A5';
-- LEO1 A5 : 1 fiche(s) -> LEO 1A5
UPDATE products SET platform = 'LEO 1A5', updated_at = now()
 WHERE active IS TRUE AND platform = 'LEO1 A5';
-- Hummer : 68 fiche(s) -> Hummer / HMMWV
UPDATE products SET platform = 'Hummer / HMMWV', updated_at = now()
 WHERE active IS TRUE AND platform = 'Hummer';
-- HMMWV : 127 fiche(s) -> Hummer / HMMWV
UPDATE products SET platform = 'Hummer / HMMWV', updated_at = now()
 WHERE active IS TRUE AND platform = 'HMMWV';
-- M-SERIES TRUCKS : 41 fiche(s) -> M Serisi Kamyonlar
UPDATE products SET platform = 'M Serisi Kamyonlar', updated_at = now()
 WHERE active IS TRUE AND platform = 'M-SERIES TRUCKS';
-- M113A1/577A2 : 2 fiche(s) -> M113 / M577
UPDATE products SET platform = 'M113 / M577', updated_at = now()
 WHERE active IS TRUE AND platform = 'M113A1/577A2';
-- M-1117 : 2 fiche(s) -> M-1117 Serisi
UPDATE products SET platform = 'M-1117 Serisi', updated_at = now()
 WHERE active IS TRUE AND platform = 'M-1117';
-- M109 : 2 fiche(s) -> M109 / M110
UPDATE products SET platform = 'M109 / M110', updated_at = now()
 WHERE active IS TRUE AND platform = 'M109';
-- M-109/M-110 : 1 fiche(s) -> M109 / M110
UPDATE products SET platform = 'M109 / M110', updated_at = now()
 WHERE active IS TRUE AND platform = 'M-109/M-110';
-- M109 A1, A2 / M110 A1, A2 : 622 fiche(s) -> M109 / M110
UPDATE products SET platform = 'M109 / M110', updated_at = now()
 WHERE active IS TRUE AND platform = 'M109 A1, A2 / M110 A1, A2';
-- M60 / M48A5 : 3 fiche(s) -> M48A5 / M60 / MOLF
UPDATE products SET platform = 'M48A5 / M60 / MOLF', updated_at = now()
 WHERE active IS TRUE AND platform = 'M60 / M48A5';
-- Uncategorized : 99 fiche(s) -> Diğer Ürünler
UPDATE products SET platform = 'Diğer Ürünler', updated_at = now()
 WHERE active IS TRUE AND platform = 'Uncategorized';
-- FDCV : 2 fiche(s) -> Diğer Ürünler
UPDATE products SET platform = 'Diğer Ürünler', updated_at = now()
 WHERE active IS TRUE AND platform = 'FDCV';
