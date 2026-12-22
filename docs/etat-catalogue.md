# État du catalogue — 5 494 fiches

Relevé initial du 22 décembre 2026 en base locale (`products`, fiches actives).
Le catalogue public comptait 5 483 références lors de la livraison v2026.12.22-3.
Le script de description est un outil manuel. Une fusion sur main ne copie
aucune donnée locale sur le serveur.

Pour examiner les descriptions manquantes, lancer `pnpm exec tsx scripts/decrire-fiches.ts --rapport`
dans le dossier du projet après avoir vérifié la base sélectionnée. Le rapport
laisse les fiches intactes. Le mode `--apply` remplit les champs vides et ignore
une fiche qui change pendant le traitement. Refaire le rapport pour ces fiches.

## Écart local à examiner

Un second relevé du 22 décembre à 14 h 29 a compté 5 394 fiches locales.
Les 100 codes absents figurent dans [le relevé des 98 groupes](./doublons-nsn-fusion.csv).
La migration 0067 compte les groupes sans toucher aux données. Le tableau suivant
conserve le relevé initial comme référence de travail.

## Ce qui est déjà en place

| Point | État |
|---|---|
| Fiches actives | 5494 |
| Code produit | 5494 / 5494 (aucun vide) |
| Code en double | 0 |
| Catégorie (famille) | 5494 / 5494 |
| Photo principale | 3588 avec · 1906 sans |
| NSN | 4085 avec · 1409 sans (1 313 ont un P/N) |
| NSN en double | 98 groupes à vérifier individuellement |
| Nom turc | 5494 / 5494 |
| Nom français | 5494 / 5494 |
| Nom anglais | 5258 / 5494 |
| Nom arabe | 5494 / 5494 |
| Nom russe | 5231 / 5494 |
| Nom ukrainien | 3443 / 5494 |
| Description française | 5494 / 5494 |
| Description anglaise | 5494 / 5494 |
| Description arabe | 5494 / 5494 |
| Description russe | 5494 / 5494 |
| Description ukrainienne | 5494 / 5494 |

## Ce qui reste

1. Il reste **1 906 fiches sans photo** lors du relevé. Vérifier la référence,
   la provenance et les droits d’utilisation avant d’intégrer une image.
2. Examiner les **98 groupes de NSN** dans `docs/doublons-nsn-a-valider.csv`.
   Plusieurs références peuvent partager un même NSN. Conserver les fiches
   et leurs liens avec le stock et les commandes pendant la vérification.
3. Le relevé local donne **236 fiches sans nom anglais**. Le fichier
   `docs/libelles-allemands-a-valider.csv` couvre un sous-ensemble de ces cas.
4. Il manque 263 noms en russe et 2 051 en ukrainien.
5. Sur les 1 409 fiches sans NSN, 1 313 ont un P/N.
