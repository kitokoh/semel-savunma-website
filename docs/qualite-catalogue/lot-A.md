# Lot A — 376 pièces avec NSN et sans image (#187)

- Branche locale : `catalogue/187-a-photos-par-nsn`
- Dossier de travail : `D:\Codex-Semel\187-a-photos-par-nsn`
- Base : `origin/catalogue/187-a-photos-par-nsn` @ `451da3b9`
- Mise à jour : 2026-12-29

## Périmètre

- Lot A : 376 pièces avec NSN et sans image (source : `.local-research/lot-A-20-controle.csv`, fourni localement).
- Ce rendu : **20 premières lignes** du CSV de contrôle (ordre du fichier fourni).
- Aucune modification DB, aucune image téléchargée/importée, aucune migration, aucune page partagée modifiée.

## Méthode (lecture seule)

- Pour chaque ligne : recherche par NSN complet (+ P/N / désignation) sur sources publiques de référence NSN.
- Concordance exigée : NSN + référence fabricant/P.N. + désignation/variante cohérentes.
- Rejet systématique : logo, vue de famille, image non identifiable, photo non rattachable au bon NSN/P.N.
- Droits : **à confirmer** avant toute réutilisation (aucune image copiée dans le dépôt).

## Bilan anonymisé (20 lignes)

| # | NSN (masqué partiel) | P/N confirmé ? | Source | Photo identifiée | Certitude | Décision |
|---|---|---:|---|---|---|---|
| 1 | 0330-00-***-7175 | partiel | nsnlookup (page V-Belt) | dessin IIG générique (ceinture) | faible | en attente |
| 2 | 1025-00-***-9218 | oui (P/N concorde) | nsnlookup | image FSC générique (pas photo pièce) | moyenne | en attente |
| 3 | 1055-01-***-0717 | oui (P/N + alt P/N) | nsnlookup | image FSC générique | moyenne | en attente |
| 4 | 1090-00-***-2034 | oui | nsnlookup | image FSC générique | moyenne | en attente |
| 5 | 5340-00-***-3305 | oui | nsnlookup | 2 images IIG identification (access cover) | moyenne | en attente |
| 6 | 1463-12-***-0354 | non confirmé | aucune source publique concluante | non | non confirmée | en attente |
| 7 | 5305-00-***-8920 | oui (plusieurs P/N concordent) | nsnlookup | photo produit + IIG (vis hex) | moyenne | en attente |
| 8 | 5305-00-***-0498 | oui (MS90725/N22P/0702026) | nsnlookup | dessin IIG (pas photo réaliste) | moyenne | en attente |
| 9 | 2460-*** (10 chiffres) | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 10 | 2460-*** (10 chiffres) | non confirmé (P/N partagé) | aucune source publique fiable | non | non confirmée | en attente |
| 11 | 2463-*** (10 chiffres) | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 12 | 2463-*** (10 chiffres) | non confirmé (P/N partagé) | aucune source publique fiable | non | non confirmée | en attente |
| 13 | 2463-45-200-2003 | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 14 | 2463452003 (10 chiffres) | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 15 | 2463461001 (10 chiffres) | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 16 | 2463-46-100-1001 | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 17 | 2464-*** (10 chiffres) | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 18 | 2465-13-094-0948 | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 19 | 2466104024 (10 chiffres) | non confirmé | aucune source publique fiable | non | non confirmée | en attente |
| 20 | 2466-10-402-4024 | non confirmé | aucune source publique fiable | non | non confirmée | en attente |

## Résultats

- **0/20** photo validée pour import (aucune preuve suffisante “photo exacte du bon article” + droits confirmés).
- **4/20** identité NSN+P/N confirmée sur source publique, mais image disponible = générique/FSC ou dessin IIG (non retenue comme photo produit exacte).
- **2/20** identité NSN+P/N confirmée avec image IIG/photo type disponible, mais variante/pertinence visuelle/droits non confirmés => maintenues en attente.
- **1/20** conflit de NSN/FSC détecté (NSN saisi 0330-00-936-7175 vs correspondance trouvée 3030-00-936-7175 même famille P/N) => en attente, à corriger/valider par le chef de projet.
- **12/20** sans correspondance publique suffisamment fiable (dont série M/S 290GDT avec formats NSN 10 chiffres / risques de doublon de variante) => en attente.
- **1/20** signalement qualité : P/N partagé / NSN partagé détectés sur certaines lignes (risque de confusion) — aucune fusion/suppression effectuée.

## Détails de contrôle (par ligne)

La grille complète (source URL, image URL candidate, preuve NSN/P.N./variante, certitude, droits, décision) est consignée localement dans :
- `.local-research/lot-A-20-controle.csv` (local, non publié)

Champs renseignés pour les 20 lignes : `source_url`, `image_url`, `preuve_nsn_pn_variante`, `certitude`, `droits`, `decision`.

## Blocages / points à arbitrer

- Pas de source fabricant/photo sous licence claire pour ces 20 références dans le périmètre consulté.
- NSN Lookup fournit des images IIG/FSC utiles pour identification, mais **droits de réutilisation à confirmer** et souvent image générique (dessin/standard) non acceptable comme “photo exacte”.
- Série M/S 290GDT (codes 10 chiffres / formats mixtes) : besoin de confirmation interne (NSN OTAN complet, P/N fabricant, variante) avant recherche photo.
- Conflit à trancher : `0330-00-936-7175` (saisi) vs `3030-00-936-7175` (trouvé avec MS51066C46/MIL-DTL-11040).

## Limites

- Recherche effectuée via sources publiques web consultées en session (nsnlookup). Pas d’accès base, pas d’accès aux médias privés.
- Aucun téléchargement/ajout d’images au dépôt. Aucun push.
