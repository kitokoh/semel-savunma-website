-- DATA-SAFETY-REVIEWED: Six product photos verified by NSN and restored from the local catalogue branch.
-- Each update requires the exact stored code and NSN and leaves any existing user-managed image untouched.
-- Rollback: restore the prior image_key values from the pre-deploy database backup.

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5305-00-269-3237.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'WLDA6FAJXC' AND nsn = '5305-00-269-3237'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET image_key = '/images/products/verifie-nsn-5965-00-043-3463.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5965000433463' AND nsn = '5965-00-043-3463'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-00-706-1238.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330007061238' AND nsn = '5330-00-706-1238'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET image_key = '/images/products/verifie-nsn-5305-01-140-9118.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'A93UCQA1EA' AND nsn = '5305-01-140-9118'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET image_key = '/images/products/verifie-nsn-2815-00-394-9719.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '32YT7XTKSX' AND nsn = '2815-00-394-9719'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET image_key = '/images/products/verifie-nsn-5945-00-729-7813.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '8PB2D7UMH1' AND nsn = '5945-00-729-7813'
   AND (image_key IS NULL OR btrim(image_key) = '');
