# Références WBParts validées — migration 0129

Revue du 28 décembre 2026 de neuf références sur huit fiches actives. Les
libellés du catalogue permettent de retrouver les numéros de pièce. Seuls
trois NSN peuvent être ajoutés si la base cible ne les contient pas déjà.
**Aucun produit n'est supprimé.** Un NSN existant, même différent, bloque
l’ajout du numéro de pièce. Un autre numéro de pièce bloque l’ajout du NSN.

Migration : `drizzle/migrations/0129_pn_nsn_wbparts_8_fiches.sql` (UPDATE
conditionnels : code exact, champ vide seulement, `active IS TRUE`, `NOT EXISTS`
pour les NSN). Le numéro 0129 remplace le numéro 0127 demandé : les migrations
`0127_client_notification_reads` et `0128_commercial_line_decisions` sont déjà
présentes sur `main`.

## Références retenues

| Code | `part_number` retenu | `nsn` retenu | Validation |
|---|---|---|---|
| `5LTJDA7Q5R` | `W7PCX-5` | non (déjà porté par `GP1X591M8W`) | WBParts ; fiche W7PCX-5 / NSN 5945-01-478-2482 (Alkan Teknoloji) |
| `HAWEQEKT3Q` | `HRCL-85JV2` | non (déjà porté par `5935010998354`) | WBParts ; HRCL-85JV2 / NSN 5935-01-099-8354 (Alkan Teknoloji) |
| `QL8UJP3X3S` | `JC-J2A-003, M6106/19-014` | non (deux NSN concurrents) | WBParts ; voir ci-dessous |
| `U54ADDKDQ9` | `M83536/32-003L` | `5945-01-463-3569` | WBParts ; PartTarget et QPL DLA relient le P/N au NSN 5945-01-463-3569 |
| `WYK7TP7V6H` | `935235-9` | `5945-01-078-9297` | WBParts ; NSNDepot : NSN 5945-01-078-9297, P/N 935235-9 (Northrop Grumman, CAGE 06481) |
| `X5HQP6Z8NT` | `M83536/12-008L` | non (déjà porté par `5945014117118`) | WBParts ; QPL DLA M83536/12-008L (EL2100403CGL) et NSN 5945-01-411-7118 |
| `XA7V3XV77W` | `M500-D4A` | non | Référence exacte du libellé, également visible chez [BAS](https://baspartsales.com/products/m500-d4a-lre-relay-coil-volts-28). La [variante M500-D4A-003](https://www.parttarget.com/5945-01-101-8282_5945011018282_M500-D4A-003.html) ne justifie pas de déduire le NSN. |
| `XQJLXUZN5A` | `RFB-3334-5` | `5985-00-064-2216` | WBParts ; AeroBase et NSNDepot listent RFB-3334-5 sur le NSN 5985-00-064-2216 |

Les 6 jetons non confirmés du 26 décembre restent hors migration.

## QL8UJP3X3S — deux références concurrentes

- `JC-J2A-003` est la référence constructeur Leach ; `M6106/19-014` est la
  désignation militaire équivalente du même relais (QPL-6106 : `JC-J2A-003`
  sous `M6106/19-014` ; Leach « Series JC and JCA » ; revendeurs
  « JC-J2A-003 (Alt: M6106-19-014) »). Les deux jetons sont donc retenus dans
  `part_number`, comme déjà écrit dans le nom de la fiche.
- La [liste de qualification DLA, page 3](https://landandmaritimeapps.dla.mil/Downloads/QPLQML/06106/archive/QPDSIS_06106_080902.pdf#page=3) associe les deux références.
- Les deux jetons mènent à deux NSN différents sur WBParts :
  `JC-J2A-003` → `5945-01-249-4761` (déjà porté par la fiche active
  `5945012494761`, qui porte aussi `JC-J2A-003`), et `M6106/19-014` →
  `5945-01-162-7280` (RFQ DLA SPE7M527T0998). Par la règle « un NSN n'appartient
  qu'à un seul produit », aucun `nsn` n'est posé sur `QL8UJP3X3S`.

## Contrôles

- Aucun `DELETE`, `DROP` ou `TRUNCATE` : seules les colonnes `part_number` et
  `nsn` de 8 fiches actives sont complétées si elles sont vides.
- Les trois correspondances à vérifier dans chaque base sont
  [M83536/32-003L](https://www.wbparts.com/rfq/5945-01-463-3569.html),
  [935235-9](https://aerobasegroup.com/part-number/935235-9_01-078-9297)
  et [RFB-3334-5](https://www.wbparts.com/rfq/5985-00-064-2216.html).
  La comparaison ignore les tirets et les espaces. Les autres NSN ne sont
  pas inscrits afin d’éviter les doublons et les associations incertaines.
- Les 8 fiches restent actives et leurs noms, photos et traductions sont inchangés.
