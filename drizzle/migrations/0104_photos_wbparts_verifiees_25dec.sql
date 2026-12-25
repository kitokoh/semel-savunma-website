-- DATA-SAFETY-REVIEWED: Rattache 7 photos WBParts verifiees a l'oeil le 25 decembre 2026 a 7 fiches actives sans image (code exact, NSN exact, image_key vide exige : aucune photo existante n'est ecrasee). Sauvegarde pg_dump avant deploiement. Retour arriere : remettre image_key a NULL pour ces 7 codes apres controle des chemins actuels, ou restaurer la sauvegarde.

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5945-00-768-7083.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5945007687083' AND nsn = '5945-00-768-7083'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6615-01-010-3272.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '6YS2PWS58V' AND nsn = '6615-01-010-3272'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5310-00-584-5272.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '7ADC8TBFT1' AND nsn = '5310-00-584-5272'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1015-01-006-0620.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'D8NYZFACT5' AND nsn = '1015-01-006-0620'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-00-570-4060.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'HGPDSUE4C1' AND nsn = '5330-00-570-4060'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-01-360-6198.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'M1KX35KUXL' AND nsn = '2530-01-360-6198'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5975-00-752-2746.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'P1TGDA7B4S' AND nsn = '5975-00-752-2746'
   AND (image_key IS NULL OR btrim(image_key) = '');
