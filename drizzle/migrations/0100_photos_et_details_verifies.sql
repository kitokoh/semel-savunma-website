-- DATA-SAFETY-REVIEWED: 7 active products without a photo. Each photo was found by exact NSN or P/N, downloaded from a public supplier page, checked by eye (part, visible reference, source) and stored in client/public/images/products/verifie-nsn-*.jpg. Each UPDATE requires the exact code, the exact NSN and an empty image_key: no existing photo is overwritten. spec_fr/spec_en are filled only when empty, from the source page. No product, stock, order, price or user row is deleted. Rollback: restore the deployment pg_dump, or clear these image_key/spec values after checking they still equal the values below.

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-12-337-5744.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Étrier de frein avant gauche · P/N 0004201401 (FTE) · G Wagon / Unimog'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Front left brake caliper · P/N 0004201401 (FTE) · G Wagon / Unimog'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2530123375744' AND nsn = '2530-12-337-5744'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5306-01-148-8198.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Boulon de volant moteur (diesel) · P/N 3727207 · pièce OEM'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Flywheel bolt (diesel) · P/N 3727207 · OEM part'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5306011488198' AND nsn = '5306-01-148-8198'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-00-447-1148.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Kit de clapets (valves) Lofrans · P/N 418553 · pour guindeaux horizontaux'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Lofrans valve kit · P/N 418553 · for horizontal windlasses'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2530004471148' AND nsn = '2530-00-447-1148'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5305-12-339-4371.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Vis · P/N 914005006017'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Screw · P/N 914005006017'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5305123394371' AND nsn = '5305-12-339-4371'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5310-01-301-4904.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Écrou à embase · P/N 913017006000'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Flanged nut · P/N 913017006000'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5310013014904' AND nsn = '5310-01-301-4904'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5945-01-249-4761.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Relais électromagnétique · norme M6106/19-014'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Electromagnetic relay · M6106/19-014 specification'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5945012494761' AND nsn = '5945-01-249-4761'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-00-630-8968.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Siège / dossier de montage arrière'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Rear seat mounting / backrest'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'L2QFER92H7' AND nsn = '2540-00-630-8968'
   AND (image_key IS NULL OR btrim(image_key) = '');
