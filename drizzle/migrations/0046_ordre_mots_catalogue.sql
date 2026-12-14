-- Traductions du catalogue : noms encore en turc (français, anglais, arabe, russe).
--
-- Ne remplit que les colonnes vides : une traduction saisie depuis
-- Admin → Catalogue n'est jamais écrasée, et la migration peut être rejouée.
-- Fichier généré par scripts/traduire-catalogue.mjs : modifier
-- drizzle/data/terminologie-catalogue.ts, pas ce fichier.

UPDATE "products" AS p
   SET "name_fr" = CASE WHEN p."name_fr" IS NULL OR BTRIM(p."name_fr") = BTRIM(p."name_tr") THEN v.fr ELSE p."name_fr" END,
       "name_en" = CASE WHEN p."name_en" IS NULL OR BTRIM(p."name_en") = BTRIM(p."name_tr") THEN v.en ELSE p."name_en" END,
       "name_ar" = CASE WHEN p."name_ar" IS NULL OR p."name_ar" = p."name_tr" THEN v.ar ELSE p."name_ar" END,
       "name_ru" = CASE WHEN p."name_ru" IS NULL OR BTRIM(p."name_ru") = BTRIM(p."name_tr") THEN v.ru ELSE p."name_ru" END,
       "updated_at" = now()
  FROM (VALUES
  ('MOTOR-PUMP', 'MOTOR-PUMP', 'MOTOR-PUMP', 'MOTOR-PUMP', 'MOTOR-PUMP')
  ) AS v(tr, fr, en, ar, ru)
 WHERE BTRIM(p."name_tr") = v.tr
   AND (p."name_fr" IS NULL OR BTRIM(p."name_fr") = BTRIM(p."name_tr")
     OR p."name_en" IS NULL OR BTRIM(p."name_en") = BTRIM(p."name_tr")
     OR p."name_ar" IS NULL OR p."name_ar" = p."name_tr"
     OR p."name_ru" IS NULL OR BTRIM(p."name_ru") = BTRIM(p."name_tr"));
