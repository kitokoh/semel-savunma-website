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
