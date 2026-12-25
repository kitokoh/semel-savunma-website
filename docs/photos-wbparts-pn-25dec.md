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

## Ce qui reste

- **999 fiches** P/N seul non interrogées (le relevé reprend à la 122e).
- Le relevé est reprenable : `node .tmp-wbpn.mjs` (script temporaire, relance
  depuis `.abacusai-bot/wbparts-images-pn-1120.json`).

## Note sur la fusion de 15 h 58

La fusion (`881cd70`, branche `feat/next-release-consolidation`) a remis le
HEAD sur `1693164` et **écarté** mes deux commits du 25 décembre :
- `229e6ec` — migration `0108_photos_wbparts_nsn_25dec.sql` (6 photos par NSN)
- `094ebaa` — 21 photos `verifie-*` hors Git

Les 6 photos de `0108` ne sont plus sur le disque : à refaire si on veut les
récupérer. Les 23 photos de `0109` sont bien présentes.

## 23 photos WBParts mode P/N (migration 0109, 25 déc. 2026)
Photos WBParts retenues par correspondance P/N exacte (`pnExact`), contrôlées à l'œil, passées par `visuel_upload.py`, publiées par `drizzle/migrations/0109_wbparts_pn_photos_25dec.sql` (23 fiches actives sans photo, `image_key` vide exigé).
| Code | NSN | Fichier |
|---|---|---|
| `5330007061238` | 5330-00-706-1238 | `verifie-nsn-5330-00-706-1238.jpg` |
| `STK-1ZVXXUE4` | — (code seul) | `verifie-code-STK-1ZVXXUE4.jpg` |
| `STK-3C6DCIYO` | 2540-01-319-9002 | `verifie-nsn-2540-01-319-9002.jpg` |
| `STK-8JW2KT1A` | 4140-01-406-8167 | `verifie-nsn-4140-01-406-8167.jpg` |
| `STK-9ACZ7CX7` | 2520-01-134-1839 | `verifie-nsn-2520-01-134-1839.jpg` |
| `STK-9OMUXJO3` | 5355-01-080-3248 | `verifie-nsn-5355-01-080-3248.jpg` |
| `STK-CKGZBIZ9` | 5330-00-740-9550 | `verifie-nsn-5330-00-740-9550.jpg` |
| `STK-D11AUNLT` | 2815-00-427-0551 | `verifie-nsn-2815-00-427-0551.jpg` |
| `STK-DRPDH33D` | 4320-01-320-4744 | `verifie-nsn-4320-01-320-4744.jpg` |
| `STK-DXFBAKOP` | 8125-01-082-9697 | `verifie-nsn-8125-01-082-9697.jpg` |
| `STK-FKQBGHMU` | 5930-00-296-6319 | `verifie-nsn-5930-00-296-6319.jpg` |
| `STK-H3GGRXNI` | 4720-01-121-7749 | `verifie-nsn-4720-01-121-7749.jpg` |
| `STK-HHM3IUYJ` | 6150-01-022-6004 | `verifie-nsn-6150-01-022-6004.jpg` |
| `STK-JRH566RJ` | 9150-00-935-4018 | `verifie-nsn-9150-00-935-4018.jpg` |
| `STK-K55N314V` | 2530-01-274-4457 | `verifie-nsn-2530-01-274-4457.jpg` |
| `STK-K62W45ZD` | 6680-01-109-3930 | `verifie-nsn-6680-01-109-3930.jpg` |
| `STK-L7YDYMCZ` | 2530-01-204-2583 | `verifie-nsn-2530-01-204-2583.jpg` |
| `STK-L94SWL20` | 5930-01-491-9893 | `verifie-nsn-5930-01-491-9893.jpg` |
| `STK-PINVRUQG` | 4910-01-038-2820 | `verifie-nsn-4910-01-038-2820.jpg` |
| `STK-ROTYLFWI` | 1290-00-891-9999 | `verifie-nsn-1290-00-891-9999.jpg` |
| `STK-VEBBZAGW` | 5940-00-549-6583 | `verifie-nsn-5940-00-549-6583.jpg` |
| `STK-WGC3HO7K` | 4820-01-056-1116 | `verifie-nsn-4820-01-056-1116.jpg` |
| `STK-HP8OWSNG` | 6615-01-010-3272 | `verifie-nsn-6615-01-010-3272.jpg` |
