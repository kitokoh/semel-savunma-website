# Relevé catalogue — branche `catalogue` — 26 décembre 2026

Relevé lu sur la base locale `127.0.0.1:5433/messavunma`.
Issues suivies : **#20** (nettoyer/optimiser les images), **#156** (audit SEO
factuel), **#186** (catalogue admin : filtres, traductions, vignettes, tarifs
internes), **#187** (audit des images, filigranes, marques tierces).

## Compteurs du catalogue

| Mesure | Valeur |
|---|---:|
| Produits au total | 5497 |
| Actifs | 5457 |
| Actifs avec photo | 3900 |
| **Actifs sans photo** | **1557** |
| Migrations appliquées | 117 |

## Provenance des images (fiches actives)

| Source (d'après `image_key`) | Fiches |
|---|---:|
| kkairis | 2455 |
| autre-fichier-local | 1099 |
| nsnlookup | 186 |
| web-verifie-nsn | 155 |
| web-verifie-code | 3 |
| media-uploade | 2 |

Toutes les images sont des fichiers locaux sous `client/public/images/products/`
ou `/media/` ; aucune n'est une URL externe. La provenance par lot est dans
`docs/photos-web-verifiees.md`, `docs/photos-wbparts-nsn-25dec.md`,
`docs/photos-wbparts-pn-25dec.md` et `docs/recherche-image-5nsn-25dec.md`.

## Traductions manquantes (fiches actives)

| Champ | Fiches vides |
|---|---:|
| `name_en` | 0 |
| `name_ru` | 0 |
| `name_uk` | 0 |
| `name_ar` | 0 |
| `spec_en` | 0 |
| `spec_ru` | 0 |
| `spec_uk` | 0 |
| `spec_ar` | 0 |

## Références

| Mesure | Fiches |
|---|---:|
| Sans NSN | 1205 |
| Sans `part_number` | 2069 |
| **Sans aucune référence** | **69** |

Les 69 fiches sans aucune référence sont les seules à
signaler comme **sans source confirmée** : ni NSN, ni P/N, ni photo.

## Fait / reste

**Fait** (sur `main`, branche `catalogue` créée depuis `72f43710`) :

- photos : 3 900 fiches actives avec photo, 40 fiches désactivées vidées (`0120`) ;
- doublons NSN : 0 (`0099`), 40 fiches inactives conservées ;
- libellés, noms français, plateformes, lexique nettoyés ;
- `part_number` : 2 069 vides restants, lot fournisseurs `2069` prêt.

**Reste** :

- 1 557 fiches actives sans photo (`docs/demande-photos-fournisseurs-1557.md`) ;
- 2 069 `part_number` vides (`docs/demande-part-numbers-fournisseurs-2069.md`) ;
- 69 fiches sans aucune référence ;
- audit SEO factuel (#156) et audit filigranes/marques tierces (#187) : non commencés ;
- filtres compacts et vignettes admin (#186) : non commencés.

**Aucune suppression de produit** n'a été faite ni proposée sans validation.
