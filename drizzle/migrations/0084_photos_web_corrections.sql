-- DATA-SAFETY-REVIEWED: Five active references, exact code and current image_key in WHERE. One code typo in migration 0083 is repaired (code 5315123557571 gets its verified photo). One wrong Bing photo is replaced by the verified photo of the same reference (4720123287841). Three wrong Bing photos are removed so the family visual shows again: 3TDHVRY1H4 (logo), 4210010780925 (unrelated bottle) and H18REHN3D8 (label shows another NSN). Keep a backup before release; restore previous keys by id after comparing current paths.
UPDATE products
   SET image_key = '/images/products/verifie-nsn-5315-12-355-7571.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5315123557571' AND nsn = '5315-12-355-7571'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-12-328-7841.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4720123287841' AND nsn = '4720-12-328-7841'
   AND image_key = '/images/products/bing-4720123287841.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '3TDHVRY1H4' AND image_key = '/images/products/bing-3TDHVRY1H4.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '4210010780925' AND image_key = '/images/products/bing-4210010780925.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'H18REHN3D8' AND image_key = '/images/products/bing-H18REHN3D8.jpg';
