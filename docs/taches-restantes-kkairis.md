# Parité kkairis — état et tâches restantes

Relevé après l'import du catalogue kkairis.com, les lots de photos et le
reclassement par famille du 22 décembre 2026.
Chiffres lus en base locale (`messavunma`, 127.0.0.1:5433) au moment de la rédaction.

## Fait

| Étape | Résultat |
|---|---|
| Veille / comparaison | `server/kkairis-parite.ts`, procédures `products.kkairisComparer` et `products.kkairisBrouillon`, page `/admin/kkairis` |
| Import du catalogue | migration `0061_catalogue_kkairis.sql` — **1 919 références** ajoutées (5 494 produits au total, 1 930 fiches kkairis `sort_order >= 3479`) |
| Photos produit | **2 452** images kkairis en base (`/images/products/kkairis-nsn-*`) ; **272** fiches kkairis restent sans image |
| Traductions | `localiser-catalogue.ts --apply` — 1 945 fiches localisées (fr/en/ar/ru + descriptions factuelles) ; 3 182 fiches sans couverture du lexique |
| Typographie | migration `0062_virgule_libelles.sql` — 1 377 libellés « Régulateur,Diesel » → « Régulateur, Diesel » |
| Familles techniques | `scripts/classer-familles-kkairis.mjs` — **1 021 fiches** classées en deux lots : 863 (moteur 354, hydraulique 250, électromécanique 140, électronique 90, structure 29) puis **158** (électromécanique 66, électronique 49, hydraulique 20, mécanique 11, structure 8, moteur 4) |
| Test de routeur | `server/kkairis-router.test.ts` — droits admin, validation d'URL, `NOT_FOUND` explicite, lecture seule |

## Répartition actuelle des 1 930 fiches kkairis

| Famille | Fiches |
|---|---|
| `mecanique` | 941 |
| `moteur` | 352 |
| `hydraulique` | 264 |
| `electromecanique` | 204 |
| `electronique` | 132 |
| `structure` | 37 |

Les 941 fiches en `mecanique` ne sont pas un reste à classer : **932** portent un
FSG déjà mappé sur `mecanique` (2520, 2530, 2590, 2540, 5330, 5340, 3110, 3040,
3020, 3120, 5310…) et **9** n'ont pas de NSN, donc pas de FSG exploitable
(`NOZZLE MS290GDT NSN:148P-59-1-P591`, `GASKET P/N:12555733`,
`CPR-104420-3-20`…).

## Reste à faire

1. **272 fiches kkairis sans image** : 251 avec NSN et 21 sans NSN.
   La passe complète du 22/12/2026 sur les 281 fiches NSN rapprochées par page
   kkairis a échoué à 100 % — « aucune photo sur la page » : le fournisseur ne
   publie plus ces visuels. Sur l’ensemble du catalogue local, 1 907 fiches
   sur 5 494 sont sans image principale, dont 514 avec NSN et 1 393 sans NSN.
   Les 272 du lot ci-dessus sont comprises dans ce total. Le rapprochement par
   P/N n’a apporté aucun résultat.
2. **3 182 fiches sans couverture du lexique** — libellés NSN en majuscules
   (`HOSE ASSEMBLY,NONMETALLIC` 42×, `TUBE ASSEMBLY,METAL` 20×,
   `DISK,CLUTCH,VEHICULAR` 15×…). Règle du projet : pas de traduction inventée,
   la fiche reste en langue source jusqu'à validation du lexique
   (`drizzle/data/lexique-catalogue.ts`).
3. **9 fiches sans NSN** : aucune règle de classement possible, elles restent en
   `mecanique` (même raison que ci-dessus).
4. **37 pages kkairis illisibles** et **79 pages sans NSN** : hors import.
5. **Parité du site** : 33/35 points conformes ; les 2 écarts sont MERSİS et Sicil,
   mentionnés « à fournir » (absents des documents) — `docs/parite-site-origine.md`.
6. **Recette production** : le classement et les photos n'ont été appliqués qu'en
   base locale ; la base de production doit être vérifiée après diffusion.

## Commandes

Le rapport et l’application des familles se limitent désormais aux codes et
rangs du fichier d’import 0061, encore en catégorie mécanique initiale et sans
modification depuis la création. Revoir séparément les fiches déjà éditées.
Ces opérations restent manuelles. Vérifier la base cible avant tout traitement.

```sh
node scripts/veille-kkairis.mjs --sortie <fichier>      # veille → migration SQL
pnpm run db:migrate                                     # appliquer avec protection des fiches existantes
./node_modules/.bin/tsx scripts/source-kkairis-images.ts --limite N --dry-run
node scripts/classer-familles-kkairis.mjs --rapport|--apply
./node_modules/.bin/tsx scripts/localiser-catalogue.ts --rapport|--apply
node scripts/check-migrations.mjs
./node_modules/.bin/vitest run server/kkairis-router.test.ts
```
