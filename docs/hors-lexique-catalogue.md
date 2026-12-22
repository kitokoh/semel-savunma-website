# Libellés du catalogue hors lexique — liste à valider

Relevé du 22 décembre 2026, base locale `messavunma` (127.0.0.1:5433).
Source : `missingTerms()` de `server/catalogue-terminologie.ts` (libellés de
`products.name_tr` absents de `product_term_translations`), comparée au lexique
validé `drizzle/data/lexique-catalogue.ts`.

**2 638 libellés hors lexique pour 3 182 fiches.** Règle du projet : aucune
traduction inventée — un libellé non validé reste en langue source et la fiche
est comptée comme non couverte. Cette liste est la file de travail à valider.

## Répartition

| Catégorie | Libellés | Fiches | Ce qu'il faut en faire |
|---|---|---|---|
| Libellé à traduire (≥ 3 fiches) | 95 | 506 | **Priorité 1** — traduire, puis valider le lexique |
| Libellé à traduire (1-2 fiches) | 2 304 | 2 436 | Priorité 3 — même traitement, volume |
| NSN seul (`2520-12-323-0827`, `0021548506`) | 147 | 148 | **rien à traduire** : une référence ne se traduit pas |
| Code ou référence nu (`2463103004`, `107-1-C-5/3D 16M`) | 92 | 92 | **rien à traduire** : même raison |

## Priorité 1 — les 95 libellés qui couvrent 506 fiches

Les 25 premiers, en tête du fichier CSV :

| # | Libellé source | Fiches |
|---|---|---|
| 1 | `HOSE ASSEMBLY,NONMETALLIC` | 42 |
| 2 | `TUBE ASSEMBLY,METAL` | 20 |
| 3 | `BEARING,BALL,ANNULAR` | 15 |
| 4 | `DISK,CLUTCH,VEHICULAR` | 15 |
| 5 | `BEARING,SLEEVE` | 14 |
| 6 | `PULLEY,GROOVE` | 12 |
| 7 | `WIRING HARNESS,BRANCHED` | 12 |
| 8 | `CYLINDER SLEEVE` | 9 |
| 9 | `TORSION BAR` | 9 |
| 10 | `BEARING,ROLLER,TAPERED` | 8 |
| 11 | `HOSE ASSEMBLY,NONME` | 8 |
| 12 | `HOSE,PREFORMED` | 8 |
| 13 | `LEAD,ELECTRICAL` | 8 |
| 14 | `MANIFOLD,EXHAUST` | 8 |
| 15 | `BOLT,MACHINE` | 7 |
| 16 | `CONTROL ASSEMBLY,PUSH-PULL` | 7 |
| 17 | `SHAFT,SHOULDERED` | 7 |
| 18 | `SOLENOID,ELECTRICAL` | 7 |
| 19 | `SPRING,HELICAL,COMPRESSION` | 7 |
| 20 | `BEARING HALF SET,SL` | 6 |
| 21 | `DISK,CLUTCH,VEHICUL` | 6 |
| 22 | `FILTER,FLUID` | 6 |
| 23 | `LEVER,REMOTE CONTROL` | 6 |
| 24 | `RELAY,ELECTROMAGNETIC` | 6 |
| 25 | `SHAFT,AXLE,AUTOMOTIVE` | 6 |

Au-delà, les 2 304 libellés à 1-2 fiches ne pèsent que 2 436 fiches mais restent
le gros du fichier : le CSV les porte tous, triés par nombre de fiches.

## Fichier de travail

`docs/hors-lexique-catalogue.csv` — 2 638 lignes, séparateur `;`, encodage UTF-8
avec BOM (s'ouvre directement dans Excel) :

```
libelle_source;nb_fiches;categorie
"HOSE ASSEMBLY,NONMETALLIC";42;"libellé à traduire (≥3 fiches)"
```

Colonnes : le libellé tel qu'il est en base, le nombre de fiches concernées, la
catégorie. Une fois les traductions validées, elles vont dans
`drizzle/data/lexique-catalogue.ts` (`LIBELLES`) puis :

```sh
./node_modules/.bin/tsx scripts/localiser-catalogue.ts --rapport   # vérifier
./node_modules/.bin/tsx scripts/localiser-catalogue.ts --apply     # écrire
```

## Ce qui n'est pas une traduction à faire

- Les 147 libellés « NSN seul » et les 92 « code ou référence » ne sont pas des
  mots : ils restent tels quels dans toutes les langues (règle du lexique :
  « les références (NSN, P/N, codes constructeur) ne sont jamais traduites »).
  Ils gonflent le compte des fiches « sans couverture » sans qu'aucun travail
  soit nécessaire.
- Les 9 fiches sans NSN restent en `mecanique` : pas de FSG, pas de famille.
