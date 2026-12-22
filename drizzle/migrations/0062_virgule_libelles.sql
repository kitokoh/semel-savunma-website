-- DATA-SAFETY-REVIEWED: products.name_fr/name_en/name_ru/name_ar/spec_fr, virgule collée -> virgule + espace. Sauvegarde pg_dump predeploy ; retour arrière = restauration de la sauvegarde dans une base séparée, puis UPDATE inverse (regexp_replace ', (lettre)' -> ',\1').
-- Correction typographique : virgule collée au mot dans les libellés traduits.
-- « Régulateur,Diesel Moteur » -> « Régulateur, Diesel Moteur ».
-- Ne touche que la virgule suivie d'une lettre (jamais un nombre ni un NSN).
UPDATE products SET name_fr = regexp_replace(name_fr, ',([A-Za-zÀ-ÿ])', ', \1', 'g') WHERE name_fr ~ ',[A-Za-zÀ-ÿ]';
UPDATE products SET name_en = regexp_replace(name_en, ',([A-Za-zÀ-ÿ])', ', \1', 'g') WHERE name_en ~ ',[A-Za-zÀ-ÿ]';
UPDATE products SET name_ru = regexp_replace(name_ru, ',([A-Za-zÀ-ÿ])', ', \1', 'g') WHERE name_ru ~ ',[A-Za-zÀ-ÿ]';
UPDATE products SET name_ar = regexp_replace(name_ar, ',([\u0621-\u064A])', ', \1', 'g') WHERE name_ar ~ ',[\u0621-\u064A]';
UPDATE products SET spec_fr = regexp_replace(spec_fr, ',([A-Za-zÀ-ÿ])', ', \1', 'g') WHERE spec_fr ~ ',[A-Za-zÀ-ÿ]';
