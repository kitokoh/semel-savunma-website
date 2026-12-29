# Recette #165 — Statut Partenaire distributeur / exclusivité de zone

Branche de travail locale: `qa/165-partner-territories-local` (base `origin/qa/165-partner-territories` = `4188d1af`).

## Périmètre demandé (Lot P)

- Simuler deux invitations pour une même zone puis deux acceptations simultanées.
- Vérifier l’expiration, le refus et la révocation, ainsi que l’absence de droits admin et stock pour le distributeur.
- Prouver qu’une demande non validée ne donne aucun point.
- Ajouter des tests dédiés.
- Ne modifier ni le schéma partagé ni les comptes existants.

## Constat de faisabilité (code présent sur la branche)

Recherche effectuée dans `server/`, `client/`, `drizzle/` (`distributor`, `partnerStatus`, `exclusiv`, `territoryZone`, `distributeur` hors pièces mécaniques `CAP,IGNITION DISTRIBUTION`).

- Aucune implémentation du statut « Partenaire distributeur » / accord de zone / exclusivité territoriale n’est présente.
- Aucun routeur tRPC, table Drizzle, migration, ni écran dédié à ce flux n’a été trouvé.
- Les occurrences `partner*` existantes concernent le partenaire logistique (transitaire/transporteur) des expéditions/packing list, pas le programme distributeur.

## Résultat

- **Blocage** : les cas de recette demandés ne peuvent pas être exécutés de bout en bout car la fonctionnalité #165 n’est pas implémentée sur cette base.
- Aucun test automatisé ajouté pour ne pas inventer une API/contrat inexistant.
- Aucun schéma partagé, aucune migration et aucun compte existant modifiés.

## Pré-requis pour exécuter la recette Lot P

1. Implémenter le modèle de données additif (proposition/statut, zone, durée, version de conditions, historique, statut accepté/refusé/expiré/révoqué).
2. Exposer les mutations/queries admin + client avec contrôle d’accès (client = ses propres données uniquement).
3. Verrouiller l’exclusivité de zone au niveau transactionnel (contrainte unique/transaction) pour empêcher deux acceptations concurrentes sur la même zone active.
4. Calculer la progression uniquement depuis des commandes livrées (événements métier vérifiables), jamais depuis une demande de devis.
5. Ajouter tests de concurrence (deux acceptations simultanées), expiration/refus/révocation, et contrôle d’accès (pas de droits admin/stock).

## Commandes exécutées

```powershell
git fetch origin qa/165-partner-territories
git worktree add D:/DevData-hp/Temp/opencode/qa-165 -b qa/165-partner-territories-local origin/qa/165-partner-territories
rg -n "distributor|partnerStatus|exclusiv|territoryZone|distributeur" server drizzle --glob '*.ts' --glob '*.sql'
```

## Limites

- Aucune donnée personnelle consultée/modifiée.
- Aucune intervention production.
- Aucun push.
