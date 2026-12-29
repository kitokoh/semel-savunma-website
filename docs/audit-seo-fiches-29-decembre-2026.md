# Audit SEO des fiches produit — relevé du 29 décembre 2026

Relevé lu sur la base locale `127.0.0.1:5433/messavunma` (table `products`, fiches
`active = true`). Il actualise [l’audit du 22 décembre](./audit-seo-fiches.md), qui
portait sur 5 394 fiches. Ce relevé ne certifie pas
l’état du VDS : avant toute release, lire `/api/health` puis sauvegarder la base
hors du VDS.

## Compteurs

| Indicateur | 22 déc. | 29 déc. | Effet |
|---|---:|---:|---|
| Fiches actives | 5 394 | **5 457** | — |
| Titre au-delà de 60 caractères | 1 996 | **9** | Le titre ne déborde plus dans les résultats |
| Nom réduit à une référence | 233 | **294** | Fiche sans nom lisible |
| NSN recopié en tête du nom | 143 | **8** (5 reprises depuis) | Le titre commence par des chiffres |
| Nom mêlé de grec | 72 | **0** | Réglé |
| Plateforme en turc dans une page étrangère | 258 | **346** | Voir ci-dessous : traduite à l’affichage |
| Description sous 160 caractères | 10 | **28** (4 reprises depuis) | Peu de matière à citer |
| Description absente | 0 | **0** | — |
| Nom anglais absent | 236 | **0** | Réglé |
| Nom russe absent | 263 | **0** | Réglé |
| Nom ukrainien absent | 2 050 | **0** | Réglé |
| NSN absent | 1 409 | **1 202** | Pas de référence internationale |
| P/N absent | 2 259 | **2 061** | Pas de référence constructeur |
| Photo absente | 1 847 | **1 537** | Pas d’aperçu dans les résultats ni les partages |

## Ce qui reste à traiter

### 1. Plateforme en turc — 346 fiches, mais déjà corrigée à l’affichage

Les 346 fiches portent toutes la plateforme `Diğer Ürünler`, valeur du lexique
`product_platforms` qui est traduite par `platformLabel` (`server/seo.ts`) :
« Autres produits » en français, « Other Products » en anglais, « Прочие
изделия » en russe, « Інші вироби » en ukrainien. Le HTML public, les données
structurées et les descriptions ne publient donc plus le turc (test
`server/seo.test.ts`). **Aucune correction de données n’est nécessaire** ; le
chiffre de 346 est un compteur de données brutes, pas un défaut visible.

Répartition : mécanique 173, électromécanique 73, hydraulique 36, électronique
29, moteur 28, structure 6, transmission 1.

Trois plateformes seulement restent hors lexique (`LEOPARD 1A5`, `Hummer`,
`M109 A1, A2 / M110 A1, A2`, une fiche chacune) : à ajouter au lexique si on
veut la traduction, sans effet mesurable aujourd’hui.

### 2. Nom réduit à une référence — 294 fiches

Exemples : `STK-2KZHIBXL` → « Transmission », `6150123290108` → « Faisceau »,
`STK-DK9CP3MF` → « Relais », `YYT8SPK69Y` → « Bougie ».

Répartition : mécanique 194, électromécanique 28, électronique 23, moteur 22,
hydraulique 19, structure 8.

Ce sont des noms d’un seul mot (448 fiches actives n’ont pas d’espace dans leur
nom), pas des noms égaux au code ou au NSN (0 fiche dans les deux cas). Une
reprise par famille est possible à partir de `category` et `platform`, mais elle
écrit un libellé qui n’est pas vérifié sur la pièce : à valider par lot, comme
le prévoit l’issue #156.

### 3. NSN en tête du nom — 5 fiches reprises, 1 à trancher

Cinq fiches portaient le NSN en tête de leur nom dans les six langues :
`1015121435512` (« 100109 3100 1015 12 143 5512 … »), `1055010920717`,
`5945001162707`, `5945012494761`, `5945014117118`. **Reprises le 29 décembre**
par `scripts/retirer-nsn-noms.ts --prefixe` : le NSN est retiré du nom (il reste
dans la colonne `nsn`), les autres références restent dans le nom
(« JC J2A 003 M6106 19 014 RELAY »).

Restent deux cas :

- `6110121786396` : son nom n'est **que** le NSN et une référence
  (« 6110 12 178 6396 D 1510 »). Le retrait ne laisserait que « D 1510 »,
  insuffisant comme nom : la fiche est laissée telle quelle, à renommer à la
  main quand la pièce sera identifiée.
- 12 fiches portent « NSN … » **en fin** de nom (« Pièce mécanique — M/S 290GDT
  — NSN 2460102001 », « LEVER,MANUAL CONTROL NSN: 3040- 00-839-0150 »,
  `C9P2R5QQGY`, `TQ5PDG82B4`, `5935010998354`…). Le NSN n'est pas en tête : hors
  de ce lot, et le retrait demanderait de vérifier chaque libellé.

### 4. Titre au-delà de 60 caractères — 9 fiches

Exemples : « Teledyne 902-18 Double Double inverseur 6V 8 Goupille vers-5
Circuit imprimé Relais » (83 caractères), « Gyroscope-Commande de vol-N2x00A/D
Gyroscope-Commande de vol-N1x00A/D Jiroskoplar » (81). Le rendu borne déjà le
titre à 60 caractères (`productTitle`), donc l’effet SEO est limité ; ce sont
des libellés à raccourcir à la main, pas une urgence.

### 5. Description sous 160 caractères — 28 fiches, dont 4 reprises

Quatre fiches ne portaient que la référence : `5945000798667` → « P/N 10922694 »,
`6645004205072` → « P/N 11640392 », `1015010103284` → « P/N 11608338 »,
`6110000688498` → « P/N 11608361 » (12 caractères chacune, en `spec_fr`,
`spec_tr`, `spec_en`, `spec_ar` et `spec_ru`). **Reprises le 29 décembre** par
`scripts/decrire-fiches.ts`, qui détecte désormais une description réduite à la
référence (`isReferenceOnly`, `shared/catalogue-terminologie.ts`) et la remplace
par la description factuelle du catalogue. Contrôle après écriture : 0
description « P/N … » seule, 4 fiches à 210–214 caractères. Les 24 autres
descriptions courtes (dont « Sous-ensemble monté », « 24 V · groupe moteur »)
sont des textes rédigés à la main et restent tels quels.

### 6. Photos et références manquantes — inchangé, hors SEO technique

1 537 fiches sans photo, 1 202 sans NSN, 2 061 sans P/N : ces manques relèvent
des demandes fournisseurs déjà ouvertes (`docs/photos-fournisseurs-demandes/`,
`docs/part-numbers-fournisseurs-demandes/`), pas d’une correction de rédaction.

## Ordre de travail proposé

1. ~~**Descriptions réduites à la référence (4)** : étendre
   `scripts/decrire-fiches.ts`…~~ **Fait le 29 décembre** (prédicat
   `isReferenceOnly` + reprise des 4 fiches ; 0 restante).
2. ~~**NSN en tête du nom (8)** : retirer le préfixe quand `nsn` est renseigné.~~
   **Fait le 29 décembre** (5 fiches ; `6110121786396` laissée telle quelle,
   son nom n'étant que la référence).
3. **Noms d’un seul mot (294)** : reprise par famille, en lot séparé et validé
   fiche par fiche — c’est le vrai travail de l’issue #156.
4. **Titres > 60 (9)** : raccourcissement manuel, sans urgence.
5. **Lexique plateformes (3 fiches)** : à ajouter seulement si le fondateur veut
   la traduction de ces trois plateformes.

## Ce que le relevé ne prouve pas

Un relevé local ne dit rien de l’indexation réelle ni de la fiche Google :
c’est l’objet de l’issue #86 (Search Console, fiche d’établissement, consentement
et avis), qui se contrôle depuis un compte propriétaire.
