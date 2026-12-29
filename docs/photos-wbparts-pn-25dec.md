# Photos WBParts par P/N — relevé du 25 décembre 2026

Relevé des fiches actives sans image et sans NSN, mais portant un `part_number`.
La recherche WBParts (`search.cfm?q=<P/N>`) couvre un lot de **1 120 fiches**.

## Relevé terminé le 26 décembre — 1 120 fiches sur 1 120

| Mesure | Résultat |
|---|---:|
| Fiches du lot | 1 120 |
| Fiches interrogées | **1 120** |
| Fiches restantes | **0** |
| Fiches où la recherche a trouvé des images | 27 |
| Images trouvées pour ces fiches | 329 |
| Nouvelles fiches avec image non déjà publiée | **0** |

Les 27 fiches avec image sont **toutes déjà publiées** : 20 dans la migration
`0109_wbparts_pn_photos_25dec.sql` et 7 dans `0119_wbparts_pn_photos_26dec.sql`.
Le relevé est terminé : aucune fiche nouvelle à publier.

| Code | NSN | Images | Désignation WBParts |
|---|---|---:|---|
| `STK-1ZVXXUE4` | 2540-01-310-4854 | 8 | PNEUMATIC WINDSHIELD WIPER MOTOR |
| `STK-3C6DCIYO` | 2540-01-319-9002 | 16 | VEHICULAR CURTAIN |
| `STK-8JW2KT1A` | 4140-01-406-8167 | 3 | VANEAXIAL FAN |
| `STK-9ACZ7CX7` | 2520-01-134-1839 | 10 | COLLAR AND GEAR ASS |
| `STK-9OMUXJO3` | 5355-01-080-3248 | 5 | KNOB |
| `STK-CKGZBIZ9` | 5330-00-740-9550 | 3 | PLAIN ENCASED SEAL |
| `STK-D11AUNLT` | 2815-00-427-0551 | 18 | INTERNAL COMBUSTION ENGINE PISTON |
| `STK-DRPDH33D` | 4320-01-320-4744 | 7 | HYDRAULIC MOTOR-PUMP |
| `STK-DXFBAKOP` | 8125-01-082-9697 | 11 | OIL SAMPLE BOTTLES |
| `STK-H3GGRXNI` | 4720-01-121-7749 | 6 | NONMETALLIC HOSE |
| `STK-HHM3IUYJ` | 6150-01-022-6004 | 7 | ELECTRICAL POWER CABLE ASSEMBLY |
| `STK-HP8OWSNG` | 6615-01-010-3272 | 14 | RATE GYROSCOPE |
| `STK-K55N314V` | 2530-01-274-4457 | 16 | VEHICULAR POWER STEERING PUMP ASSEMBLY |
| `STK-K62W45ZD` | 6680-01-109-3930 | 15 | ELECTRICAL TACHOMETER TRANSMITTER |
| `STK-L7YDYMCZ` | 2530-01-204-2583 | 9 | SINGLE DISK BRAKE |
| `STK-L94SWL20` | 5930-01-491-9893 | 20 | SWITCH ASSEMBLY |
| `STK-PINVRUQG` | 4910-01-038-2820 | 8 | PNEUMATIC TIRE INFLATOR-GAGE |
| `STK-ROTYLFWI` | 1290-00-891-9999 | 19 | FIRE CONTROL QUADRANT |
| `STK-SPRMXZRB` | 4930-00-477-8276 | 20 | LIQUID FUEL WATER SEPARATOR |
| `STK-U2NT1IJX` | 6680-00-933-3600 | 2 | LIQUID QUANTITY INDICATOR |
| `STK-VEBBZAGW` | 5940-00-549-6583 | 20 | BATTERY TERMINAL ADAPTER |
| `STK-WGC3HO7K` | 4820-01-056-1116 | 18 | TEE VALVE |
| `STK-WPCEXRL0` | 2510-01-321-1221 | 20 | LEAF SPRING ASSEMBLY SHACKLE |
| `STK-WQENCVIV` | 5140-00-473-6256 | 16 | TOOL BAG |
| `STK-X88U2RZE` | 5930-00-126-2470 | 8 | SENSITIVE SWITCH |
| `STK-YMF70RR0` | 2530-01-243-1343 | 10 | AIR PRESSURE RELAY VALVE PARTS KIT |
| `STK-YP3E9TQG` | 2940-01-129-7473 | 20 | INTAKE AIR CLEANER |

## Travaux déjà intégrés au dépôt

Les 23 photos WBParts vérifiées par numéro de pièce sont dans la migration
`0109`. Les fichiers récupérés sont suivis dans Git, et les six photos du lot
par NSN ont été restaurées dans `0118_photos_wbparts_nsn_25dec_recovered.sql`.
La migration `0118` ne renseigne une image que si `image_key` est vide ; elle
ne remplace pas une photo existante.

## Suite de la recherche

Le relevé est terminé (1 120/1 120). Le relevé de données et le script temporaire
de recherche sont conservés dans le dossier de travail local
(`.local-research/2026-12-25/.abacusai-bot/wbparts-images-pn-1120.json`) ; ils ne
sont pas versionnés. Les 27 images candidates ont été vérifiées par correspondance
exacte du numéro de pièce et publiées dans `0109` et `0119`.

## 7 photos WBParts mode P/N — complément (migration 0119, 26 déc. 2026)
Candidats `pnExact` restants du relevé P/N, contrôlés à l'œil, passés par `visuel_upload.py`, publiés par `drizzle/migrations/0119_wbparts_pn_photos_26dec.sql` (7 fiches actives sans photo, `image_key` vide exigé).
| Code | NSN | Désignation | Fichier |
|---|---|---|---|
| `STK-SPRMXZRB` | 4930-00-477-8276 | SEPARATOR,W / LIQUID FUEL WATER SEPARATOR | `verifie-nsn-4930-00-477-8276.jpg` |
| `STK-U2NT1IJX` | 6680-00-933-3600 | INDICATOR,L / LIQUID QUANTITY INDICATOR | `verifie-nsn-6680-00-933-3600.jpg` |
| `STK-WPCEXRL0` | 2510-01-321-1221 | SCREW PIN / LEAF SPRING ASSEMBLY SHACKLE | `verifie-nsn-2510-01-321-1221.jpg` |
| `STK-WQENCVIV` | 5140-00-473-6256 | BAG,TOOL / TOOL BAG | `verifie-nsn-5140-00-473-6256.jpg` |
| `STK-X88U2RZE` | 5930-00-126-2470 | SWITCH,SENS / SENSITIVE SWITCH | `verifie-nsn-5930-00-126-2470.jpg` |
| `STK-YMF70RR0` | 2530-01-243-1343 | PARTS KIT,R / AIR PRESSURE RELAY VALVE PARTS KIT | `verifie-nsn-2530-01-243-1343.jpg` |
| `STK-YP3E9TQG` | 2940-01-129-7473 | AIRCLEANER / INTAKE AIR CLEANER | `verifie-nsn-2940-01-129-7473.jpg` |
