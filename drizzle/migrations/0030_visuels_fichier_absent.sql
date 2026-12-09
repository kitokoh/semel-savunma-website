-- Visuels pointant vers un fichier absent du disque.
--
-- 39 fiches référencent un fichier qui n'existe pas dans
-- `client/public/images/products/` (série `*-mes-defense-*.jpg`). Le navigateur
-- affichait donc un cadre vide, puis le visuel de secours après l'échec de
-- chargement — un aller-retour inutile et une fiche qui paraît cassée.
--
-- `image_key` repasse à NULL : la fiche affiche directement le visuel de
-- secours. Aucun fichier n'est créé ni supprimé : si la photo d'origine est
-- retrouvée un jour, il suffit de la replacer dans le dossier et de rattacher
-- la fiche depuis Admin → Catalogue.
--
-- Rejouable : ne touche que les fiches dont l'image est encore l'un de ces
-- fichiers manquants.

UPDATE "products" SET image_key = NULL WHERE "code" IN (
  '2510007673152', '2520000156686', '2520000453230', '2520006799634', '2520007673145',
  '2520008309784', '2530007732138', '2530009628337', '2540006783170', '2540006798046',
  '2590007821753', '2910007402171', '2910008844802', '2920001522264', '2920003537216',
  '2920007359542', '2920009725378', '2940001268611', '2940006799726', '3020009089499',
  '3030011337967', '3040006788440', '3040007824189', '3130007818903', '4520004561575',
  '4730005411578', '5305007262568', '5306008809786', '5315008020240', '5330006797021',
  '5330006799248', '5330008045694', '5330008061028', '5330008768560', '5360007116174',
  '5365000889876', '5365006213192', '5930007522766', '5945006902707'
);
