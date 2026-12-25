-- DATA-SAFETY-REVIEWED: 1 active product without a photo. Photo found by exact NSN, downloaded from a public supplier page, checked by eye (part, visible reference, source) and stored in client/public/images/products/verifie-nsn-4730-00-223-7014.jpg. The UPDATE requires the exact code, the exact NSN and an empty image_key: no existing photo is overwritten. spec_fr/spec_en are filled only when empty, from the source page. No product, stock, order, price or user row is deleted. Rollback: restore the deployment pg_dump, or clear these image_key/spec values after checking they still equal the values below.
UPDATE products
   SET image_key = '/images/products/verifie-nsn-4730-00-223-7014.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Bride de raccordement · P/N UTANK-8682816'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Connecting flange · P/N UTANK-8682816'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4730002237014' AND nsn = '4730-00-223-7014'
   AND (image_key IS NULL OR btrim(image_key) = '');
