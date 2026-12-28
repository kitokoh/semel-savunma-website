-- DATA-SAFETY-REVIEWED: Pose part_number et nsn sur 8 fiches actives sans reference. Source : WBParts (search.cfm?q=<jeton>), jeton present dans le HTML de la page RFQ le 26 decembre 2026 (docs/jetons-candidats-wbparts-verifies.md). UPDATE conditionnels : code exact, champ vide seulement, active IS TRUE. Règle : un NSN n'appartient qu'à un seul produit — si le NSN WBParts est déjà porté par une autre fiche active, seul le part_number est posé. QL8UJP3X3S : deux jetons confirmés sur deux NSN différents -> part_number = les deux jetons, pas de nsn.

UPDATE products
   SET part_number = 'W7PCX-5', updated_at = now()
 WHERE code = '5LTJDA7Q5R' AND active IS TRUE
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'HRCL-85JV2', updated_at = now()
 WHERE code = 'HAWEQEKT3Q' AND active IS TRUE
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'JC-J2A-003, M6106/19-014', updated_at = now()
 WHERE code = 'QL8UJP3X3S' AND active IS TRUE
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'M83536/32-003L', updated_at = now()
 WHERE code = 'U54ADDKDQ9' AND active IS TRUE
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET nsn = '5945-01-463-3569', updated_at = now()
 WHERE code = 'U54ADDKDQ9' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = '935235-9', updated_at = now()
 WHERE code = 'WYK7TP7V6H' AND active IS TRUE
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET nsn = '5945-01-078-9297', updated_at = now()
 WHERE code = 'WYK7TP7V6H' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'M83536/12-008L', updated_at = now()
 WHERE code = 'X5HQP6Z8NT' AND active IS TRUE
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'M500-D4A', updated_at = now()
 WHERE code = 'XA7V3XV77W' AND active IS TRUE
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'RFB-3334-5', updated_at = now()
 WHERE code = 'XQJLXUZN5A' AND active IS TRUE
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET nsn = '5985-00-064-2216', updated_at = now()
 WHERE code = 'XQJLXUZN5A' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '');
--> statement-breakpoint
