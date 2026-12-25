# Trouver les photos manquantes — toutes les pistes testées

Relevé du 22 décembre 2026 (base locale, `products`, fiches actives).

| Point | Nombre |
|---|---|
| Fiches actives | 5 495 |
| Avec photo | 3 724 |
| Sans photo | 1 771 |
| dont fiches kkairis (`sort_order >= 3479`) | 225 |
| dont avec un NSN | 399 |
| dont avec un P/N seulement | 1 496 |
| dont sans NSN ni P/N | 62 |

## Ce qui a été testé, et ce que ça donne

### 1. Sitemap kkairis (les 4 `product-sitemap*.xml`)

3 821 pages produit, 3 819 avec une image, **1 606 NSN → image**.

Résultat sur nos 407 fiches sans photo qui ont un NSN :
**8 vraies photos**, 255 renvoient vers un **placeholder `KAIRIS-PARTS-Depot-noImage-*.jpg`**
(photo générique « image non disponible » du fournisseur, sans valeur), 206 n'ont pas de page.

➜ Les 8 photos ont été récupérées, passées par la charte du catalogue et publiées
(`/images/products/kkairis-nsn-<NSN>.jpg`). Les 225 fiches kkairis restantes n'ont,
chez kkairis, **aucune photo** : leur page porte le placeholder `noImage`.

### 2. API WordPress de kkairis (`/wp-json/wp/v2/product`)

3 820 produits, `featured_media` par produit. Même résultat que le sitemap :
la photo du produit est soit une vraie photo, soit `noImage-*.jpg`.
Aucune photo « cachée » dans les galeries ou les médias attachés.
➜ Source épuisée.

### 3. Recherche par NSN dans l'API kkairis

La recherche renvoie parfois un produit **voisin** (NSN différent dans le slug) :
ex. chercher `0330-00-936-7175` renvoie `beltv-nsn-3030-00-936-7175`.
➜ Tout rapprochement par NSN doit être **vérifié sur le slug**, sinon on attribue
la photo d'une autre pièce.

### 4. Sitemap defencosa.com (12 sitemaps, 2 266 pages, 340 images)

1 605 NSN → image, mais **aucun recoupement** avec nos 407 fiches sans photo.
➜ Source inutile pour ce besoin.

### 5. aerobasegroup.com (75 sitemaps, pages `/nsn/<NSN>`)

Les pages NSN existent, mais **aucune image produit** dans le HTML
(uniquement le logo, les badges et les icônes du site).
➜ Source inutile.

### 6. dodparts.com, nationalstocknumber.info

Réponse **403** (protection anti-robot Cloudflare). Non exploitable sans compte.

### 7. Recherche d'images Bing / Google / DuckDuckGo / Yandex / Startpage / Mojeek

- Bing : renvoie des images **sans rapport** (résultats hors sujet).
- Google : page de résultats sans image exploitable.
- DuckDuckGo : `ETIMEDOUT` (accès bloqué depuis ce réseau).
- Yandex : HTTP 302 sans contenu.
- Startpage et Mojeek : pages sans lien image.

➜ Aucune de ces voies n'est utilisable en l'état.

### 8. SearXNG (`searxng.world`, sortie JSON) — la seule piste qui marche

Pour un NSN, la recherche renvoie des sites qui portent le NSN : `kkairis.com`,
`teknoyaman.com.tr`, `secretguardian.com`, `alkanteknoloji.com`, `bmg-parts.com`,
`mvpdefensetech.com`, `erdemasavunma.com`, `idessavunma.com`, `aerobasegroup.com`.

Test sur 30 fiches sans photo avec NSN, **filtre strict** (le nom du fichier image
doit contenir le NSN exact) : **1 photo exploitable**.
Sans filtre strict : 4 « photos » mais 3 faux positifs (logo, `nopic_image.png`,
`stock.jpg` d'un autre produit, image portant un **autre NSN**).

➜ Rendement réel ≈ **3 %** des fiches, et chaque photo doit être vue à l'œil
avant publication (la photo trouvée pour `1015-01-010-3284` porte le filigrane
du concurrent `TEKNOYAMAN DEFENSE` : à valider côté droit d'usage).

### 9. Recherche par P/N (1 496 fiches sans photo)

SearXNG sur un P/N nu renvoie des résultats **sans rapport**
(`11084401` → site du gouvernement britannique, PubMed, TASS…).
➜ Inexploitable : un P/N n'est pas unique, contrairement à un NSN.

### 10. Fiches sans NSN ni P/N (62 fiches)

Ce sont des lignes créées à la main (logiciels `SSW-*`, `STK-*`, noms génériques
`HALKA`, `COMPRESSOR`…). Aucune référence exploitable pour chercher une photo.
➜ À traiter au cas par cas par le client (photo fournisseur ou photo maison).

## Ce qui a été publié

| Fiche | Photo | Source |
|---|---|---|
| `2910-00-073-3010` | `kkairis-nsn-2910-00-073-3010.jpg` | kkairis |
| `2540-12-300-8968` | `kkairis-nsn-2540-12-300-8968.jpg` | kkairis |
| `5330-12-323-6303` | `kkairis-nsn-5330-12-323-6303.jpg` | kkairis |
| `2520-12-306-9371` | `kkairis-nsn-2520-12-306-9371.jpg` | kkairis |
| `5995-00-084-0793` | `kkairis-nsn-5995-00-084-0793.jpg` | kkairis |
| `5340-12-191-7315` | `kkairis-nsn-5340-12-191-7315.jpg` | kkairis |
| `4720-01-210-0484` | `kkairis-nsn-4720-01-210-0484.jpg` | kkairis |
| `2920-01-483-2291` | `kkairis-nsn-2920-01-483-2291.jpg` | kkairis |
| `1015-01-010-3284` | `web-nsn-1015-01-010-3284.jpg` | teknoyaman.com.tr (SearXNG) |

Toutes passées par `scripts/python/visuel_upload.py` (carré 760 px, fond du
catalogue, filigrane Semel). **9 fiches** gagnent une photo : 1 780 → 1 771 sans photo.

## Ce qu'il reste à faire

1. **SearXNG avec filtre strict**, sur les 399 fiches qui ont un NSN :
   rendement attendu ≈ 3 %, soit une dizaine de photos, **chacune à valider à l'œil**
   (filigranes de concurrents, droit d'usage).
2. **Les 1 496 fiches à P/N seul** : aucune recherche automatique fiable.
   Piste à ouvrir avec le client : demander les photos aux fournisseurs, ou
   photographier les pièces en stock.
3. **Les 62 fiches sans référence** : traitement manuel.
4. **Les 225 fiches kkairis sans photo** : la source est épuisée (placeholder
   `noImage` chez kkairis). Même conclusion que les relevés précédents.

## Mise à jour du 23 décembre 2026 — recherche Bing Images par NSN et P/N exact

Script : `node scripts/recherche-photos-web.mjs` (Bing Images, filtre strict sur
l'identifiant : NSN exact ou P/N exact dans l'URL de l'image, le titre ou la
page ; tout autre NSN écarté ; logos et placeholders écartés). Chaque image est
contrôlée à l'œil avant publication.

Sur les **394 fiches actives sans photo qui ont un NSN** :

| Étape | Nombre |
|---|---|
| Avec au moins un candidat | 222 |
| Sans aucun candidat | 172 |
| Candidat sans image téléchargeable | 43 |
| Image contrôlée à l'œil | 179 |
| **Photo retenue et publiée** | **119** |
| Rejetée (schéma, faux positif, étiquette seule, qualité) | 60 |

Les 119 photos sont passées par la charte du catalogue et publiées sous
`/images/products/verifie-nsn-<NSN>.jpg` (migration
`0083_photos_web_verifiees.sql`). Le catalogue passe de 1 764 à
**1 645 fiches actives sans photo**.

La liste complète (code, NSN, page source, image source) est dans
[`photos-web-verifiees.md`](./photos-web-verifiees.md). Les photos viennent de
pages publiques de fournisseurs : les droits d'utilisation restent à confirmer
avant diffusion commerciale.

Mise à jour finale (lot parallèle `bing-*` inclus, migration 0084) : il reste
**1 634 fiches actives sans photo** — 1 357 sans NSN exploitable (P/N seul ou
sans référence) et 277 avec un NSN sans photo publiée trouvée sur le web.
Voir la section « Corrections » de [](./photos-web-verifiees.md).


## Recherches complémentaires

Le fichier docs/photos-bing-tout.json contient aussi 280 résultats de recherche supplémentaires, sans validation visuelle complète. Ils restent des pistes de travail et aucune de ces images n'est intégrée au catalogue par ce relevé.

## 24 et 25 décembre 2026 — répartition du travail et chiffres actuels

### Travail demandé (Buffy)

- Nettoyage de 15 images non référencées (4 `bing-*`, 11 `verifie-nsn-*`).
- 16 photos vérifiées à l'œil (9 Bing, 7 WBParts), rattachées par la migration 0090.
- 10 photos vérifiées à l'œil (pages RFQ WBParts), rattachées par la migration 0092.
- Migration 0093 : retrait de 39 correspondances Kkairis non vérifiées à l'œil.
- Solution fiches sans NSN : [](./solution-fiches-sans-nsn.md), script `scripts/recherche-nsn-par-pn.mjs`.
- Recherche nsnlookup P/N → NSN terminée le 25 décembre 2026 : 1 306 fiches interrogées, 1 166 avec au moins un NSN candidat, 583 avec un seul candidat, 231 avec une photo candidate. Résultat : `docs/photos-nsnlookup-pn-a-valider.json`.
- Détail et sources : [relevé des photos web vérifiées](./photos-web-verifiees.md).

### Agent parallèle (MES Agent)

- 26 photos Bing, puis 60 + 14 photos Bing ; migration 0085 (M109) ; 114 noms français en majuscules.
- Migration 0090 : 39 correspondances Kkairis par rapprochement automatique NSN/P/N, non vérifiées à l'œil → retirées par la migration 0093.
- Migration 0091 : 135 clés `web-nsn-*` sans fichier remises à NULL, 1 clé remplacée.
- Listes fournisseurs `fiches-a-demander-fournisseurs-1736.csv` : antérieures aux migrations 0092 et 0093.
- Migrations 0094 (`7a65197`, 94 fiches) et 0095 (`a0cc736`, 92 fiches) : 186 fiches reçoivent un NSN et une photo nsnlookup, pris dans le JSON de la recherche. 27 fiches ont plusieurs NSN à P/N exact et 6 n'ont pas de P/N exact sur le NSN retenu : à contrôler à l'œil ou à retirer. Contrôle visuel non tracé.
- Les 96 rapprochements Bing ne sont rattachés à aucune fiche.

### Chiffres actuels (base locale, 25 décembre 2026, après migration 0095)

| Point | Nombre |
|---|---|
| Fiches actives | 5 397 |
| Avec photo | 3 818 |
| Sans photo | 1 579 |
| … dont avec un NSN | 398 |
| … dont sans NSN | 1 181 |

Ces chiffres datent du commit `a0cc736`. L'agent parallèle peut ajouter d'autres lots nsnlookup : revérifier la base avant de citer un chiffre.

Anciens chiffres, non comparables : 1 765 (après 0093, avant 0094 et 0095), 1 634 (23 décembre, comptait 135 clés sans fichier), 1 736 (après 0091, comptait 39 correspondances Kkairis non vérifiées), 1 726 (avant 0093).
