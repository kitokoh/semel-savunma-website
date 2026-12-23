-- DATA-SAFETY-REVIEWED: 119 active references without a photo. Each row has the exact stored code and NSN and an empty image_key. Photos found on public supplier pages, checked by eye (piece, visible reference, source). Keep a backup before release; roll back by id from the dump after comparing current paths. Photos are in client/public/images/products/verifie-nsn-*.jpg.
-- Photos produit vérifiées pour 119 fiches sans photo (recherche web par NSN ou P/N exact, contrôle visuel).
-- Aucune photo existante n'est écrasée : la condition exige un image_key vide.
-- Liste des sources : docs/photos-web-verifiees.md.

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1245-05-165-1655.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '1245051655' AND nsn = '1245-05-165-1655'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1460-02-330-3302.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '1460023302' AND nsn = '1460-02-330-3302'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1460-13-431-4317.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '1460134317' AND nsn = '1460-13-431-4317'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1463-42-930-9300.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '1463429300' AND nsn = '1463-42-930-9300'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1465-53-090-0903.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '1465530900903' AND nsn = '1465-53-090-0903'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5305-00-638-8920.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '163K5S4DZ9' AND nsn = '5305-00-638-8920'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2590-12-146-1870.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '1VYNPQ1WM8' AND nsn = '2590-12-146-1870'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2460-10-200-2001.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2460102002001' AND nsn = '2460-10-200-2001'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2460-23-202-2028.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2460232022028' AND nsn = '2460-23-202-2028'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2461-31-000-0001.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2461310000001' AND nsn = '2461-31-000-0001'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2461310001.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2461310001' AND nsn = '2461310001'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2463-10-300-3004.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2463103003004' AND nsn = '2463-10-300-3004'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2463-43-300-3001.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2463433003001' AND nsn = '2463-43-300-3001'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2463-44-000-0005.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2463440000005' AND nsn = '2463-44-000-0005'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2463461001.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2463461001' AND nsn = '2463461001'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2464-61-800-8006.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2464618008006' AND nsn = '2464-61-800-8006'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2510-12-322-3898.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2510123223898' AND nsn = '2510-12-322-3898'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-00-107-0027.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520001070027' AND nsn = '2520-00-107-0027'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-00-734-7588.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520007347588' AND nsn = '2520-00-734-7588'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-00-737-6173.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520007376173' AND nsn = '2520-00-737-6173'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-00-986-6980.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520009866980' AND nsn = '2520-00-986-6980'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-12-181-9076.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520121819076' AND nsn = '2520-12-181-9076'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-12-351-5347.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520123515347' AND nsn = '2520-12-351-5347'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2520-12-355-7889.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2520123557889' AND nsn = '2520-12-355-7889'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-00-318-8205.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2530003188205' AND nsn = '2530-00-318-8205'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-12-337-5746.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2530123375746' AND nsn = '2530-12-337-5746'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-01-162-3834.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540011623834' AND nsn = '2540-01-162-3834'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-01-386-8790.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540013868790' AND nsn = '2540-01-386-8790'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-12-193-1026.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540121931026' AND nsn = '2540-12-193-1026'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-12-193-1563.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540121931563' AND nsn = '2540-12-193-1563'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-12-317-5376.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540123175376' AND nsn = '2540-12-317-5376'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-12-318-2053.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540123182053' AND nsn = '2540-12-318-2053'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-12-322-4028.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540123224028' AND nsn = '2540-12-322-4028'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-12-327-3030.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540123273030' AND nsn = '2540-12-327-3030'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-12-337-4860.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540123374860' AND nsn = '2540-12-337-4860'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2540-12-355-2766.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2540123552766' AND nsn = '2540-12-355-2766'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2590-01-212-5868.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2590012125868' AND nsn = '2590-01-212-5868'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2590-12-193-3094.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2590121933094' AND nsn = '2590-12-193-3094'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2590-12-198-9604.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2590121989604' AND nsn = '2590-12-198-9604'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2815-01-148-9540.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2815011489540' AND nsn = '2815-01-148-9540'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2815-01-246-5268.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2815012465268' AND nsn = '2815-01-246-5268'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2815-12-355-6066.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2815123556066' AND nsn = '2815-12-355-6066'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2910-00-907-0653.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2910009070653' AND nsn = '2910-00-907-0653'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2920-12-192-7601.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2920121927601' AND nsn = '2920-12-192-7601'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2930-00-021-6583.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2930000216583' AND nsn = '2930-00-021-6583'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2940-01-188-5117.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2940011885117' AND nsn = '2940-01-188-5117'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2990-00-369-8766.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2990003698766' AND nsn = '2990-00-369-8766'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2990-00-973-1417.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2990009731417' AND nsn = '2990-00-973-1417'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-01-478-1047.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2TPGS2ZC42' AND nsn = '2530-01-478-1047'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3010-00-740-9623.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3010007409623' AND nsn = '3010-00-740-9623'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3040-00-734-6780.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3040007346780' AND nsn = '3040-00-734-6780'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3040-12-193-1034.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3040121931034' AND nsn = '3040-12-193-1034'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3110-00-198-1468.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3110001981468' AND nsn = '3110-00-198-1468'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3110-12-351-4794.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3110123514794' AND nsn = '3110-12-351-4794'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3120-01-152-5945.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3120011525945' AND nsn = '3120-01-152-5945'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3120-01-152-5946.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3120011525946' AND nsn = '3120-01-152-5946'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3120-01-157-0914.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3120011570914' AND nsn = '3120-01-157-0914'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2920-01-131-4932.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '37MWGX5ZLW' AND nsn = '2920-01-131-4932'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2510-01-477-3968.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '3B3EWH4MDT' AND nsn = '2510-01-477-3968'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4320-01-317-0692.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4320013170692' AND nsn = '4320-01-317-0692'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4330-01-302-2573.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4330013022573' AND nsn = '4330-01-302-2573'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4330-01-326-8037.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4330013268037' AND nsn = '4330-01-326-8037'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4330-01-398-8484.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4330013988484' AND nsn = '4330-01-398-8484'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4710-01-185-9666.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4710011859666' AND nsn = '4710-01-185-9666'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4710-01-358-1943.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4710013581943' AND nsn = '4710-01-358-1943'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-00-741-3492.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4720007413492' AND nsn = '4720-00-741-3492'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-01-302-2950.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4720013022950' AND nsn = '4720-01-302-2950'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-12-328-7841.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4720123287841' AND nsn = '4720-12-328-7841'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-12-355-2665.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4720123552665' AND nsn = '4720-12-355-2665'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-12-355-7585.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4720123557585' AND nsn = '4720-12-355-7585'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-12-355-8379.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4720123558379' AND nsn = '4720-12-355-8379'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4730-01-478-5151.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4730014785151' AND nsn = '4730-01-478-5151'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4730-12-326-4291.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '4730123264291' AND nsn = '4730-12-326-4291'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5340-00-088-1254.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '497W6RYVKE' AND nsn = '5340-00-088-1254'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5306-01-131-9825.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5306011319825' AND nsn = '5306-01-131-9825'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5306-01-165-2425.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5306011652425' AND nsn = '5306-01-165-2425'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5306-01-273-6333.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5306012736333' AND nsn = '5306-01-273-6333'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5306-01-438-2320.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5306014382320' AND nsn = '5306-01-438-2320'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5315-12-322-9837.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5315123229837' AND nsn = '5315-12-322-9837'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5315-12-355-7571.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5315123577571' AND nsn = '5315-12-355-7571'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5325-12-191-0547.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5325121910547' AND nsn = '5325-12-191-0547'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-00-631-8125.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330006318125' AND nsn = '5330-00-631-8125'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-01-195-9049.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330011959049' AND nsn = '5330-01-195-9049'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-01-301-5144.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330013015144' AND nsn = '5330-01-301-5144'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-01-476-3866.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330014763866' AND nsn = '5330-01-476-3866'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-12-146-5349.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330121465349' AND nsn = '5330-12-146-5349'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5330-12-322-3901.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5330123223901' AND nsn = '5330-12-322-3901'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5331-01-183-0971.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5331011830971' AND nsn = '5331-01-183-0971'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5331-12-355-6067.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5331123556067' AND nsn = '5331-12-355-6067'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5331-12-355-6085.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5331123556085' AND nsn = '5331-12-355-6085'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5340-12-323-4429.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5340123234429' AND nsn = '5340-12-323-4429'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5340-12-355-1420.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5340123551420' AND nsn = '5340-12-355-1420'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5340-12-356-1450.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5340123561450' AND nsn = '5340-12-356-1450'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5360-00-679-9190.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5360006799190' AND nsn = '5360-00-679-9190'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-12-178-0069.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5930121780069' AND nsn = '5930-12-178-0069'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-12-355-2673.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5930123552673' AND nsn = '5930-12-355-2673'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-12-355-2937.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5930123552937' AND nsn = '5930-12-355-2937'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5935-01-099-8354.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5935010998354' AND nsn = '5935-01-099-8354'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5945-01-190-3559.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5945011903559' AND nsn = '5945-01-190-3559'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2910-00-125-5601.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '5LGA5YMHCU' AND nsn = '2910-00-125-5601'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6022-03-108-1082.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '6022031082' AND nsn = '6022-03-108-1082'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6680-12-330-9627.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '6680123309627' AND nsn = '6680-12-330-9627'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-12-157-1306.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '9QVCKH8LNP' AND nsn = '5930-12-157-1306'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5935-00-184-6707.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'BEYG253R6W' AND nsn = '5935-00-184-6707'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4010-01-423-0892.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'BPXMZCBADN' AND nsn = '4010-01-423-0892'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6110-01-259-0267.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'C42NZXP4CU' AND nsn = '6110-01-259-0267'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5945-00-463-2906.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'C9P2R5QQGY' AND nsn = '5945-00-463-2906'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5945-00-066-3984.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'CP2PBW1RS3' AND nsn = '5945-00-066-3984'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2530-01-524-9460.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'DQTBV693FZ' AND nsn = '2530-01-524-9460'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5342-00-857-1424.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'FV5SB6TYPZ' AND nsn = '5342-00-857-1424'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6220-01-284-2709.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'FXQ4SE4FUL' AND nsn = '6220-01-284-2709'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2910-00-125-5600.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'GGCA1K64NG' AND nsn = '2910-00-125-5600'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2590-01-539-2857.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'KFB7A6VDRR' AND nsn = '2590-01-539-2857'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3110-00-812-7805.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'N283HTFDYZ' AND nsn = '3110-00-812-7805'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1240-01-149-8302.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'QAHA4WD5D3' AND nsn = '1240-01-149-8302'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-3030-01-121-5668.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'U9B3GCXJ5U' AND nsn = '3030-01-121-5668'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6110-00-467-4000.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'UKJCX4FY39' AND nsn = '6110-00-467-4000'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2920-01-555-8620.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'XDT8P4QC1T' AND nsn = '2920-01-555-8620'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5935-00-115-2306.jpg', updated_at = now()
 WHERE active IS TRUE AND code = 'XQEC8FRRR4' AND nsn = '5935-00-115-2306'
   AND (image_key IS NULL OR btrim(image_key) = '');
