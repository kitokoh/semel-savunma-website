-- Revue uniquement. Conserver chaque référence, même si son NSN est partagé.
-- Aucune fusion automatique des produits et aucun changement de leurs liens.
SELECT count(*) AS nsn_groups_pending_review
FROM (
  SELECT nsn FROM products
  WHERE active AND nullif(btrim(nsn), '') IS NOT NULL
  GROUP BY nsn HAVING count(*) > 1
) AS shared_nsn;
