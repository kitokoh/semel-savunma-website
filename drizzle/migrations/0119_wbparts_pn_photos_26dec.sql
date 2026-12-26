-- DATA-SAFETY-REVIEWED: Rattache 7 photos WBParts (mode P/N, candidats pnExact) verifiees a l oeil le 26 decembre 2026 a 7 fiches actives sans image (code exact, image_key vide exige : aucune photo existante n est ecrasee). Retour arriere : remettre image_key a NULL pour ces codes.

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4930-00-477-8276.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SPRMXZRB'
   AND (image_key IS NULL OR btrim(image_key) = '');
--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6680-00-933-3600.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-U2NT1IJX'
   AND (image_key IS NULL OR btrim(image_key) = '');
--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2510-01-321-1221.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-WPCEXRL0'
   AND (image_key IS NULL OR btrim(image_key) = '');
--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5140-00-473-6256.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-WQENCVIV'
   AND (image_key IS NULL OR btrim(image_key) = '');
--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-00-126-2470.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-X88U2RZE'
   AND (image_key IS NULL OR btrim(image_key) = '');
--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-01-243-1343.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-YMF70RR0'
   AND (image_key IS NULL OR btrim(image_key) = '');
--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2940-01-129-7473.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-YP3E9TQG'
   AND (image_key IS NULL OR btrim(image_key) = '');
--> statement-breakpoint
