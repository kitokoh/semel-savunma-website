-- DATA-SAFETY-REVIEWED: One active valve with a confirmed broken URL, exact code and NSN, no uploaded blob. Verify SQL backup first. Restore the previous key by ID only if the replacement is unchanged.
UPDATE products
SET image_key = '/images/products/kkairis-nsn-1015-00-133-9581.jpg'
WHERE active AND code = '1015001339581' AND nsn = '1015-00-133-9581'
  AND image_key = '/media/99d6f652-f265-4a2f-b4a6-0a04cae42948'
  AND NOT EXISTS (
    SELECT 1 FROM media_blobs WHERE media_id = '99d6f652-f265-4a2f-b4a6-0a04cae42948'
  );
