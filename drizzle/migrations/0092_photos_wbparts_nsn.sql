-- DATA-SAFETY-REVIEWED: Rattache 10 photos WBParts verifiees a l'oeil a 10 fiches actives sans image (NSN exact et code exact dans WHERE, image_key vide exige : aucune photo existante n'est ecrasee). Sauvegarde pg_dump avant deploiement. Retour arriere : remettre image_key a NULL pour ces 10 codes apres controle des chemins actuels, ou restaurer la sauvegarde.
UPDATE products
   SET image_key = '/images/products/verifie-nsn-2920-01-011-2816.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2920010112816' AND nsn = '2920-01-011-2816'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5305-00-889-3001.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3LNNMSWJF3' AND nsn = '5305-00-889-3001'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-01-453-6945.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '6QN2W3UNA9' AND nsn = '2540-01-453-6945'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2815-00-150-7405.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '8KU1NR333P' AND nsn = '2815-00-150-7405'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5310-00-660-3381.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '93H5ANP5ZD' AND nsn = '5310-00-660-3381'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2910-01-037-4984.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'QDASYRWX17' AND nsn = '2910-01-037-4984'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5935-01-016-8330.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'QQBCCTTLSD' AND nsn = '5935-01-016-8330'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4820-01-308-1858.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-FU991Y2M' AND nsn = '4820-01-308-1858'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6250-00-563-4462.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'WXAD8R7F2B' AND nsn = '6250-00-563-4462'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5310-00-682-5930.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'ZGX5BVUSHJ' AND nsn = '5310-00-682-5930'
   AND (image_key IS NULL OR btrim(image_key) = '');
