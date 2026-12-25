-- DATA-SAFETY-REVIEWED: 2 active products without a photo. Photos found by exact NSN or P/N, downloaded from a public supplier page, checked by eye (part, visible reference, source) and stored in client/public/images/products/verifie-nsn-*.jpg. Each UPDATE requires the exact code and an empty image_key: no existing photo is overwritten. spec_fr/spec_en are filled only when empty, from the source page. No product, stock, order, price or user row is deleted. Rollback: restore the deployment pg_dump, or clear these image_key/spec values after checking they still equal the values below.

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-12-338-6289.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Joint à lèvre · P/N 0119970647'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Lip seal · P/N 0119970647'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5330123386289' AND nsn = '5330-12-338-6289'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2463461001.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Vis de purge d''air · P/N 2 463 461 001'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Air bleed screw · P/N 2 463 461 001'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2463461001' AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');
