# Photos WBParts par P/N — relevé du 25 décembre 2026

Relevé des fiches actives sans image et sans NSN, mais portant un `part_number`.
La recherche WBParts (`search.cfm?q=<P/N>`) couvre un lot de **1 120 fiches**.

## État à 17 h 20

| Mesure | Résultat |
|---|---:|
| Fiches interrogées | 443 |
| Fiches restantes | 677 |
| Fiches où la recherche a trouvé des images | 8 |
| Images trouvées pour ces fiches | 70 |
| Nouvelles fiches avec image non déjà publiée | 0 |

Les huit fiches avec images trouvées sont déjà couvertes par la migration
`0109_wbparts_pn_photos_25dec.sql` :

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

## Travaux déjà intégrés au dépôt

Les 23 photos WBParts vérifiées par numéro de pièce sont dans la migration
`0109`. Les fichiers récupérés sont suivis dans Git, et les six photos du lot
par NSN ont été restaurées dans `0118_photos_wbparts_nsn_25dec_recovered.sql`.
La migration `0118` ne renseigne une image que si `image_key` est vide ; elle
ne remplace pas une photo existante.

## Suite de la recherche

Il reste 677 fiches à examiner. Le relevé de données de reprise et le script
temporaire de recherche sont conservés dans le second dossier de travail local
(`C:\Users\hp\semel-savunma-website`) ; ils ne sont pas versionnés dans ce
dépôt. Les conserver avant tout nettoyage de cet autre dossier. Le relevé sera
repris à la 444e fiche, puis chaque image candidate devra être vérifiée par
correspondance exacte du numéro de pièce avant ajout au catalogue.
