-- DATA-SAFETY-REVIEWED: Only the nine exact active NSNs matching their frozen codes and without any photo. Roll back from the pre-deploy dump by id after comparing current paths and later edits.
-- Photos produit récupérées pour des fiches qui n'en avaient pas.
--
-- 8 photos viennent de la page kkairis du NSN (la page portait une vraie photo,
-- pas le placeholder « KAIRIS-PARTS-Depot-noImage »), 1 photo vient d'un site
-- qui publie le NSN exact (teknoyaman.com.tr).
-- Toutes sont passées par la charte du catalogue (carré 760 px, fond commun,
-- filigrane Semel) avant d'être écrites dans client/public/images/products.
--
-- Rien n'est écrasé : la condition exige un `image_key` vide.

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2910-00-073-3010.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '2910000733010' AND replace(nsn, '-', '') = '2910000733010'
   AND (image_key IS NULL OR btrim(image_key) = '');

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2540-12-300-8968.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '2540123008968' AND replace(nsn, '-', '') = '2540123008968'
   AND (image_key IS NULL OR btrim(image_key) = '');

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5330-12-323-6303.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '5330123236303' AND replace(nsn, '-', '') = '5330123236303'
   AND (image_key IS NULL OR btrim(image_key) = '');

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2520-12-306-9371.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '2520123069371' AND replace(nsn, '-', '') = '2520123069371'
   AND (image_key IS NULL OR btrim(image_key) = '');

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5995-00-084-0793.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '5995000840793' AND replace(nsn, '-', '') = '5995000840793'
   AND (image_key IS NULL OR btrim(image_key) = '');

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5340-12-191-7315.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '5340121917315' AND replace(nsn, '-', '') = '5340121917315'
   AND (image_key IS NULL OR btrim(image_key) = '');

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-4720-01-210-0484.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '4720012100484' AND replace(nsn, '-', '') = '4720012100484'
   AND (image_key IS NULL OR btrim(image_key) = '');

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2920-01-483-2291.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '2920014832291' AND replace(nsn, '-', '') = '2920014832291'
   AND (image_key IS NULL OR btrim(image_key) = '');

UPDATE products
   SET image_key = '/images/products/web-nsn-1015-01-010-3284.jpg',
       updated_at = now()
 WHERE active IS TRUE AND code = '1015010103284' AND replace(nsn, '-', '') = '1015010103284'
   AND (image_key IS NULL OR btrim(image_key) = '');
