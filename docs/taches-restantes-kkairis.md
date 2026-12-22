# Parité kkairis — état et tâches restantes

Relevé après l'import du catalogue kkairis.com et les lots de photos.
Chiffres lus en base locale (`messavunma`, 127.0.0.1:5433) au moment de la rédaction.

## Fait

| Étape | Résultat |
|---|---|
| Veille / comparaison | `server/kkairis-parite.ts`, procédures `products.kkairisComparer` et `products.kkairisBrouillon`, page `/admin/kkairis` |
| Import du catalogue | migration `0061_catalogue_kkairis.sql` — **1 919 références** ajoutées (5 483 produits au total) |
| Photos produit | **2 452** images kkairis en base (`/images/products/kkairis-nsn-*`) |
| Traductions | `localiser-catalogue.ts --apply` — 1 945 fiches localisées (fr/en/ar/ru + descriptions factuelles) |
| Typographie | migration `0062_virgule_libelles.sql` — 1 377 libellés « Régulateur,Diesel » → « Régulateur, Diesel » |
| Familles techniques | `scripts/classer-familles-kkairis.mjs` — 863 fiches reclassées (moteur 354, hydraulique 250, électromécanique 140, électronique 90, structure 29) |

## Reste à faire

1. **1 067 fiches en `mecanique` par défaut** — FSG hors table et libellé sans mot-clé
   (souvent un NSN seul, sans désignation). Étendre la table `FSG` de
   `scripts/classer-familles-kkairis.mjs` (groupes 25-30, 43-49, 53, 59-66, 12).
2. **1 907 fiches sans image** :
   - 514 avec NSN, dont 281 dont la page kkairis ne publie qu'une vignette
     générique `noImage` (rien à récupérer à la source) et 233 sans page kkairis ;
   - 1 394 sans NSN (dont 1 313 avec un P/N) — kkairis ne publie que 34 pages
     hors NSN, le rapprochement par P/N a été tenté puis abandonné (0 résultat).
3. **3 173 fiches hors lexique validé** — libellés NSN en majuscules
   (`HOSE ASSEMBLY,NONMETALLIC`, `TUBE ASSEMBLY,METAL`, `DISK,CLUTCH,VEHICULAR`…).
   Règle du projet : pas de traduction inventée, la fiche reste en langue source
   jusqu'à validation du lexique (`drizzle/data/lexique-catalogue.ts`).
4. **37 pages kkairis illisibles** et **79 pages sans NSN** : hors import.
5. **Parité du site** : 33/35 points conformes ; les 2 écarts sont MERSİS et Sicil,
   mentionnés « à fournir » (absents des documents) — `docs/parite-site-origine.md`.
6. **Test de routeur** pour `kkairisComparer` / `kkairisBrouillon` (optionnel).

## Commandes

```sh
node scripts/veille-kkairis.mjs --sortie <fichier>      # veille → migration SQL
pnpm run db:migrate                                     # appliquer avec protection des fiches existantes
./node_modules/.bin/tsx scripts/source-kkairis-images.ts --limite N --dry-run
node scripts/classer-familles-kkairis.mjs --rapport|--apply
./node_modules/.bin/tsx scripts/localiser-catalogue.ts --rapport|--apply
node scripts/check-migrations.mjs
```
