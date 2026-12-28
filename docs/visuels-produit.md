# Visuels produit — inventaire et état

Suivi de l'issue #20. Le détail référence par référence est dans [`visuels-produit.csv`](./visuels-produit.csv) (une ligne par référence active, 3 533 lignes, séparateur `;`, ouverture directe dans Excel).

## Où en est le catalogue

| État | Références | Part |
|---|---:|---:|
| Conservée — image correcte, rattachée à la bonne référence | 1035 | 29 % |
| Douteuse — un même fichier illustre plusieurs références | 296 | 8 % |
| À traiter — définition faible (côté court < 400 px) | 101 | 3 % |
| Introuvable — aucune image source | 2101 | 59 % |
| **Total** | **3533** | |

## Ce qui a été corrigé

Migration `0028_nettoyage_visuels_produit.sql`, rejouable, sans suppression de fichier :

- **25 références affichaient le logo de l'entreprise** à la place d'une pièce (`214-adsiz-tasarim-97.jpg` et ses copies). Aucune source correcte n'existe pour ces références : `image_key` repasse à `NULL` et le visuel technique de secours de `ProductVisual` prend le relais. Aucune photo n'est inventée.
- **14 références pointaient vers une vignette `_min`** (5 à 9 Ko, largeur ~240 px) alors que la version pleine résolution du même visuel dormait dans le dossier : le rattachement utilise désormais la version lisible.
- Les fichiers sources restent en place, intacts : la migration ne change que la colonne `image_key`.

## L'ancien logo, retiré du catalogue (migration `0029`)

Un deuxième lot montrait encore le logo de l'ancienne marque (« MES SAVUNMA », carré doré et gris) : **277 fiches**, en plus des 24 déjà traitées par la migration `0028`. La migration `0029_retrait_visuels_ancienne_marque.sql` passe leur `image_key` à `NULL`, avec la même règle que la première — rien n'est supprimé du disque, et une photo choisie depuis Admin → Média n'est jamais écrasée. Les fiches concernées affichent désormais le visuel de secours de `ProductVisual`.

Les photos de pièces prises par le fournisseur `kkairis-depot` **ne sont pas** concernées : ce sont de vraies pièces, pas le logo.

## Vérification sur la base, et ce qu'elle a révélé

Contrôle fait directement sur la base locale (`messavunma-db`) :

| Contrôle | Résultat |
|---|---|
| Références en base | **3 561** — le catalogue affiche bien 3 561 résultats (`products.paged`) |
| Fiches montrant le logo `*-adsiz-tasarim-97.jpg` | 24 (toutes corrigées par `0028`, réécrite) |
| Fiches pointant vers un autre visuel de marque | 277 (traitées par `0029`) |
| Fiches dont l'image n'existe pas sur le disque | 39 (traitées par `0030`) |

Trois défauts trouvés en comparant le fichier de migration au contenu réel :

1. **`0028` ne visait pas le bon fichier.** Ses 25 codes correspondaient à des
   photos de pièces, pas au logo : la migration aurait vidé 25 fiches correctes
   sans retirer le logo. Le logo est en réalité en 24 copies identiques de
   `*-adsiz-tasarim-97.jpg`, repérées par leur contenu (empreinte MD5), pas par
   leur nom. `0028` a été réécrite sur ces 24 codes.
2. **Une vignette mal classée dans `0029`** (`2520000156686`) : sa vignette
   `_min` est remplacée par la version pleine résolution par `0028`, la vider
   aurait perdu cette correction.
3. **39 fiches pointaient vers un fichier absent** (`*-mes-defense-*.jpg`). Le
   visiteur voyait un cadre vide le temps de l'échec de chargement ; `0030`
   les envoie directement au visuel de secours.

## Application sur la base (faite)

`npm run db:migrate` a été lancé sur la base locale. Le journal
`drizzle/migrations/meta/_journal.json` ne listait pas `0028` à `0030` : sans
inscription, `drizzle-kit` les ignorait en silence et `/api/health` les
signalait comme « non appliquées ». Les quatre migrations y sont désormais
inscrites, puis appliquées.

| Contrôle | Avant | Après |
|---|---|---|
| Migrations appliquées | 24 | **31** |
| Fiches montrant le logo | 26 | **0** |
| Fiches pointant vers un visuel de marque | 305 | **0** |
| Fiches dont l'image est absente du disque | 39 | **0** |
| Fiches avec image | 1 471 | **1 138** |
| Fiches au visuel de secours | 2 090 | **2 423** |
| Références au catalogue | 3 561 | **3 561** |

Aucune fiche n'est supprimée : seules les colonnes `image_key` des fiches
concernées repassent à NULL. Les fichiers restent sur le disque.

## Nom de plateforme dans les quatre langues

Le contrôle des captures FR / AR / EN a montré un reste de turc dans les cartes
et les fiches : « Diğer Ürünler ». Le catalogue stocke `products.platform` en
turc (libellé historique), alors que les rameaux `product_categories` portent
leur nom dans les quatre langues.

Correctif : `product_categories.name_en` (migration `0032`), puis rapprochement
du nom de plateforme avec le rameau correspondant dans `Products.tsx`,
`Home.tsx` et `ProductDetail.tsx`. Résultat : « Other Products » en anglais,
« منتجات أخرى » en arabe, « M 911 Series », « M Series Trucks », « Recovery
Vehicle, M51/M74/M88 » là où le turc restait affiché.

`/api/health` annonce encore 33 migrations attendues pour 31 appliquées : les
2 restantes sont `0028_traductions_catalogue` (générée par
`scripts/build-product-translations.mjs`, non appliquée à dessein) et une
migration antérieure jamais inscrite au journal. Ce compteur ne bloque pas
l'application.

## Cadre commun et filigrane

Les photos du catalogue viennent du site d'origine, dans des formats très différents (500×500 pour 974 fichiers, 600×450, 354×600, 600×600…) et sur des fonds tout aussi variés. `ProductVisual` les présente toutes dans le **même cadre** : même rapport (16/10 dans les cartes), même fond de papier tramé, même filet d'angle, et la marque Semel en filigrane à 10 % d'opacité dans le coin. La photo, elle, est contenue dans le cadre (`object-contain`) et garde sa propre forme : elle n'est jamais rognée et son fond n'est pas repeint, ce qui trahirait le montage. Les fichiers image sont désormais **retravaillés en amont**, une fois pour
toutes, par `scripts/python/visuels_produit.py` : carré 760 × 760 px, qualité 72,
fond commun (dégradé bleu clair + trame technique), filet intérieur, filigrane
Semel dans le coin bas-droit. La photo entière est contenue dans la zone utile
(97 % de la largeur) : aucune pièce n'est coupée. `ProductVisual` se contente
alors de poser ce fichier dans son cadre, sans ombre ni filet supplémentaire,
pour ne pas doubler le montage.

```bash
python scripts/python/visuels_produit.py --check          # diagnostic
python scripts/python/visuels_produit.py --out client/public/images/products
```

**Originaux conservés** : `archive/visuels-origine-2026-12/products/`
(1 462 fichiers, 36,3 Mo). Le traitement est réversible : on recopie les
originaux puis on relance le script.

**Uniformisation à l'envoi (admin)** : dans Admin → Médias, la case
« Conformer l'image à la charte » (cochée par défaut) passe chaque image
téléversée par `scripts/python/visuel_upload.py` via
`server/visuel-service.ts` : même cadre 760 px, même fond, même filigrane, et
**détourage tenté** du fond. Le détourage n'est gardé que s'il est propre —
fond repéré sur le bord le plus uniforme, sujet compact, contour franc ;
sinon la photo est posée telle quelle sur le cadre. Une pièce mitée n'est
jamais publiée. Le serveur a besoin de Python + Pillow
(`pip install pillow`, ou `PYTHON_BIN` pour désigner l'interpréteur).

**Lot complet (2026-12)** : le détourage a été relancé sur les 1 462 photos
du catalogue — **970 détourées** proprement, **492 laissées telles quelles**
(plans techniques au trait, sachets métallisés, fonds non exploitables),
**0 échec**. Les originaux restent dans `archive/visuels-origine-2026-12/` :

```bash
python scripts/python/visuel_upload.py --lot archive/visuels-origine-2026-12/products client/public/images/products
```

Trois règles apprises sur ce lot, toutes dans le script :
- le fond se repère sur le **bord le plus uniforme**, jamais sur toute l'image ;
- un **dessin au trait** (plan NSN) n'est pas détouré — il n'a pas de fond à
  retirer, et le découper rognait le schéma ;
- le **filigrane** se pose dans un coin où la photo ne met rien (alpha ≈ 0),
  sinon il passait par-dessus la pièce.

**Zoom** : sur la fiche produit, la photo est un bouton qui ouvre
`client/src/components/ImageLightbox.tsx` — molette qui zoome sous le curseur,
boutons + / − / reset, déplacement par glisser quand on est zoomé, double-clic
1× / 2×, clavier `+` `−` `0` `Échap`, focus rendu à la vignette à la fermeture.

## Ce qui reste à faire, et pourquoi je ne le fais pas sans vous

**296 références « douteuses »** partagent un même fichier avec d'autres. 258 fichiers sont concernés : 134 paires, puis des groupes de 3 à 36 références (36 références partagent une seule photo, 24 en partagent une autre…). Ces pièces sont vraisemblablement de la même famille, mais **je ne peux pas décider que la photo montre bien chacune d'elles** : l'issue l'interdit explicitement (« ne pas associer une pièce à partir d'une simple ressemblance »). Deux options : les garder (utile au visiteur, imprécis) ou les vider comme le logo (honnête, mais 296 fiches passent au visuel de secours). À trancher par vous.

**101 références « à traiter »** ont une image dont le côté court fait moins de 400 px. Aucune n'a de source meilleure dans le dépôt : les agrandir donnerait une image floue. Il faut une nouvelle prise de vue ou un fichier d'origine.

**2 101 références n'ont aucune image.** Le visuel de secours les couvre déjà. Rien à inventer : la liste est dans le CSV pour la prise de vue.

**66 fichiers du dossier ne sont rattachés à aucune référence** (dont 5 doublons exacts d'une image déjà utilisée). Aucun n'a pu être apparié par son NSN à une référence sans photo : je ne les ai donc pas rattachés à l'aveugle. Ils restent en place.

## Poids et format

Les 1 462 fichiers du dossier pèsent 34 Mo au total, 22 Ko en médiane, 69 Ko au maximum : **aucun ne dépasse la limite de 250 Ko** de l'issue. Le format est JPEG partout. Une conversion WebP allégerait d'environ un tiers, mais elle n'est pas nécessaire ici et toucherait 1 462 fichiers : elle attend votre accord.

## Photos NSN manquantes : reprise chez kkairis.com

`scripts/source-kkairis-images.ts` rapproche les fiches sans image de leur page
produit chez kkairis.com (sitemaps du fournisseur, appariement par NSN),
télécharge la photo, la passe par la charte (`scripts/python/visuel_upload.py` :
carré 760 px, fond commun, filigrane, détourage prudent), puis la publie :

- la première photo devient `products.image_key` (`/images/products/kkairis-nsn-<NSN>.jpg`) ;
- les photos suivantes vont dans la galerie de la fiche (`media`, dossier
  `produit-<code stock>`, comme un envoi depuis Admin → Produits) ; la fiche
  publique affiche alors plusieurs vignettes, images ou vidéos MP4.

Rien n'est écrasé : seules les fiches dont `image_key` est vide sont touchées.
Le script est rejouable : un fichier déjà présent n'est pas retéléchargé.

Filigrane kkairis : le fichier « original » (`.../photo.jpg`) porte une
mosaïque du logo « KK AIRIS PARTS ». Les tailles intermédiaires générées par
WordPress (768, 1024, 1038 px…) sont propres. Le script lit donc l'API média
de kkairis (`/wp-json/wp/v2/media?search=...`) et télécharge la plus grande
variante non « full » de 600 à 1100 px de large (cache :
`kkairis-media-cache.json` dans le dossier temporaire). Le NSN noir imprimé en
bas de photo reste : il est dans toutes les tailles.

Pour reprendre en propre des photos déjà publiées (mêmes noms de fichiers, la
base n'est pas touchée) :

```bash
./node_modules/.bin/tsx scripts/source-kkairis-images.ts --limite 10   # essai
./node_modules/.bin/tsx scripts/source-kkairis-images.ts               # tout
./node_modules/.bin/tsx scripts/source-kkairis-images.ts --refaire     # sans filigrane
```

Résultat sur la base de développement (21 décembre 2026) :

| Contrôle | Avant | Après |
|---|---:|---:|
| Fiches du catalogue | 3 564 | 3 564 |
| Fiches sans image | 2 426 | **1 590** |
| Fiches NSN sans image | 1 053 | **217** |
| Fiches avec photo kkairis | 0 | **836** |

819 NSN avaient une page chez kkairis (836 fiches, un NSN pouvant servir
plusieurs fiches) : 819 photos principales et 18 deuxièmes photos de galerie,
837 fichiers au total (52 Mo). Les 217 fiches NSN restantes n'ont pas de page
kkairis : elles gardent le visuel de secours.

## Comment reprendre

1. Ouvrir `visuels-produit.csv`, filtrer sur `etat`.

2. Pour `douteuse` : dire, fichier par fichier, si la photo illustre bien toutes les références qui la partagent, ou seulement la première.

3. Pour `a_traiter` et `introuvable` : fournir les visuels ; ils se rattachent par le code produit, sans toucher au code du site.

4. Après chaque lot : `UPDATE products SET image_key = …` par code, puis régénérer ce manifeste.

## Manifeste de provenance (issue #20)

`scripts/build-visuels-manifest.mjs` produit, à partir de l'inventaire
`visuels-produit.csv` et du dossier `client/public/images/products` :

- `docs/visuels-produit-provenance.csv` — une ligne par référence active avec
  `source`, `licence`, `fichier_present`, `ko` et `note_provenance` ;
- `docs/visuels-produit-provenance.json` — même contenu, structuré.

La provenance est déduite du **préfixe du fichier** (`kkairis-nsn-`,
`verifie-nsn-`, `web-nsn-`, `bing-`, `wbparts-`, `nsnlookup-`), jamais d'une
ressemblance visuelle. Un préfixe non reconnu reste `inconnue` ; un visuel
`*-adsiz-tasarim-*` est classé `logo_marque` (pas une pièce). Les fichiers
`web-nsn-` restent `non_verifiee` et ne sont jamais affichés.

```bash
node scripts/build-visuels-manifest.mjs          # régénère le manifeste
node scripts/build-visuels-manifest.mjs --check  # résumé par source
```

Les lots historiques numérotent les fichiers (`002-kkairis-depot-…`) : le
numéro de lot est retiré avant de lire le préfixe. Le manifeste du 28 décembre
2026 classe ainsi 16 photos `kkairis`, 280 visuels de marque et 1 136 préfixes
inconnus sur les 3 533 lignes de l’inventaire.

## Audit des images dans l’administration

Administration → Produits → **Audit des images** classe les visuels des fiches
actives à partir du préfixe du fichier (aucune reconnaissance visuelle) et
propose une action par état : sans photo, visuel de famille, visuel de marque,
non vérifiée (`web-nsn-*`, `bing-*`), provenance inconnue, à confirmer
(`kkairis`, `verifie`, `wbparts`, `nsnlookup`, médias internes).

- Chaque ligne montre le code, le NSN, la source, la licence supposée et
  l’action recommandée.
- Les filtres par état et la pagination permettent de traiter les lots ; les
  compteurs couvrent toutes les fiches actives.
- Une image non vérifiée ou un visuel de marque n’est jamais compté comme photo
  utilisable dans l’audit SEO.
- Retirer un filigrane ne contourne pas les droits : remplacer l’image par une
  source autorisée ou garder le visuel de famille.
