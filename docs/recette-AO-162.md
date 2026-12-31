# Recette lot AO · Vérifier les colis et les reliquats (#162)

Complément de `docs/recette-162.md` : couvre les écarts restants avec une
commande fictive mixte, **deux dates**, **deux colis**, une **livraison
partielle** et un **délai révisé**, plus l'autorisation, l'ancien et le nouveau
délai, l'absence de prix dans le colisage et la reprise après incident du
transport.

## Scénario

| # | Étape | Attendu | Résultat |
|---|---|---|---|
| 1 | Commande mixte fictive : 4 unités sur stock + 2 en fabrication | dossier, offre 80,00 € (frais de transport 5,00 €), commande `confirmed`, aucune date d'échéance | conforme |
| 2 | Validation par un rôle non habilité (`staff`) | refus « Rôle non habilité à valider une offre. » | conforme |
| 3 | Validation par un rôle habilité (`admin`) | `ok: true`, puis rejeu `already: true` sans doublon | conforme |
| 4 | Acceptation par une autre adresse | refusée | conforme |
| 5 | Acceptation par le client | une seule commande | conforme |
| 6 | Ancien délai : `changeLineTargetDate` sur la ligne fabrication | `previousDate: null`, `newDate: 2099-03-10`, notification consignée, ligne mise à jour | conforme |
| 7 | Sortie de stock de 4 unités | mouvement `issue` tracé, solde 10 → 6 | conforme |
| 8 | Colis 1 : 4 unités de stock, suivi `TR-AO-1` | expédition `in_transit`, colisage `PL-…` archivé | conforme |
| 9 | Reliquat après colis 1 | stock 4/4, fabrication 0/2, statut global `partially_shipped` | conforme |
| 10 | Colis fabrication avant « prêt » | refus, aucun colis | conforme |
| 11 | Fabrication `in_production → qc → ready`, puis colis 2 : 2 unités, suivi `TR-AO-2` | expédition créée, envoi consigné, deux colis au total | conforme |
| 12 | Livraison du colis 1 avec preuve `POD-AO-1` | ligne stock 4/4 livrée, ligne fabrication 0/2 livrée | conforme |
| 13 | Statut global après cette livraison partielle | `partially_delivered` après livraison du premier colis, tandis que le second reste ouvert | conforme |
| 14 | Incident transporteur : colis 2 passé en `exception` | la commande reste `partially_delivered`, colis restant ouvert | conforme |
| 15 | Reprise : colis 2 marqué livré, preuve `POD-AO-2` | statut global `delivered`, quantités livrées = expédiées | conforme |
| 16 | Rejeu de la reprise | `already: true`, aucun doublon | conforme |
| 17 | Délai révisé : `changeLineTargetDate` sur la ligne fabrication | `previousDate: 2099-03-10`, `newDate: 2099-04-22` | conforme |
| 18 | Historique des dates | deux entrées `commercial_date_changes` (`null → 2099-03-10`, `2099-03-10 → 2099-04-22`) et deux événements `date_change` | conforme |
| 19 | Colisage du client | `PL-…` archivé, PDF valide, suivi `TR-AO-1` et code article présents | conforme |
| 20 | Colisage : absence de prix | ni `10.00`, `20.00`, `80.00`, `5.00`, ni `EUR` dans le texte extrait | conforme |
| 21 | Colisage pour l'autre client (adresse tierce, même en majuscules) | `null` | conforme |
| 22 | Envoi transporteur avec l'adresse du client ou un autre transporteur | `invalid`, aucun envoi | conforme |
| 23 | Incident du transport : `submitLocal` rejette | `failed`, trace en base avec le destinataire | conforme |
| 24 | Reprise : même destinataire relancé | `sent`, trace `sent` | conforme |
| 25 | Autre destinataire sur un colisage déjà tracé | `locked` | conforme |
| 26 | Accès client au colisage avec l'adresse du transporteur | `null` | conforme |

## Statut partiel après correction

La note de départ sur la ligne 13 est obsolète : le test courant attend désormais
`partially_delivered` après livraison d'un colis alors qu'un autre reste en
transit. `markShipmentDelivered` met à jour les quantités livrées puis
`refreshOrderStatus` recalcule le statut global avec les colis actifs et les
quantités livrées. Le client voit donc une livraison partielle, pas une
commande entièrement expédiée ni entièrement livrée.

La recette PostgreSQL jetable du script
`scripts/test-migration-upgrade.mjs` exécute `partial-shipping-162.test.ts`
et `shipping-replay-ao.test.ts`. Elle a réussi dans le workflow CI
52989211589. Aucun vrai transporteur ni destinataire n'a été contacté.

## Exécution

Base jetable uniquement. Le script `scripts/test-migration-upgrade.mjs` monte
PostgreSQL 17 dans un conteneur temporaire, applique les migrations et crée la
copie isolée `semel_162_test`. Le test AO exige en plus `SEMEL_AO_162=1`.

```
node scripts/test-migration-upgrade.mjs            # recette de départ (OK)
SEMEL_AO_162=1 DATABASE_URL=postgres://qa:qa@127.0.0.1:55432/semel_162_test \
  node node_modules/vitest/vitest.mjs run server/services/shipping-replay-ao.test.ts
```

Résultat : `Test Files 1 passed (1)`, `Tests 1 passed (1)`.

## Limites

- Données fictives uniquement, courriel et notifications simulés (espion
  local) ; aucun envoi réel, aucun accès à la production.
- L'incident transporteur est simulé par un passage explicite du colis en
  `exception` et par le rejet de `submitLocal` ; la réception par un
  transporteur réel reste hors périmètre.
- Le délai révisé porte sur la ligne de fabrication (la seule ligne dont
  l'échéance avait été annoncée) ; la ligne stock n'a jamais reçu de date.
