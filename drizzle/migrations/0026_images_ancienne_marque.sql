-- Ancienne marque retirée des visuels produit.
--
-- Les 39 fiches du catalogue qui pointaient vers un fichier nommé
-- `*-mes-defense-*.jpg` reçoivent une photo déjà publiée sur le site
-- (`/images/products/…`, même tranche NSN) : aucune image n'est inventée, et
-- plus aucune URL ne porte l'ancien nom.
--
-- Les migrations déjà appliquées ne se réécrivent pas : la 0021 a été corrigée
-- pour une installation neuve, et cette migration fait la même chose sur les
-- bases existantes (elle ne touche que les lignes encore sur un ancien fichier).

UPDATE "products" SET image_key = '/images/products/105-nsn3120-00-491-0314-84.jpg' WHERE "code" = '2510007673152' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/214-adsiz-tasarim-97.jpg' WHERE "code" = '2520000156686' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/714-adsiz-tasarim-2024-05-18t134349-280.jpg' WHERE "code" = '2520000453230' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/938-adsiz-tasarim-2024-05-20t185313-272.jpg' WHERE "code" = '2520006799634' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/547-adsiz-tasarim-2024-05-14t162744-710.jpg' WHERE "code" = '2520007673145' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/386-nsn3120-00-491-0314-2024-07-10t193934-870.jpg' WHERE "code" = '2520008309784' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/387-nsn3120-00-491-0314-2024-07-10t200732-397.jpg' WHERE "code" = '2530007732138' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/295-nsn3120-00-491-0314-2024-07-09t220458-433.jpg' WHERE "code" = '2530009628337' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/296-nsn3120-00-491-0314-2024-07-09t220738-722.jpg' WHERE "code" = '2540006783170' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/330-nsn3120-00-491-0314-2024-07-10t141226-490.jpg' WHERE "code" = '2540006798046' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/278-nsn3120-00-491-0314-2024-07-09t204516-292.jpg' WHERE "code" = '2590007821753' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/406-bf10003.jpg' WHERE "code" = '2910007402171' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/079-nsn3120-00-491-0314-66.jpg' WHERE "code" = '2910008844802' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/282-nsn3120-00-491-0314-2024-07-09t210150-482.jpg' WHERE "code" = '2920001522264' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/518-nsn3120-00-491-0314-2024-07-11t192004-461.jpg' WHERE "code" = '2920003537216' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/978-adsiz-tasarim-2024-05-20t214906-267.jpg' WHERE "code" = '2920007359542' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/281-nsn3120-00-491-0314-2024-07-09t205753-983.jpg' WHERE "code" = '2920009725378' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/897-nsn3120-00-491-0314-2024-07-25t124909-788.jpg' WHERE "code" = '2940001268611' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/979-adsiz-tasarim-2024-05-20t215127-196.jpg' WHERE "code" = '2940006799726' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/422-dq00761.jpg' WHERE "code" = '3020009089499' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/998-adsiz-tasarim-2024-05-20t222831-306.jpg' WHERE "code" = '3030011337967' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/292-nsn3120-00-491-0314-2024-07-09t215557-387.jpg' WHERE "code" = '3040006788440' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/791-nsn3120-00-491-0314-2024-07-24t174146-608.jpg' WHERE "code" = '3040007824189' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/243-adsiz-tasarim-2024-10-02t105053-617.jpg' WHERE "code" = '3130007818903' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/747-nsn3120-00-491-0314-2024-07-22t194117-828.jpg' WHERE "code" = '4520004561575' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/426-nsn3120-00-491-0314-2024-07-11t132137-358.jpg' WHERE "code" = '4730005411578' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/705-adsiz-tasarim-2024-05-18t131730-193.jpg' WHERE "code" = '5305007262568' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/051-cf10094-28.jpg' WHERE "code" = '5306008809786' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/432-cf10094-32.jpg' WHERE "code" = '5315008020240' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/213-adsiz-tasarim-2024-10-02t150524-942.jpg' WHERE "code" = '5330006797021' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/778-cf10094-16.jpg' WHERE "code" = '5330006799248' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/184-adsiz-tasarim-2024-10-03t111649-871.jpg' WHERE "code" = '5330008045694' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/546-cf10013.jpg' WHERE "code" = '5330008061028' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/547-nsn3120-00-491-0314-2024-07-12t145505-283.jpg' WHERE "code" = '5330008768560' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/652-cf10094-8.jpg' WHERE "code" = '5360007116174' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/617-cf10094-3.jpg' WHERE "code" = '5365000889876' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/722-nsn3120-00-491-0314-2024-07-21t215942-594.jpg' WHERE "code" = '5365006213192' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/088-au10004.jpg' WHERE "code" = '5930007522766' AND "image_key" LIKE '%-mes-defense-%';
--> statement-breakpoint
UPDATE "products" SET image_key = '/images/products/088-au10004.jpg' WHERE "code" = '5945006902707' AND "image_key" LIKE '%-mes-defense-%';
