-- DATA-SAFETY-REVIEWED: products.name_en (nullable, aucune contrainte) rempli à partir de products.name_tr pour 12 libellés anglais que la migration 0065 avait laissés de côté parce qu'ils contiennent un mot allemand. Aucune colonne existante n'est écrasée (WHERE name_en IS NULL). Retour arrière = UPDATE products SET name_en = NULL WHERE name_tr ~ ... (sauvegarde pg_dump predeploy).
-- ── Nom anglais : les 12 libellés anglais écartés à tort par 0065 ───────────
-- La migration 0065 excluait tout libellé contenant un mot allemand. Douze
-- fiches portent un libellé anglais qui contient un seul mot allemand
-- (`VENTILATOR`, `SCHEIBE`, `GERILLT`) : elles sont anglaises et doivent
-- recevoir leur `name_en`.
--
-- Ne sont PAS traitées ici :
--   · les 11 références (10 « CABLE ASSY NSN:… » et 1 « ELECTRIC CABLE P/N:… ») :
--     une référence ne se traduit pas, `name_en` reste NULL ;
--   · les 2 libellés mixtes anglais + grec (« ELBOW HOSE (ΑΝΑΘΥΜΙΑΣΤΙΚΟ) »,
--     « PULLEY,GROOVE (AΠΛO) ») : ils restent dans la liste à valider.

UPDATE products
SET name_en = replace(
      replace(
        replace(name_tr, '&#8221;', '”'),
        '&#8211;', '–'),
      '&#8243;', '″')
WHERE name_en IS NULL
  AND name_tr !~ '[^\x00-\x7F]'
  AND name_tr !~ 'NSN:'
  AND name_tr !~ 'P/N'
  AND name_tr ~ '(CABLE|CLAMP|ELBOW|ELECTRIC|PULLEY)';
