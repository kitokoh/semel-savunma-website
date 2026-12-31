# Catalogue · transmission des lots A, B, G et H

## Deux inventaires à distinguer

Le [bilan du 29 décembre](bilan-187-2026-12-29.md) couvre 5 457 fiches actives sur une ancienne base locale. Les résultats de recherche ci-dessous viennent de cette liste. Le 31 décembre, après réinitialisation avec les données du projet, l’outil a relevé **5 496 fiches actives**. Les écarts entre les deux bases ne mesurent pas des pertes en production.

| Lot | Périmètre | 29 décembre | 31 décembre |
|---|---|---:|---:|
| A | NSN présent, champ image vide | 376 | 2 769 |
| B | Image renseignée et NSN absent | 41 | 44 |
| G | Référence fabricant, sans image ni NSN | 1 113 | 1 107 |
| H | Identification par l’atelier | 48 | 69 |

Avant la restauration, l’inventaire du 31 décembre dénombrait 3 945 champs image vides, six chemins introuvables, six images génériques, 1 135 visuels à vérifier et 404 fichiers reconnus par leur préfixe. Le champ image brut ne tient pas compte de tous les visuels de remplacement affichés sur la vitrine. Contrôler le rendu du produit avant de chercher une nouvelle image.

## Six chemins rétablis

Les [six chemins signalés le 25 décembre](../catalogue-images-restaurees-25dec.md) existaient dans le parent de `8a56bf49`. Chacun correspond, octet pour octet, à un fichier `bing-<code>.jpg` encore suivi dans le dépôt. Le rétablissement de leurs noms `verifie-nsn-<NSN>.jpg` résout les liens sans modifier le catalogue en base ni réécrire les migrations.

Après restauration, les six requêtes HTTP locales ont rendu les octets attendus. L’inventaire sur la même base donne zéro chemin cassé et 410 fichiers à préfixe reconnu. Les 3 945 champs vides restent à examiner. Plusieurs photos historiques comportent des marques de fournisseurs. La vérification des chemins ne valide ni l’identité physique des pièces ni les droits de diffusion.

## Les fiches sans visuel sur la vitrine

Pour tenir compte des photos choisies automatiquement, exécuter cette commande depuis la racine du projet sur une base locale. Choisir un nouveau dossier privé à chaque exécution.

```powershell
$sortie = Join-Path $env:LOCALAPPDATA ("Semel/controle-" + (Get-Date -Format yyyyMMdd-HHmmss))
node --env-file=.env scripts/qa-catalogue-187.mjs --vitrine --out $sortie
```

Le contrôle du 31 décembre couvre les 5 496 fiches actives en local. La liste et la fiche détaillée choisissent le même visuel dans tous les cas. On compte 3 962 fiches avec image, dont 2 411 avec une image sélectionnée automatiquement. Les deux fichiers de sortie couvrent les 358 fiches sans visuel qui ont déjà un NSN et les 1 176 qui demandent encore une identification. Aucun changement en base.

Le résultat contrôle le choix de l’image et l’existence de sa source locale. Une divergence entre la liste et la fiche détaillée ou un fichier cassé entraîne un code de sortie non nul. La validation visuelle, les droits sur les photos et les données de production restent à vérifier séparément.

## Ce qui est réutilisable

- **A · 9c87910a** — Les 40 premières fiches ont été examinées. Sur les lignes 21 à 40, trois classes d’approvisionnement posent question, une fiche reprend des références d’une autre pièce et deux photographies candidates exigent encore une vérification de variante et de provenance. Ne pas reprendre un dessin de famille comme photo exacte.
- **B · 17b74dab** — Dix NSN proposés, dont huit recoupés dans des nomenclatures publiques par les auteurs du lot. L’existence du NSN ne prouve pas l’identité physique. Contrôler chaque variante. Un même numéro présent dans de nombreux noms de fichiers peut provenir du nommage de l’image.
- **G · 1992997a** — Deux séries de 25 fiches examinées. Rechercher le fabricant et la référence exacte ensemble. Documenter les homonymes et les références inactives. Garder les fiches distinctes tant que la variante reste inconnue.
- **H · c9b38d36** — La grille historique de 48 lignes distingue 31 marquages seuls, 12 marquages avec document et 5 marquages avec variante. Relever le marquage d’origine, la pièce justificative et l’emplacement. Les résultats de terrain restent à fournir.

## Reprise après réinitialisation

1. Dans un répertoire de sortie privé, régénérer l’inventaire en lecture seule avec `scripts/qa-catalogue-187.mjs --lots` sur la base locale choisie. Ne pas publier les exports ni le relevé de l’atelier dans Git.
2. Rapprocher les codes produit et leurs références. La position d’une ligne varie à chaque extraction. Isoler les changements de désignation, les ambiguïtés et les doublons sans suppression.
3. Pour les images absentes, comparer la fiche rendue, les médias existants et les correspondances automatiques.
4. Faire valider les liens entre NSN, référence et variante avant toute écriture. Les travaux de ces quatre lots ne justifient aucun remplacement automatique de données.
