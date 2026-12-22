-- DATA-SAFETY-REVIEWED: products.name_en (nullable, aucune contrainte) rempli à partir de products.name_tr pour les seuls libellés anglais ; aucune colonne existante n'est écrasée (WHERE name_en IS NULL). Retour arrière = UPDATE products SET name_en = NULL WHERE name_en = name_tr AND name_tr ~ ... (sauvegarde pg_dump predeploy).
-- ── Nom anglais des fiches kkairis ──────────────────────────────────────────
-- Les 1 930 fiches importées depuis kkairis n'ont pas de `name_en` : la colonne
-- est restée NULL, et la fiche s'affiche en anglais par repli sur `name_tr`.
--
-- Or ces libellés SONT déjà en anglais : « HOSE ASSEMBLY,NONMETALLIC »,
-- « BEARING,BALL,ANNULAR », « CYLINDER SLEEVE ». Il n'y a rien à traduire :
-- il suffit de recopier le libellé source dans la colonne anglaise, ce qui est
-- exactement ce que fait le lexique pour les libellés déjà référencés
-- (`name_en` = libellé source).
--
-- Ne sont PAS recopiés (règle du projet : aucune traduction ni valeur inventée) :
--   · les libellés grecs ou accentués (53 fiches) ;
--   · les libellés allemands (58 fiches : LAGERBUCHSE, ZYLINDER, VENTILATOR…) ;
--   · les références nues : NSN, codes à 10 chiffres, « P/N:… » (137 fiches).
-- Ces 248 fiches restent avec `name_en` NULL et sont listées dans
-- `docs/hors-lexique-catalogue.md`.
--
-- Les entités HTML du libellé source (`&#8221;`, `&#8211;`, `&#8243;`) sont
-- décodées en caractères réels pour la colonne anglaise uniquement.

UPDATE products
SET name_en = replace(
      replace(
        replace(name_tr, '&#8221;', '”'),
        '&#8211;', '–'),
      '&#8243;', '″')
WHERE name_en IS NULL
  AND name_tr ~ '[A-Za-z]{3,}'
  AND name_tr !~ '[^\x00-\x7F]'
  AND name_tr !~ '^[0-9]'
  AND name_tr !~ '^(P/N|NSN)'
  AND name_tr !~ '(LAGERBUCHSE|ZYLINDER|VENTILATOR|LADER|VERBRENNUNG|FENSTER|GETEILT|ANTRIEB|ZENTRIF|BEOBACHTUN|GLEIT|DAEMPFUNG|HANDANTRIEB|OPTIKBLOCK|RICHTAUFSATZ|ZAHNRAD|LABYRIN|LAGERUNG|STIRN|SCHEIBE|GERILLT|GEHAEUSE|DECKEL|KOLBEN|WELLE|KUPPLUNG|GETRIEBE|BREMSE|FEDER|SCHRAUBE|MUTTER|BUCHSE|FLANSCH|SCHLAUCH|DICHTUNG|HEBEL|STANGE|STIFT|BOLZEN|NIPPEL|VERSCHLUSS|PRUEFGERAET|KIPPHEBEL|BAUGRUPPE|MEHRSCHEIBE|BREMSKLOTZ|SKALENSCHEIBE|ELEKTRISC|ABLE|HALBLEITER|VENTILBAUGRUPPE|GEBERBAUGRUPPE|MIT LABYRIN)';
