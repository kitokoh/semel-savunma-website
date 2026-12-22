# Fiches sans photo à demander aux fournisseurs — 1 311 fiches

Relevé du 22 décembre 2026 (base locale, `products`, fiches actives).

Ce sont les fiches **sans photo** qui ont un **P/N mais pas de NSN** : aucune
source publique ne donne de photo pour elles (voir
`docs/pistes-images-manquantes.md` et `docs/photos-searxng-a-valider.md`).
La seule voie est de demander la photo au fournisseur ou de photographier la
pièce en stock.

La liste complète est dans [`fiches-a-demander-fournisseurs.csv`](./fiches-a-demander-fournisseurs.csv)
(BOM + séparateur `;`, 1 311 lignes) :

| Colonne | Contenu |
|---|---|
| `code` | code produit interne |
| `part_number` | P/N tel qu'il est saisi (parfois plusieurs, séparés par une virgule) |
| `nom` | nom français (repli nom turc) |
| `plateforme` | véhicule / plateforme |
| `famille` | famille technique |

## Répartition par plateforme

| Plateforme | Fiches |
|---|---|
| 5-TON | 304 |
| ABRAMS M1A2 | 222 |
| M 911 Serisi | 166 |
| M48A5 / M60 / MOLF | 143 |
| MRAP (MATV KSA) | 129 |
| HMMWV | 125 |
| BRADLEY M2A2 | 109 |
| M109 A1, A2 / M110 A1, A2 | 53 |
| M198 | 51 |
| Hummer / HMMWV | 4 |
| M/S 290GD | 2 |
| LEOPARD 1A5 | 1 |
| M/S 240GD | 1 |
| M/S 290GDT | 1 |

## Répartition par famille

| Famille | Fiches |
|---|---|
| mecanique | 1 021 |
| hydraulique | 177 |
| electromecanique | 91 |
| structure | 22 |

## À savoir avant d'écrire aux fournisseurs

- **1 307 P/N distincts** pour 1 311 fiches : quelques P/N sont partagés par
  deux ou trois fiches (ex. `138-389-427`, `3`). Un même P/N peut donc servir
  pour plusieurs fiches.
- **1 327 fiches portent plusieurs P/N** dans le champ, séparés par une virgule
  (ex. `3802091, 12925663`). Certains sont des nombres avec virgule
  (`1,627, SAL254451`, `3,2003, SAL254513`) : la virgule fait alors partie du
  P/N, pas de la liste. Le CSV donne la chaîne telle qu'elle est saisie pour
  que le fournisseur puisse la lire.
- **185 fiches** ont un P/N **et** un NSN : elles ne sont pas dans ce CSV
  (elles relèvent de la recherche par NSN, déjà épuisée).
- **62 fiches** n'ont ni NSN ni P/N : hors liste, à traiter au cas par cas.

## Ce qu'il reste à faire

1. Envoyer le CSV (ou un extrait par plateforme) au fournisseur concerné et
   demander une photo par P/N.
2. À réception, passer chaque photo par la charte du catalogue
   (`scripts/python/visuel_upload.py`) puis renseigner `products.image_key`.
3. Pour les 185 fiches P/N + NSN et les 62 fiches sans référence : même
   demande, en précisant le NSN quand il existe.
