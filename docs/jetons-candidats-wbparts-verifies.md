# Jetons candidats vérifiés sur WBParts — 26 décembre 2026

Vérification des 13 jetons repérés dans les noms des fiches sans référence
(`docs/fiches-sans-reference-69.md`), via `https://www.wbparts.com/search.cfm?q=<jeton>`.

**Aucune écriture en base.** Résultat : **9 jetons confirmés sur 15**
(8 fiches distinctes), 6 non confirmés.

## Confirmés — jeton présent sur la page RFQ WBParts

| Code | Jeton | NSN WBParts |
|---|---|---|
| `5LTJDA7Q5R` | `W7PCX-5` | `5945-01-478-2482` |
| `HAWEQEKT3Q` | `HRCL-85JV2` | `5935-01-099-8354` |
| `QL8UJP3X3S` | `JC-J2A-003` | `5945-01-249-4761` |
| `QL8UJP3X3S` | `M6106/19-014` | `5945-01-162-7280` |
| `U54ADDKDQ9` | `M83536/32-003L` | `5945-01-463-3569` |
| `WYK7TP7V6H` | `935235-9` | `5945-01-078-9297` |
| `X5HQP6Z8NT` | `M83536/12-008L` | `5945-01-411-7118` |
| `XA7V3XV77W` | `M500-D4A` | `5945-01-101-8282` |
| `XQJLXUZN5A` | `RFB-3334-5` | `5985-00-064-2216` |

Un jeton est retenu quand WBParts redirige vers une page RFQ et que le jeton
normalisé (majuscules, sans séparateurs) figure dans le HTML de cette page.

## Non confirmés

| Code | Jeton | Statut HTTP | Lignes RFQ |
|---|---|---|---|
| `4Q7HKJE8YQ` | `132-550-3004` | 200 | 0 |
| `FT4XFWQJSW` | `2-1617030-6` | 200 | 0 |
| `FT4XFWQJSW` | `M39016/6-116L` | 200 | 3 |
| `KUFV2MMZ1H` | `10001-2638710` | 200 | 0 |
| `U54ADDKDQ9` | `FCA-325-3203L` | 200 | 0 |
| `XX1DLWGK4A` | `260628406-A` | 200 | 0 |

Pour ces jetons, WBParts ne renvoie aucune page RFQ contenant le jeton : la
requête aboutit sur une page de recherche vide ou sans correspondance exacte.

## Ce que je propose

1. **Rien n'est écrit** : les 9 confirmations sont des correspondances
   WBParts, à valider avant de passer en `part_number` ou `nsn`.
2. Pour les 8 fiches concernées, deux champs possibles : le jeton en
   `part_number` et le NSN WBParts en `nsn` — chacun par migration
   conditionnelle, champ vide seulement.
3. Les 6 jetons non confirmés et les 56 fiches sans jeton restent dans la
   demande fournisseur.

Fichier : `docs/jetons-candidats-wbparts-verifies.csv` (15 lignes).

## Proposition locale 0121 (26 décembre) — remplacée par la migration 0129

`drizzle/migrations/0121_pn_nsn_wbparts_8_fiches.sql` : 8 UPDATE `part_number`
+ 3 UPDATE `nsn`, tous conditionnels (code exact, champ vide, `active IS TRUE`),
entrée au journal (`idx` 124, `when` 1815401019000), contrôle
`node scripts/check-migrations.mjs` OK.

| Mesure | Avant | Après |
|---|---:|---:|
| Fiches actives sans aucune référence | 69 | **61** |
| `part_number` posés | — | 8 fiches (9 jetons) |
| `nsn` posés | — | 3 fiches |
| Migrations appliquées en local | 117 | 132 |

**Pourquoi 3 NSN seulement** : cinq des huit NSN WBParts étaient déjà portés par
une autre fiche active (`5945-01-478-2482` → `GP1X591M8W`,
`5935-01-099-8354` → `5935010998354`, `5945-01-162-7280` → `5945012494761`,
`5945-01-411-7118` → `5945014117118`, `5945-01-101-8282` → `DCWC4T2YH3`). Règle
respectée : un NSN n'appartient qu'à un seul produit — ces fiches reçoivent le
`part_number` seulement. Pour `QL8UJP3X3S`, deux jetons confirmés mènent à deux
NSN différents : `part_number` = `JC-J2A-003, M6106/19-014`, pas de `nsn`.

Les 3 NSN posés sont uniques (vérifié : une seule fiche active chacun).
