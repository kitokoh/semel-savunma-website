-- DATA-SAFETY-REVIEWED: 55 active products only; 16 exact-reference web candidates were visually reviewed and 39 existing Kkairis files match a product NSN or manufacturer number. Updates are conditional on image_key being empty. No product, stock, order, price, or user rows are deleted; migration backup is handled by deploy. Rollback: restore the deployment pg_dump or clear only these 55 image_key values after verifying they still equal the values below.
UPDATE products
   SET image_key = '/images/products/verifie-code-0035452705.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '0035452705'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2520-00-655-9331.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520006559331'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-01-212-6642.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520012126642'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-01-179-7590.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2530011797590'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2815-01-475-0825.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2815014750825'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3040-01-212-7616.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3040012127616'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3120-01-152-8200.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3120011528200'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4710-01-185-9665.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4710011859665'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4730-00-150-6118.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4730001506118'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4820-00-832-7013.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4820008327013'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4820-01-456-0168.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4820014560168'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-01-378-8646.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330013788646'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5331-01-107-4950.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5331011074950'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6680-00-732-0561.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '6680007320561'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5310-00-809-4058.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'B79Q8SFY9N'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5935-00-115-2307.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'C7R9LPR1F1'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-3030-01-466-9476.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-19B1JABN'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2940-01-188-3776.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2ILF23P5'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-4720-01-187-3386.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2OOFC2I1'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-3130-01-203-9870.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2WCLCIC7'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-6625-01-086-9580.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-5VHULA5I'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2520-00-740-4047.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6BR17DS4'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2910-01-168-7905.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-7JHGS9K9'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-4710-01-186-1016.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8QSM1AX1'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-4730-00-738-8570.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9GP74CKQ'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-1240-00-443-1020.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-A3P3WOF7'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2530-00-978-2068.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-AHONTOW0'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5855-01-062-3126.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-B5Y67FNA'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2520-00-504-8999.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-C47372EL'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-6150-00-999-9842.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-E1VRSBVT'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2930-01-448-9439.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EHHC4KBZ'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-3120-01-513-6934.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EX85EIJA'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-6685-01-444-9478.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-IDEKRZ0F'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2910-01-399-1848.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ISN8DC1N'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5995-01-140-9058.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-KK86WU1W'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-3120-00-450-1905.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-KW8Y6N6J'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2530-01-204-2583.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-L7YDYMCZ'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5330-01-331-7179.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-LOZAAUHW'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2530-01-460-2439.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-M8XGYR57'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5998-00-457-9464.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-MFYV7TG2'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5330-01-344-0567.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-POTACABH'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-1090-01-022-7517.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-QCSP0DLU'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2520-01-625-7876.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-QP9LTPZL'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-1015-01-006-0621.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-RGNJ2Q60'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-1290-00-891-9999.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ROTYLFWI'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-STK-SVCQ562K.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SVCQ562K'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2920-00-475-1446.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TOFI47EI'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-6220-00-047-4097.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TT4LJN7T'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2930-01-405-9885.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UDMWENLN'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2530-01-253-2825.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UIM2QAAF'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-3020-01-491-2671.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UPBZMQI3'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2815-01-271-5096.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-VB8DKUED'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2530-01-179-7589.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-VR8LQRD6'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5330-01-321-2053.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-XRL1660E'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/kkairis-nsn-5342-01-246-1120.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-Y0X1HFDJ'
   AND (image_key IS NULL OR btrim(image_key) = '');
