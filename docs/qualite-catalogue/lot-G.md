# Lot G · #187 — Recherche NSN et visuel à partir de la référence fabricant

Branche : `catalogue/187-g-reference-fabricant` (base : `origin/catalogue/187-g-reference-fabricant`, 451da3b9).

## Méthode

1. Source du lot : CSV produit par l'outil de #249 (`scripts/qa-catalogue-187.mjs --lots`) sur la base locale en lecture seule — `catalogue-187-2026-12-29-G-recherche-pn.csv` (1 113 fiches actives sans photo, sans NSN, avec référence fabricant).
2. Tri par code produit croissant ; traitement par lots de 25 références.
3. Pour chaque fiche : recoupement de la référence exacte, du fabricant et de la variante par recherche web (catalogues fournisseurs, fiches NSN publiques, datasheets fabricant). Une correspondance n'est classée « confirmée » que si la référence, la désignation et la plateforme concordent sur au moins une source indépendante du catalogue Semel.
4. Aucune écriture en base, aucune modification d'image, aucune suppression de fiche. Les doublons sont signalés, jamais supprimés.
5. Les preuves détaillées par code (source, URL, date de consultation, degré de certitude, point à faire confirmer, contrôle des droits) sont rendues au responsable du catalogue dans le dossier privé, hors Git.

## Résultats agrégés — lot 1 (25 premières fiches, codes `1 465 530 903` → `SSW-DIAG-002`)

Date de consultation des sources : 2026-12-29.

| Classement | Fiches |
|---|---:|
| Correspondances confirmées (référence + fabricant + désignation concordants) | 6 |
| Possibilités (indice sérieux, fabricant, variante ou NSN à confirmer) | 5 |
| Non concluantes (aucune source indépendante fiable) | 13 |
| Référence interne Semel (pas de recherche externe possible) | 1 |

- **NSN proposés (à faire valider avant toute écriture)** : 3 fiches du lot — un relais électromagnétique (NSN 5945-01-478-2482), une prise/socket plug-in électronique (NSN 5935-01-099-8354), un relais balanced-force (NSN 5945-01-249-4761). Un NSN additionnel (6020-70-007-0079) existe sur la fiche doublon d'un échangeur de chaleur ; son format paraît atypique pour la famille FSC 6020 et mérite un contrôle. Les NSN proposés proviennent de fiches publiques de distributeurs ; à confirmer par une nomenclature officielle avant intégration.
- **Doublons signalés (non supprimés)** : 2 fiches du lot partagent leur P/N avec une autre fiche active du catalogue ; dans les deux cas l'autre fiche est mieux documentée (NSN et/ou photo présents). Une fusion ou un rattachement est à arbitrer par le responsable du catalogue.
- **Faux NSN détecté** : plusieurs sources revendeurs présentent la référence d'un flexible de pompe à air comme un « NSN » au format 5938-821-8821, qui n'est pas un NSN valide (FSC 5938 inexistant). Ne pas reprendre cette valeur.
- **Conflit de référence** : un P/N à 8 chiffres correspond à la fois à une pièce poids lourd (grille de pare-chocs après-vente) et à un kit d'embrayage pour Mercedes G ; l'attribution au M/S 290GD n'est pas établie. Fiche laissée en attente.
- **Visuels** : aucune image n'est proposée dans ce lot tant que la correspondance fabricant/variante n'est pas confirmée et les droits vérifiés. Les fiches confirmées issues de catalogues fournisseurs (kkairis et similaires) ne donnent pas droit d'usage automatique sur leurs photos — contrôle des droits à faire avant tout téléchargement.

## Périmètre et garde-fous respectés

- Lecture seule : aucun accès base de production, aucune migration, aucune release.
- Aucun export nominatif, fichier brut ou média à vérifier publié sur GitHub.
- Les CSV de lots restent hors de Git (dossier privé).

---

## Lot 2 — fiches 26 à 50 (codes `SSW-EMB-001` → `STK-0RGFP83Q`)

Date de consultation des sources : 2026-12-29. Même méthode que le lot 1 ; le lot est pris dans l'ordre du fichier source (code produit croissant), lignes 26 à 50.

| Classement | Fiches |
|---|---:|
| NSN proposé — P/N exact dans la table des sources approuvées, désignation compatible | 17 |
| En attente — aucune correspondance P/N fiable | 8 |

- **NSN proposés (à confirmer par nomenclature officielle avant toute écriture)** : 17 fiches. Pour chacune, le P/N exact de la fiche figure dans la table *Approved Sources* du NSN (RNCC 3 « design control » ou RNCC 5 « secondary »), avec le CAGE et le constructeur : U S Army Tank Automotive Command (19207), Army United States Department Of (19204), Combat Capabilities Development (19200), Cummins Inc. (15434), Renk America LLC (02978), Meritor Heavy Vehicle Systems LLC (78500), Oshkosh Defense LLC (75Q65), SMC Corporation of America (55470), General Motors LLC (7X677), Fiat Group Automobiles S.p.A. (A2930), Flexfab LLC (16632).
- **Cas particuliers** :
  - `STK-0I2KDPR1` : 12271067 → 4720-01-121-1542 (RNCC 3, CAGE 19207) ; le second P/N 12271066 renvoie au NSN voisin 4720-01-119-7779 (RNCC E, référence remplacée) — variante à confirmer.
  - `STK-0JREUY5G` : P/N 3536468 et KV2K15-37S ; fiche « 3 part numbers » servie avec des annonces marchandes — NSN 4730-01-572-4926 à confirmer.
  - `STK-0R390WJU` : 8675612 en RNCC 3 mais RNVC 9 « inactif ou pour information » — indice, pas une confirmation.
  - `STK-0E8YXIPR` : 7728813 et 64297CX pointent le même NSN 5995-00-772-8813.
- **Écartés** : résultats de recherche sans le P/N exact dans les sources approuvées (homonymies de P/N) — ex. `STK-0AA3FHFH` → 5930-14-294-6874, `STK-06EWY1XY` → 5961-00-415-5712, `STK-0CK0MBRU` → 5895-14-429-8496, `STK-0R390WJU` → 2995-01-468-2052.
- **En attente (8)** : `SSW-EMB-001`, `SSW-TEST-003` (références internes Semel, aucun résultat externe) ; `STK-03DO3E6F`, `STK-0PH7SAFP` (lubrifiants désignés par spécification MIL-L) ; `STK-099VTTV6`, `STK-0BTF642O`, `STK-0HECNCIR`, `STK-0JRGVH65` (aucune correspondance P/N exploitable).
- **Doublons** : aucun P/N du lot n'est partagé avec une autre fiche des 1 113 lignes du fichier source ; aucune référence conflictuelle dans le lot.
- **Visuels** : aucune image proposée. Les images des fiches NSN portent, dans le nom du fichier, le NSN d'une pièce voisine de la même famille (donc pas la photo de la référence de la fiche) ; les deux seules qui portent le NSN exact du lot (`STK-03UF62VO` 2910-01-215-6721, `STK-0I2KDPR1` 4720-01-121-1542) appartiennent à nsnlookup.com, sans licence vérifiée — droits à contrôler avant tout téléchargement.
- **Hypothèses du lot 1** : la confirmation par nomenclature des trois NSN du lot 1 (5945-01-478-2482, 5935-01-099-8354, 5945-01-249-4761) et le contrôle du NSN 6020-70-0079 ne sont pas obtenus à ce stade ; les sources publiques consultées ne fournissent pas de nomenclature officielle.
- **Contrôle** : `node scripts/qa-lot-g-187.mjs .local-research/lot-G-2-controle.csv .local-research/lot-G-2/lot-26-50.csv` → 25 fiches, 25 lignes de contrôle, 0 erreur. Tests fictifs : `node --test scripts/qa-lot-g-187.test.mjs` → 4 OK. Le CSV détaillé par code reste dans le dossier privé.
