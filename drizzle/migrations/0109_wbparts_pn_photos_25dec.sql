-- DATA-SAFETY-REVIEWED: Rattache 23 photos WBParts (mode P/N, candidats pnExact) verifiees a l'oeil le 25 decembre 2026 a 23 fiches actives sans image (code exact, NSN exact quand present, image_key vide exige : aucune photo existante n'est ecrasee). Sauvegarde pg_dump avant deploiement. Retour arriere : remettre image_key a NULL pour ces codes.

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-00-706-1238.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330007061238' AND nsn = '5330-00-706-1238'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-STK-1ZVXXUE4.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-1ZVXXUE4'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-01-319-9002.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-3C6DCIYO' AND nsn = '2540-01-319-9002'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4140-01-406-8167.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8JW2KT1A' AND nsn = '4140-01-406-8167'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-01-134-1839.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9ACZ7CX7' AND nsn = '2520-01-134-1839'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5355-01-080-3248.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9OMUXJO3' AND nsn = '5355-01-080-3248'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-00-740-9550.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-CKGZBIZ9' AND nsn = '5330-00-740-9550'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2815-00-427-0551.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-D11AUNLT' AND nsn = '2815-00-427-0551'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4320-01-320-4744.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-DRPDH33D' AND nsn = '4320-01-320-4744'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-8125-01-082-9697.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-DXFBAKOP' AND nsn = '8125-01-082-9697'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-00-296-6319.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-FKQBGHMU' AND nsn = '5930-00-296-6319'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-01-121-7749.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-H3GGRXNI' AND nsn = '4720-01-121-7749'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6150-01-022-6004.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-HHM3IUYJ' AND nsn = '6150-01-022-6004'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-9150-00-935-4018.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-JRH566RJ' AND nsn = '9150-00-935-4018'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-01-274-4457.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-K55N314V' AND nsn = '2530-01-274-4457'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6680-01-109-3930.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-K62W45ZD' AND nsn = '6680-01-109-3930'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-01-204-2583.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-L7YDYMCZ' AND nsn = '2530-01-204-2583'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-01-491-9893.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-L94SWL20' AND nsn = '5930-01-491-9893'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4910-01-038-2820.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-PINVRUQG' AND nsn = '4910-01-038-2820'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1290-00-891-9999.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ROTYLFWI' AND nsn = '1290-00-891-9999'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5940-00-549-6583.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-VEBBZAGW' AND nsn = '5940-00-549-6583'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4820-01-056-1116.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-WGC3HO7K'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6615-01-010-3272.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-HP8OWSNG'
   AND (image_key IS NULL OR btrim(image_key) = '');
