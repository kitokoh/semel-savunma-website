-- DATA-SAFETY-REVIEWED: Pose part_number et nsn sur 8 fiches actives sans reference, apres validation des references WBParts le 28 decembre 2026 (docs/revue-references-wbparts.md). Aucune suppression de produit : uniquement des UPDATE conditionnels (code exact, champ vide seulement, active IS TRUE). Regle NSN : un NSN n'appartient qu'a un seul produit — si le NSN est deja porte par une autre fiche active, seul le part_number est pose. QL8UJP3X3S : JC-J2A-003 et M6106/19-014 sont deux references equivalentes du meme relais -> part_number = les deux, pas de nsn (deux NSN concurrents, dont 5945-01-249-4761 deja porte par la fiche active 5945012494761). Sauvegarde : colonnes part_number et nsn (etaient vides sur ces 8 fiches). Retour arriere : comparer la sauvegarde aux valeurs actuelles et annuler uniquement les ajouts de ce lot encore inchanges.

UPDATE products
   SET part_number = 'W7PCX-5', updated_at = now()
 WHERE code = '5LTJDA7Q5R' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'HRCL-85JV2', updated_at = now()
 WHERE code = 'HAWEQEKT3Q' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'JC-J2A-003, M6106/19-014', updated_at = now()
 WHERE code = 'QL8UJP3X3S' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'M83536/32-003L', updated_at = now()
 WHERE code = 'U54ADDKDQ9' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET nsn = '5945-01-463-3569', updated_at = now()
 WHERE code = 'U54ADDKDQ9' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND part_number = 'M83536/32-003L'
   AND NOT EXISTS (SELECT 1 FROM products other WHERE other.active IS TRUE AND regexp_replace(other.nsn, '[^0-9]', '', 'g') = '5945014633569');
--> statement-breakpoint

UPDATE products
   SET part_number = '935235-9', updated_at = now()
 WHERE code = 'WYK7TP7V6H' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET nsn = '5945-01-078-9297', updated_at = now()
 WHERE code = 'WYK7TP7V6H' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND part_number = '935235-9'
   AND NOT EXISTS (SELECT 1 FROM products other WHERE other.active IS TRUE AND regexp_replace(other.nsn, '[^0-9]', '', 'g') = '5945010789297');
--> statement-breakpoint

UPDATE products
   SET part_number = 'M83536/12-008L', updated_at = now()
 WHERE code = 'X5HQP6Z8NT' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'M500-D4A', updated_at = now()
 WHERE code = 'XA7V3XV77W' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET part_number = 'RFB-3334-5', updated_at = now()
 WHERE code = 'XQJLXUZN5A' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (part_number IS NULL OR btrim(part_number) = '');
--> statement-breakpoint

UPDATE products
   SET nsn = '5985-00-064-2216', updated_at = now()
 WHERE code = 'XQJLXUZN5A' AND active IS TRUE
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND part_number = 'RFB-3334-5'
   AND NOT EXISTS (SELECT 1 FROM products other WHERE other.active IS TRUE AND regexp_replace(other.nsn, '[^0-9]', '', 'g') = '5985000642216');
--> statement-breakpoint
