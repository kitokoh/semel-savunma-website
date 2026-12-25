# Photos WBParts par P/N — relevé du 25 décembre 2026

Relevé des fiches actives **sans image et sans NSN**, qui portent un `part_number` :
la recherche WBParts (`search.cfm?q=<P/N>`) a été lancée sur les **1 120 fiches**.
Le relevé a été **interrompu à la 121e fiche** par la fusion de branche de
15 h 58 (les commits `229e6ec` et `094ebaa` ont été perdus dans le même reset) ;
le fichier est reprenable.

## Ce qui est déjà validé

| Code | P/N | NSN retrouvé | Images | Vue retenue |
|---|---|---|---:|---|
| `STK-1ZVXXUE4` | GS-2523, 13104854 | 2540-01-310-4854 | 8 | motoréducteur d'essuie-glace, monté |
| `STK-3C6DCIYO` | — | 2540-01-319-9002 | 16 | rideau véhicule, étalé |

Ces deux fiches sont dans la migration `0109_wbparts_pn_photos_25dec.sql`
(commit `1693164`), avec 21 autres photos du lot « photos et détails vérifiés ».

Les 21 fichiers image sont maintenant tous présents dans le dépôt. Les six
photos du relevé par NSN ont aussi été restaurées et sont liées par la migration
additive `0118_photos_wbparts_nsn_25dec_recovered.sql`. Les mises à jour ne
remplacent aucune image déjà renseignée.

## Ce qui reste

- **999 fiches** P/N seul non interrogées (le relevé reprend à la 122e).
- Le relevé est reprenable : `node .tmp-wbpn.mjs` (script temporaire, relance
  depuis `.abacusai-bot/wbparts-images-pn-1120.json`).

## Note sur la fusion de 15 h 58

La fusion (`881cd70`, branche `feat/next-release-consolidation`) a remis le
HEAD sur `1693164` et avait écarté mes deux commits du 25 décembre :
- `229e6ec` — migration `0108_photos_wbparts_nsn_25dec.sql` (6 photos par NSN)
- `094ebaa` — 21 photos `verifie-*` hors Git

Ces deux commits ont été récupérés depuis les objets Git locaux après revue.
Les six photos sont restaurées dans `0118` ; les images déjà présentes ou
référencées par `0109` n'ont pas été remplacées.
