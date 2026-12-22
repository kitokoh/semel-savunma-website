-- Fusion des doublons de NSN.
--
-- 98 groupes de fiches partageaient le même NSN (198 fiches, 100 en trop) :
-- l'import kkairis a créé une fiche par page produit alors que plusieurs pages
-- désignent la même pièce.
--
-- Règle de survie, décidée avec le client : « celle qui a la photo est la seule
-- qui nous intéresse ». Dans chaque groupe on garde donc :
--   1. la fiche dont la photo vient de kkairis (source la plus fiable) ;
--   2. sinon celle qui a une photo ;
--   3. sinon la première (sort_order le plus petit), départage par code.
-- Les autres fiches du groupe sont supprimées.
--
-- Les 5 groupes sans aucune photo gardent leur première fiche.

WITH groupes AS (
  SELECT nsn
  FROM products
  WHERE active AND nsn IS NOT NULL AND nsn <> ''
  GROUP BY nsn
  HAVING count(*) > 1
),
classees AS (
  SELECT p.id,
         row_number() OVER (
           PARTITION BY p.nsn
           ORDER BY CASE
                      WHEN p.image_key LIKE '%kkairis%' THEN 0
                      WHEN p.image_key IS NOT NULL AND p.image_key <> '' THEN 1
                      ELSE 2
                    END,
                    p.sort_order,
                    p.code
         ) AS rang
  FROM products p
  JOIN groupes g ON g.nsn = p.nsn
)
DELETE FROM products
WHERE id IN (SELECT id FROM classees WHERE rang > 1);
