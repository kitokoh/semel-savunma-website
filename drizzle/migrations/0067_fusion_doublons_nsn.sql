-- Revue uniquement. Deux articles peuvent partager un NSN.
-- Ne modifier ni les fiches ni leurs liens avec les commandes et le stock.
-- Les décisions éventuelles sont à documenter séparément par code produit.
SELECT count(*) AS nsn_groups_for_review
FROM (
  SELECT nsn FROM products
  WHERE active AND nullif(btrim(nsn), '') IS NOT NULL
  GROUP BY nsn HAVING count(*) > 1
) AS shared_nsn;
