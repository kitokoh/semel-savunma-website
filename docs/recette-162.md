# Livraison partielle et colisage (#162)

La commande de test contient cinq unités en stock et trois à fabriquer. Les cinq unités sont expédiées en deux colis, puis le lot fabriqué est expédié séparément.

Pour rejouer ce contrôle, lancer `node scripts/test-migration-upgrade.mjs` depuis la racine du projet avec Docker. Le script prépare une base PostgreSQL 17 temporaire sur l’interface locale, vérifie les migrations et crée une copie isolée nommée `semel_162_test`. Le test `server/services/partial-shipping-162.test.ts` exige aussi `SEMEL_PARTIAL_162=1`. Le transport de courriel et les notifications sont simulés.

Le scénario a été exécuté sur une base jetable. Les vérifications de colisage portent sur le PDF archivé et le texte extrait. La réception par un transporteur réel reste à contrôler séparément.

## Vérifications

| # | Contrôle | Attendu | Résultat |
|---|---|---|---|
| 1 | Sortie de stock supérieure au reste (6 pour 5) | refus, aucun mouvement | conforme |
| 2 | Expédition supérieure à la quantité de ligne (6 pour 5) | refus, aucun colis | conforme |
| 3 | Ligne fabrication expédiée avant « prêt » | refus, aucun colis | conforme |
| 4 | Sortie de stock de 5 | 1 mouvement `issue`, solde 10 → 5 | conforme |
| 5 | Colis 1 (stock, 3 unités) | expédition `in_transit`, colisage `PL-…` archivé, envoi consigné | conforme |
| 6 | Deux validations simultanées du même colis (2 + 2 pour 2 restantes) | une seule passe, l'autre est refusée | conforme |
| 7 | Nouvelle tentative du colis refusé | refusée (plus rien à expédier) | conforme |
| 8 | Reliquat par ligne après colis 1 | stock 5/5, fabrication 0/3, statut global `partially_shipped` | conforme |
| 9 | Ligne fabrication `pending → in_production → qc → ready` | transitions autorisées, une étape à la fois | conforme |
| 10 | Colis 2 (fabrication, 3 unités) | expédition créée, envoi consigné | conforme |
| 11 | Deux validations simultanées de l'offre | une seule validation effective, l'autre accuse réception (`already`) | conforme |
| 12 | Deux acceptations simultanées de la même offre | une seule commande créée | conforme |
| 13 | Rôle non habilité sur `validateOffer` | refus | conforme |
| 14 | Livraison des trois colis avec preuve | statut global `delivered`, quantités livrées = expédiées | conforme |
| 15 | Rejeu de `markShipmentDelivered` sur un colis livré | `already: true`, aucun débit ni livraison doublés | conforme |
| 16 | Colisage du client | `PL-…` archivé, PDF valide, sans prix ni montant | conforme |
| 17 | Accès de l'autre client au colisage | `null` (adresse tierce, même en majuscules) | conforme |
| 18 | Envoi transporteur | un seul destinataire, colisage archivé uniquement | conforme |
