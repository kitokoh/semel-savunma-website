-- DATA-SAFETY-REVIEWED: Vide la photo (image_key) des 40 fiches desactivees qui portaient encore la photo kkairis de leur NSN. Chaque photo est identique a celle de la fiche active du meme NSN (40/40 verifie le 26 decembre 2026) : aucune photo n'est perdue. Conditions exactes : active IS NOT TRUE, code exact, image_key exact. Retour arriere : remettre l'image_key d'origine (voir docs/photos-orphelines-fiches-desactivees.csv).

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '1MG9B95YS9'
   AND image_key = '/images/products/kkairis-nsn-5945-00-789-3706.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '1TELHXR4EW'
   AND image_key = '/images/products/kkairis-nsn-2910-00-025-3493.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '2520006799629'
   AND image_key = '/images/products/kkairis-nsn-2520-00-679-9629.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '2805006798091'
   AND image_key = '/images/products/kkairis-nsn-2805-00-679-8091.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '2815006798093'
   AND image_key = '/images/products/kkairis-nsn-2815-00-679-8093.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '3020008516551'
   AND image_key = '/images/products/kkairis-nsn-3020-00-851-6551.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '3020008878917'
   AND image_key = '/images/products/kkairis-nsn-3020-00-887-8917.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '3PRC9DTCR4'
   AND image_key = '/images/products/kkairis-nsn-4820-01-020-6083.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '3Y6XJADEFH'
   AND image_key = '/images/products/kkairis-nsn-6220-00-766-4712.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '4710006795666'
   AND image_key = '/images/products/kkairis-nsn-4710-00-679-5666.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '4720004101184'
   AND image_key = '/images/products/kkairis-nsn-4720-00-410-1184.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '5305002693216'
   AND image_key = '/images/products/kkairis-nsn-5305-00-269-3216.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '5330007539689'
   AND image_key = '/images/products/kkairis-nsn-5330-00-753-9689.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '5365005663828'
   AND image_key = '/images/products/kkairis-nsn-5365-00-566-3828.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '59A7CE5YQ7'
   AND image_key = '/images/products/kkairis-nsn-2805-00-774-4798.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '6150004233850'
   AND image_key = '/images/products/kkairis-nsn-6150-00-423-3850.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '6650007043549'
   AND image_key = '/images/products/kkairis-nsn-6650-00-704-3549.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '79Q9WNUL2D'
   AND image_key = '/images/products/kkairis-nsn-6220-00-796-2261.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '7PDW4JKTDQ'
   AND image_key = '/images/products/kkairis-nsn-3130-00-179-6656.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = '9TX2J6BQ8F'
   AND image_key = '/images/products/kkairis-nsn-6240-00-155-8714.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'A9U7CNZ472'
   AND image_key = '/images/products/kkairis-nsn-2520-00-776-7775.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'BQW3FTVYND'
   AND image_key = '/images/products/kkairis-nsn-1015-00-332-0093.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'BSZGJ7YDDP'
   AND image_key = '/images/products/kkairis-nsn-2920-01-188-7438.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'EV3NZ3BRJR'
   AND image_key = '/images/products/kkairis-nsn-4320-00-392-9514.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'GP4HAELVNJ'
   AND image_key = '/images/products/kkairis-nsn-2910-00-073-0165.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'HPLB6VA47D'
   AND image_key = '/images/products/kkairis-nsn-4320-00-679-9159.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'KH6UW8DCTX'
   AND image_key = '/images/products/kkairis-nsn-3020-00-252-5637.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'LV3MFRFSUH'
   AND image_key = '/images/products/kkairis-nsn-3130-00-498-9359.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'NMN37M5CWW'
   AND image_key = '/images/products/kkairis-nsn-4320-00-174-3439.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'R3VG89ZTWT'
   AND image_key = '/images/products/kkairis-nsn-5306-00-413-4373.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'R8TXXV2W5E'
   AND image_key = '/images/products/kkairis-nsn-5940-00-114-1315.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'RFDKXF237L'
   AND image_key = '/images/products/kkairis-nsn-3110-00-555-5207.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'SGA9C1QMXJ'
   AND image_key = '/images/products/kkairis-nsn-2510-00-801-6691.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'SZ9UDMDJQ1'
   AND image_key = '/images/products/kkairis-nsn-4820-00-790-2301.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'TFC31FL5E9'
   AND image_key = '/images/products/kkairis-nsn-2805-00-753-9839.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'U7WWNBSFS9'
   AND image_key = '/images/products/kkairis-nsn-2920-00-226-1592.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'VWBKB12XSW'
   AND image_key = '/images/products/kkairis-nsn-2510-00-020-2281.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'VXVN5NWZXZ'
   AND image_key = '/images/products/kkairis-nsn-2910-00-039-9543.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'X2Z565DEMD'
   AND image_key = '/images/products/kkairis-nsn-2590-00-912-6487.jpg';
--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS NOT TRUE AND code = 'Z6UQYW3C5D'
   AND image_key = '/images/products/kkairis-nsn-2920-00-089-3369.jpg';
--> statement-breakpoint
