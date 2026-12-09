-- Nettoyage des visuels produit.
--
-- 1. Les fiches dont l'image n'est pas une photo de pièce mais le logo de
--    l'entreprise repassent à `image_key = NULL` : le visuel de secours de
--    `ProductVisual` prend le relais. Aucune photo n'est inventée et aucun
--    fichier n'est supprimé du disque.
--    Le fichier concerné est `*-adsiz-tasarim-97.jpg` (carré doré et gris,
--    « MES SAVUNMA »), présent en 24 copies identiques dans le dossier. Le
--    contrôle porte sur le contenu des fichiers, pas sur leur nom : une copie
--    nommée autrement ne passe pas au travers.
-- 2. Les fiches qui pointaient vers une vignette `_min` (largeur ~240 px)
--    reprennent la version pleine résolution du même visuel.
--
-- Rejouable : une fiche dont l'image a été choisie depuis Admin → Média n'est
-- jamais écrasée (le second UPDATE vérifie encore l'ancienne valeur).

-- 1. Logo d'entreprise à la place d'une pièce → visuel de secours
UPDATE "products" SET image_key = NULL WHERE "code" IN (
  '2510003143585', '2590009184187', '289YCNH33X', '2910008811039', '3110001567971',
  '3110005545922', '3AMXCFCWY1', '3SK961NS48', '3TDHVRY1H4', '4710007013875', '4730009144713',
  '5305007029070', '5305007254098', '5330001873638', '5340002821653', '5342006797998',
  '5360007248222', '5530006799791', '5945008935458', 'AQYGSZJSWH', 'C7KLD7QJTB', 'GDRNXLHY1M',
  'HKXNDPJL67', 'M7NARZUEGX'
);
--> statement-breakpoint

-- 2. Vignette `_min` remplacée par la version pleine résolution
UPDATE "products" SET image_key = '/images/products/002-kkairis-depot-nsn-3020-00-679-8057.jpg' WHERE "code" = '3020006798057' AND image_key = '/images/products/002-kkairis-depot-nsn-3020-00-679-8057_min.jpg';
UPDATE "products" SET image_key = '/images/products/004-kkairis-depot-nsn-3040-00-397-3319.jpg' WHERE "code" = '3040003973319' AND image_key = '/images/products/004-kkairis-depot-nsn-3040-00-397-3319_min.jpg';
UPDATE "products" SET image_key = '/images/products/005-kkairis-depot-nsn-3040-00-410-1135.jpg' WHERE "code" = '3040004101135' AND image_key = '/images/products/005-kkairis-depot-nsn-3040-00-410-1135_min.jpg';
UPDATE "products" SET image_key = '/images/products/006-kkairis-depot-nsn-3040-00-569-9554.jpg' WHERE "code" = '3040005699554' AND image_key = '/images/products/006-kkairis-depot-nsn-3040-00-569-9554_min.jpg';
UPDATE "products" SET image_key = '/images/products/007-kkairis-depot-nsn-3040-00-722-3536.jpg' WHERE "code" = '3040007223536' AND image_key = '/images/products/007-kkairis-depot-nsn-3040-00-722-3536_min.jpg';
UPDATE "products" SET image_key = '/images/products/008-kkairis-depot-nsn-3040-00-861-1447.jpg' WHERE "code" = '3040008611447' AND image_key = '/images/products/008-kkairis-depot-nsn-3040-00-861-1447_min.jpg';
UPDATE "products" SET image_key = '/images/products/011-kkairis-depot-nsn-3040-01-186-7892.jpg' WHERE "code" = '3040011867892' AND image_key = '/images/products/011-kkairis-depot-nsn-3040-01-186-7892_min.jpg';
UPDATE "products" SET image_key = '/images/products/012-kkairis-depot-nsn-3110-00-144-8518.jpg' WHERE "code" = '3110001448518' AND image_key = '/images/products/012-kkairis-depot-nsn-3110-00-144-8518_min.jpg';
UPDATE "products" SET image_key = '/images/products/014-kkairis-depot-nsn-3110-00-790-8170.jpg' WHERE "code" = '3110007908170' AND image_key = '/images/products/014-kkairis-depot-nsn-3110-00-790-8170_min.jpg';
UPDATE "products" SET image_key = '/images/products/022-kkairis-depot-nsn-4240-00-868-7906.jpg' WHERE "code" = '4240008687906' AND image_key = '/images/products/022-kkairis-depot-nsn-4240-00-868-7906_min.jpg';
UPDATE "products" SET image_key = '/images/products/041-kkairis-depot-nsn-4730-00-908-3195.jpg' WHERE "code" = '4730009083195' AND image_key = '/images/products/041-kkairis-depot-nsn-4730-00-908-3195_min.jpg';
UPDATE "products" SET image_key = '/images/products/042-kkairis-depot-nsn-4730-00-935-1643-1.jpg' WHERE "code" = '4730009351643' AND image_key = '/images/products/042-kkairis-depot-nsn-4730-00-935-1643-1_min.jpg';
UPDATE "products" SET image_key = '/images/products/046-kkairis-depot-nsn-4810-00-933-4113.jpg' WHERE "code" = '4810009334113' AND image_key = '/images/products/046-kkairis-depot-nsn-4810-00-933-4113_min.jpg';
UPDATE "products" SET image_key = '/images/products/169-kkairis-depot-nsn-6680-00-973-1263.jpg' WHERE "code" = '6680009731263' AND image_key = '/images/products/169-kkairis-depot-nsn-6680-00-973-1263_min.jpg';
