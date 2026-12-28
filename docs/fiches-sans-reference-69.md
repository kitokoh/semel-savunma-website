# Fiches sans aucune référence — 69 fiches actives

Relevé du 26 décembre 2026, base locale `127.0.0.1:5433/messavunma`.

> Mise à jour du 28 décembre 2026 : après application locale de la proposition
> WBParts (8 `part_number` et 3 `nsn`), il reste **61** fiches actives sans
> aucune référence. Cette proposition n'est pas encore une migration de `main`
> (voir `docs/revue-references-wbparts.md`). La liste ci-dessous reste la
> photographie historique du 26 décembre (69 fiches).

Ces fiches n'ont **ni NSN, ni `part_number`** : ce sont les seules à signaler comme
sans source confirmée. La liste complète est dans `docs/fiches-sans-reference-69.csv`.

## Répartition

| Plateforme | Fiches |
|---|---:|
| Diğer Ürünler | 33 |
| M48A5 / M60 / MOLF | 13 |
| M 911 Serisi | 11 |
| 5-TON | 2 |
| Hummer / HMMWV | 2 |
| STEYR 680M | 2 |
| ABRAMS M1A2 | 1 |
| LEO 1A5 | 1 |

| Famille | Fiches |
|---|---:|
| mecanique | 43 |
| electromecanique | 22 |
| hydraulique | 3 |
| structure | 1 |

13 fiches sur 69 portent déjà une photo ; 56 n'en ont pas.

## Piste : référence écrite dans le nom

Sur **13 fiches**, le nom français ou turc contient déjà un jeton qui a la forme
d'une référence (au moins 5 caractères, au moins 2 lettres et 2 chiffres, avec un
séparateur). Il n'est **pas** écrit dans `part_number` : rien n'est publié avant
validation.

| Code | Nom | Jeton(s) repéré(s) |
|---|---|---|
| `4Q7HKJE8YQ` | 132-550-3004 EYEPIECE Ensemble Optique Instrument | `132-550-3004` |
| `5LTJDA7Q5R` | MMS205 W7PCX-5 Relais Électromagnétique | `W7PCX-5` |
| `FT4XFWQJSW` | 2-1617030-6 HFW1201G01 M39016/6-116L 12V Double inverseur De | `2-1617030-6` · `M39016/6-116L` |
| `HAWEQEKT3Q` | HRCL-85JV2 Prise, Amovible Électronique Composants | `HRCL-85JV2` |
| `KUFV2MMZ1H` | 10001-2638710 E 470 Degree/Second Vitesse Gyro | `10001-2638710` |
| `QL8UJP3X3S` | JC-J2A-003 M6106/19-014 Relais | `JC-J2A-003` · `M6106/19-014` |
| `U54ADDKDQ9` | M83536/32-003L FCA-325-3203L Relais | `M83536/32-003L` · `FCA-325-3203L` |
| `WYK7TP7V6H` | Relais, 06481, 935235-9, STRUTHERS-DUNN, Compas de tir – 215 | `935235-9` · `STRUTHERS-DUNN` |
| `X5HQP6Z8NT` | EL2100403CGL M83536/12-008L Relais | `M83536/12-008L` |
| `XA7V3XV77W` | M500-D4A Relais | `M500-D4A` |
| `XQJLXUZN5A` | RFB-3334-5 | `RFB-3334-5` |
| `XX1DLWGK4A` | Gyroscope GSL 82 avec 260628406-A BOARD | `260628406-A` |
| `YZKCPT2T76` | 107-1-C-5/3D 16M | `107-1-C-5/3D` |

Ces jetons sont des **candidats**, pas des références confirmées : ils viennent
du libellé fourni par le catalogue, pas d'une source externe.

## Les 56 autres

Aucun jeton exploitable dans le nom. Pour celles-là, la seule piste reste la
demande au fournisseur : elles sont déjà dans les extraits
`docs/photos-fournisseurs-demandes/*.csv` (colonnes `part_number` et `nsn`
vides).

## Ce que je propose

1. **Ne rien écrire en base sans validation** : les 13 jetons sont proposés, pas
   appliqués.
2. Vérifier chaque jeton sur une source (page WBParts par P/N, fiche
   fournisseur) avant de le passer en `part_number`.
3. Les 56 autres : demande fournisseur, comme les 1 557 fiches sans photo.
