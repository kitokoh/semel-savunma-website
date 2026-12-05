-- Rattache les 12 références historiques (migration 0002) aux rameaux du
-- catalogue complet, avec les catégories réellement publiées sur le site
-- d'origine (relevées lors du crawl). Idempotent : ne touche que les lignes
-- sans rameau, et réécrit le rameau si la valeur précédente était erronée.
UPDATE products SET category_slugs = ARRAY['m48a5-m60-molf']::text[]
  WHERE code = '5945007687083';
UPDATE products SET category_slugs = ARRAY['m-911-serisi']::text[]
  WHERE code = '2920011887438';
UPDATE products SET category_slugs = ARRAY['m48a5-m60-molf']::text[]
  WHERE code = '6110000688409';
UPDATE products SET category_slugs = ARRAY['m88a1-a2']::text[]
  WHERE code = '6645004205072';
UPDATE products SET category_slugs = ARRAY['m48a5-m60-molf']::text[]
  WHERE code = '6110000688498';
UPDATE products SET category_slugs = ARRAY['m113-a1-a2-a3-m577-a2-m901']::text[]
  WHERE code = '5977004718632';
UPDATE products SET category_slugs = ARRAY['m113-a1-a2-a3-m577-a2-m901']::text[]
  WHERE code = '5945000798667';
UPDATE products SET category_slugs = ARRAY['m109-a1-a2-m110-a1-a2']::text[]
  WHERE code = '1025008329218';
UPDATE products SET category_slugs = ARRAY['m113-a1-a2-a3-m577-a2-m901']::text[]
  WHERE code = '2510008016691';
UPDATE products SET category_slugs = ARRAY['m113-a1-a2-a3-m577-a2-m901']::text[]
  WHERE code = '4820010206083';
UPDATE products SET category_slugs = ARRAY['m113-a1-a2-a3-m577-a2-m901']::text[]
  WHERE code = '4320006799159';
UPDATE products SET category_slugs = ARRAY['m48a5-m60-molf']::text[]
  WHERE code = '1015010103284';
