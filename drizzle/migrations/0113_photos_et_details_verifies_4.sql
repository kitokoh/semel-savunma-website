-- DATA-SAFETY-REVIEWED: 15 active products without a photo. Each photo was found by exact NSN or P/N, downloaded from a public supplier page, checked by eye (part, visible reference, source) and stored in client/public/images/products/verifie-code-*.jpg. Each UPDATE requires the exact code and an empty image_key: no existing photo is overwritten. spec_fr/spec_en are filled only when empty, from the source page. No product, stock, order, price or user row is deleted. Rollback: restore the deployment pg_dump, or clear these image_key/spec values after checking they still equal the values below.

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-1463414344.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Vis Torx de réglage de pompe d''injection diesel (Bosch)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Torx screw for diesel injection pump adjustment (Bosch)'),
       updated_at = now() WHERE active IS TRUE AND code = '1463414344' AND nsn = '1463-41-434-4344'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-2461310001.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Clip/étrier de pompe diesel Bosch 2 461 310 001'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Bosch diesel pump clip 2 461 310 001'),
       updated_at = now() WHERE active IS TRUE AND code = '2461310001'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-2530007413932.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Kit de réparation de chambre de frein à air (poussoir, joints, circlip)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Air brake chamber repair kit (piston, seals, circlip)'),
       updated_at = now() WHERE active IS TRUE AND code = '2530007413932' AND nsn = '2530-00-741-3932'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-2805007376309.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Boulon hexagonal à épaulement, zingué'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Hexagon head bolt with shoulder, zinc plated'),
       updated_at = now() WHERE active IS TRUE AND code = '2805007376309' AND nsn = '2805-00-737-6309'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-2815123554376.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Soupape d''échappement moteur, P/N 6010502327'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Engine exhaust valve, P/N 6010502327'),
       updated_at = now() WHERE active IS TRUE AND code = '2815123554376' AND nsn = '2815-12-355-4376'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-0085425717.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Capteur de régime (ABS/vitesse), P/N A0085425717'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Rotational speed sensor, P/N A0085425717'),
       updated_at = now() WHERE active IS TRUE AND code = '0085425717' AND nsn = '0085425717'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-2463103004.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Tige/poussoir de régulateur de pompe diesel Bosch 2 463 103 004'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Bosch diesel pump regulator plunger 2 463 103 004'),
       updated_at = now() WHERE active IS TRUE AND code = '2463103004'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-M1KX35KUXL.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Valve pneumatique de frein, P/N 599827'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Pneumatic brake valve, P/N 599827'),
       updated_at = now() WHERE active IS TRUE AND code = 'M1KX35KUXL' AND nsn = '2530-01-360-6198'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-MY6FMRB4TK.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Relais électromagnétique 28 VDC, P/N 6041H202'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Electromagnetic relay 28 VDC, P/N 6041H202'),
       updated_at = now() WHERE active IS TRUE AND code = 'MY6FMRB4TK' AND nsn = '5945-01-297-5913'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-STK-07D1PKYY.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Lampe à incandescence à baïonnette'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Incandescent bayonet lamp'),
       updated_at = now() WHERE active IS TRUE AND code = 'STK-07D1PKYY' AND nsn = '6240-01-284-1925'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-STK-503NIU4G.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Ensemble pare-brise gauche (M939)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Windshield assembly, LH (M939)'),
       updated_at = now() WHERE active IS TRUE AND code = 'STK-503NIU4G' AND nsn = '2510-01-130-7943'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-STK-CTHJXI9V.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Ensemble pare-brise droit (M939)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Windshield assembly, RH (M939)'),
       updated_at = now() WHERE active IS TRUE AND code = 'STK-CTHJXI9V' AND nsn = '2510-01-130-7944'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-STK-FGDNIQGQ.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Ensemble commande d''urgence, P/N 11664388-4'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Emergency control assembly, P/N 11664388-4'),
       updated_at = now() WHERE active IS TRUE AND code = 'STK-FGDNIQGQ' AND nsn = '2590-01-443-8097'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-A10042.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Joint plat 3 trous, P/N 12555733'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Flat 3-hole gasket, P/N 12555733'),
       updated_at = now() WHERE active IS TRUE AND code = 'A10042'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-code-5995008400793.jpg',
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Câble de raccordement électrique avec connecteurs circulaires'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Electrical lead with circular connectors'),
       updated_at = now() WHERE active IS TRUE AND code = '5995008400793' AND nsn = '5995-00-840-0793'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
