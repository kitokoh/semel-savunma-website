# P/N complétés depuis WBParts — 179 fiches (25 décembre 2026)

Migration `0105_part_number_wbparts_25dec.sql` : **179 fiches actives** qui
n'avaient pas de `part_number` reçoivent le P/N relevé sur la page RFQ WBParts
du NSN exact de la fiche (source : `docs/photos-wbparts-a-valider.json`, mode
NSN terminé le 25 décembre).

## Règle appliquée

- Un seul UPDATE par fiche, conditionnel : `code` exact + `nsn` exact +
  `active IS TRUE` + `part_number` vide. **Aucun P/N existant n'est écrasé.**
- Les valeurs qui sont en réalité un NSN (format `1234-56-789-0123` ou 13
  chiffres) sont écartées : elles ne sont pas des P/N.
- Plusieurs P/N pour une même fiche : les 3 plus fréquents, séparés par `, `
  (format déjà utilisé dans la colonne `part_number`).

## Compteurs

| | Avant | Après |
|---|---|---|
| Fiches actives | 5 457 | 5 457 |
| `part_number` vide | 2 253 | **2 074** |
| Fiches avec P/N | 3 204 | 3 383 |

## Suite

- Les **2 074 fiches restantes** n'ont pas de P/N sur WBParts : soit le NSN
  n'a pas de page RFQ, soit la page ne liste aucun P/N.
- Le relevé complet est dans `docs/part-numbers-completes-wbparts-25dec.csv`.
