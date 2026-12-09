-- Visuels de l'ancienne marque retirés du catalogue (2/2).
--
-- La migration 0028 devait traiter les 24 copies identiques du logo
-- `*-adsiz-tasarim-97.jpg` ; ses codes ont été établis sur une liste de
-- référence différente de celle de la base et n'ont rien vidé. Cette migration
-- reprend les fiches qui pointent encore vers ces copies, relevées sur la base.
--
-- Le logo est reconnu par le contenu du fichier (empreinte identique pour les
-- 24 copies), pas par son nom : une copie nommée autrement est couverte aussi.
-- Les fichiers restent sur le disque ; `image_key` passe à NULL et le visuel
-- de secours de `ProductVisual` prend le relais.
--
-- Rejouable : ne touche que les fiches dont l'image est encore le logo.

UPDATE "products" SET image_key = NULL WHERE "code" IN (
  '2510003143585', '2520000156686', '2590009184187', '289YCNH33X', '2910008811039',
  '3110001567971', '3110005545922', '3AMXCFCWY1', '3SK961NS48', '3TDHVRY1H4', '4710007013875',
  '4730009144713', '5305007029070', '5305007254098', '5330001873638', '5340002821653',
  '5342006797998', '5360007248222', '5530006799791', '5945008935458', 'AQYGSZJSWH',
  'C7KLD7QJTB', 'GDRNXLHY1M', 'HKXNDPJL67', 'M7NARZUEGX'
);
