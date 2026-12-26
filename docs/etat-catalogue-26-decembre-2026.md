# État du catalogue — 26 décembre 2026

Relevé lu sur la base locale `127.0.0.1:5433/messavunma` après la clôture du
relevé WBParts par P/N (1 120/1 120 fiches). Ce document ne certifie pas l'état
du VDS : avant toute release, lire `/api/health`, comparer le journal de
migrations, puis sauvegarder la base hors du VDS.

## Compteurs

| Indicateur | Valeur |
|---|---:|
| Produits au total | 5 497 |
| Actifs | 5 457 |
| Inactifs | 40 |
| Actifs **sans photo** | **1 557** |
| Actifs avec photo | 3 900 |
| Migrations appliquées en local | 116 |
| Entrées au journal | 122 |
| Fichiers de migration sur le disque | 122 |

## Fiches actives sans photo — composition

| Référence | Fiches |
|---|---:|
| NSN présent | 391 |
| P/N seul (sans NSN) | 1 110 |
| Aucune référence (ni NSN ni P/N) | 56 |

Les 1 557 clés d'image sont `NULL` (aucune chaîne vide).

## Où en est la recherche de photos

| Piste | Résultat |
|---|---|
| Bing (4 passages sur ~1 580 fiches + 1 passage sur 5 NSN) | épuisée, 0 résultat |
| WBParts mode NSN (397 fiches) | 9 fiches avec image, 6 publiées |
| WBParts mode P/N (1 120 fiches) | **27 fiches avec image, toutes publiées** (`0109`, `0119`) |
| Photos `nsnlookup` / `kkairis` | déjà en base |
| Photos bloquées en 403 | 5 sources fermées ou faux positif |
| CSV fournisseurs (1 311 codes) | aucune fiche sans `part_number` ne s'y recoupe |

Le relevé WBParts est **clos** : sur les 1 120 fiches P/N seul, 27 seulement
avaient une image exploitable, et elles sont toutes publiées. Les 1 093 autres
n'ont pas d'image WBParts.

## Ce qui reste à faire pour le catalogue

1. **Demander les photos aux fournisseurs** : le lot de travail est
   `docs/photos-fournisseurs-demandes/` (22 extraits + `index.csv` +
   `suivi-demandes.csv`), la lettre est `docs/demande-photos-fournisseurs-1573.md`
   (mails FR/EN/TR). Aucun courriel n'est envoyé automatiquement.
2. **Demander les `part_number` manquants** : `docs/demande-part-numbers-fournisseurs-2069.md`
   et `docs/part-numbers-fournisseurs-demandes/` (23 extraits). Depuis, 179 puis
   des compléments ont réduit ce lot ; il reste à le rafraîchir si besoin.
3. **Trancher le sort des 32 photos orphelines** sur fiches désactivées.
4. **Décider pour les 56 fiches sans aucune référence** (ni NSN ni P/N) : elles
   ne peuvent être cherchées nulle part en ligne.

## Mise en production

Voir [la checklist de mise en production](checklist-mise-en-production.md) et
[la fiche des migrations à rejouer](migrations-a-rejouer-production-0064-0099.md).

Points de vigilance :

- **Écart base/journal** : 116 migrations appliquées en local pour 122 entrées
  au journal — normal après les ajouts de migrations non encore rejouées en
  local ; vérifier sur le VDS avec `npm run db:migrate`.
- **`VDS_MAIL_ENABLED=false`** doit être posé avant le déploiement.
- **`SEMEL_APP_GID=986`** pour le dossier de l'application.
- Le déploiement reste derrière la création explicite d'une release et
  l'exécution manuelle du workflow sur le tag exact : un push sur `main` ne
  déploie pas.
