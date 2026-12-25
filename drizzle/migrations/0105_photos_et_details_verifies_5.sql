-- DATA-SAFETY-REVIEWED: 24 active products without a photo, found on kkairis.com by exact NSN. Each photo was downloaded, checked by eye (real part, NSN visible on the image) and stored in client/public/images/products/verifie-nsn-*.jpg. Each UPDATE requires the exact code, the exact NSN and an empty image_key: no existing photo is overwritten. name_en/name_ru/name_uk/spec_fr/spec_en are filled only when empty. No product, stock, order, price or user row is deleted. Rollback: restore the deployment pg_dump, or clear these values after checking they still equal the values below.

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-1240-12-170-0552.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Mounted lens'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Линза в оправе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Лінза в оправі'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Lentille montée (optique de précision, Carl Zeiss)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Mounted lens (precision optics, Carl Zeiss)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121700552' AND nsn = '1240-12-170-0552'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2510-12-327-8400.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Door panel'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Панель двери'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Панель дверей'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Panneau de porte (garniture)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Door panel (trim)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2510123278400' AND nsn = '2510-12-327-8400'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2815-12-142-8880.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Bearing shell set'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Комплект вкладышей'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комплект вкладишів'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Jeu de coussinets de palier moteur'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Engine bearing shell set'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2815121428880' AND nsn = '2815-12-142-8880'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2910-12-326-1779.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hose fitting'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Штуцер / обратный клапан'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Штуцер / зворотний клапан'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Raccord / clapet anti-retour de durite'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Hose fitting / check valve'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2910123261779' AND nsn = '2910-12-326-1779'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2910-23-111-5141.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Fuel filter'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Топливный фильтр'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Паливний фільтр'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Filtre à carburant (ST 680)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Fuel filter (ST 680)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2910231115141' AND nsn = '2910-23-111-5141'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2910-23-111-9419.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Pin / sleeve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Штифт / втулка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Штифт / втулка'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Goupille / manchon cylindrique'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Cylindrical pin / sleeve'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2910231119419' AND nsn = '2910-23-111-9419'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2930-12-355-7593.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Heat exchanger'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Теплообменник'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Теплообмінник'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Échangeur de chaleur (radiateur)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Heat exchanger (radiator)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2930123557593' AND nsn = '2930-12-355-7593'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2940-12-192-7721.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Air filter'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Воздушный фильтр'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Повітряний фільтр'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Filtre à air'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Air filter'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2940121927721' AND nsn = '2940-12-192-7721'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2990-12-323-5164.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Timing chain guide'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Направляющая цепи ГРМ'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Напрямна ланцюга ГРМ'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Guide de chaîne de distribution (Febi 10407)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Timing chain guide (Febi 10407)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2990123235164' AND nsn = '2990-12-323-5164'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-2990-12-355-4858.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Timing chain rail'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Башмак цепи ГРМ'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Черевик ланцюга ГРМ'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Patin de chaîne de distribution (Febi 15493)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Timing chain guide rail (Febi 15493)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2990123554858' AND nsn = '2990-12-355-4858'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4130-01-520-6199.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Receiver drier'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Фильтр-осушитель кондиционера'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Фільтр-осушувач кондиціонера'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Filtre déshydrateur de climatisation'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'A/C receiver drier'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4130015206199' AND nsn = '4130-01-520-6199'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4720-00-728-2042.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hydraulic hose'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Гибкий гидравлический шланг'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Гнучкий гідравлічний шланг'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Tuyau hydraulique flexible'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Flexible hydraulic hose'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4720007282042' AND nsn = '4720-00-728-2042'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4730-00-833-0508.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Threaded fitting'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Резьбовой штуцер'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Різьбовий штуцер'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Raccord fileté double mâle'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Double male threaded fitting'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4730008330508' AND nsn = '4730-00-833-0508'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-4730-12-337-9989.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Y-connector'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Y-образный штуцер'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Y-подібний штуцер'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Raccord en Y (P/N 601 078 02 45)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Y-connector (P/N 601 078 02 45)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4730123379989' AND nsn = '4730-12-337-9989'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-01-183-6637.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Sensor connector'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Датчик / разъём'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Датчик / роз''єм'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Capteur / connecteur à embout fileté'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Sensor / connector with threaded tip'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5930011836637' AND nsn = '5930-01-183-6637'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-12-192-8936.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hazard light switch'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Переключатель аварийной сигнализации'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Перемикач аварійної сигналізації'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Interrupteur de feux de détresse (A 004 545 97 24)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Hazard light switch (A 004 545 97 24)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5930121928936' AND nsn = '5930-12-192-8936'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-12-329-8784.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Switch'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Переключатель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Перемикач'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Interrupteur (A 001 820 26 10)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Switch (A 001 820 26 10)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5930123298784' AND nsn = '5930-12-329-8784'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5930-12-329-8785.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Pressure sensor'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Датчик давления/температуры'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Датчик тиску/температури'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Capteur de pression/température (FAE 40740)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Pressure/temperature sensor (FAE 40740)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5930123298785' AND nsn = '5930-12-329-8785'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5945-12-329-0785.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Control unit'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электронный блок управления'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електронний блок керування'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Unité de contrôle électronique (008 545 21 32)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Electronic control unit (008 545 21 32)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5945123290785' AND nsn = '5945-12-329-0785'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5999-12-159-7809.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Circuit board'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электронная плата'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електронна плата'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Carte électronique (circuit imprimé)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Electronic circuit board'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5999121597809' AND nsn = '5999-12-159-7809'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5999-12-301-0143.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Circuit board'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электронная плата'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електронна плата'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Carte électronique (circuit imprimé)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Electronic circuit board'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5999123010143' AND nsn = '5999-12-301-0143'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-5999-12-301-1471.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Circuit board'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электронная плата с разъёмом'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електронна плата з роз''ємом'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Carte électronique avec connecteur ERNI'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Electronic board with ERNI connector'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5999123011471' AND nsn = '5999-12-301-1471'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-6620-12-355-3159.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Sensor'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Датчик с 3-контактным разъёмом'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Датчик з 3-контактним роз''ємом'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Capteur à connecteur 3 broches'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'Sensor with 3-pin connector'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6620123553159' AND nsn = '6620-12-355-3159'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET image_key = '/images/products/verifie-nsn-9390-12-300-6963.jpg',
       name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CV boot kit'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Комплект пыльника ШРУСа'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комплект пильовика ШРУСа'),
       spec_fr = COALESCE(NULLIF(btrim(spec_fr), ''), 'Kit de soufflet de cardan (Spidan 26211)'),
       spec_en = COALESCE(NULLIF(btrim(spec_en), ''), 'CV joint boot kit (Spidan 26211)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '9390123006963' AND nsn = '9390-12-300-6963'
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
