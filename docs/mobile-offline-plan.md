# Plan de correction priorisé — mode hors-ligne (Semel Stock)

## Constat de départ

Ce qui existe déjà et fonctionne (à ne pas casser) :

- File d'attente chiffrée dans `flutter_secure_storage`, cloisonnée par opérateur
  (`semel_pending_operations_v1_<operatorId>`), dans `stock_api.dart` l. 283-360.
- Idempotence : `operationId` UUID persisté **avant** l'envoi, accusé de réception
  validé par regex UUID (`_receiptId`), ordre préservé, écritures sérialisées
  (`_serialized`), détection de changement de session (`_withQueue`).
- 11 tests dédiés dans `test/queue_test.dart`.

Ce qui manque :

1. **La préparation d'un mouvement exige le réseau.** `MovementScreen` appelle
   `inventory.products` pour chercher un produit et résoudre un code scanné. Sans
   réseau, on ne peut pas composer le mouvement — la file ne sert qu'à l'envoi.
2. **Aucune détection de connectivité** (`connectivity_plus` absent).
3. **La synchronisation est manuelle** (bouton sur l'accueil) : pas de rejeu au
   retour du réseau, ni au réveil de l'application.
4. **Aucun cache local du catalogue** (produits, emplacements, unités).

---

## P0 — Rendre le hors-ligne réellement utilisable

### P0.1 Cache local du catalogue

- Ajouter `sqflite` (ou `drift`) et une table `products_cache` :
  `id, code, nameFr/En/Tr/Uk, platform, nsn, unit, imageKey, updatedAt`.
- Alimenter le cache à chaque `products.search` / `products.detail` réussi, et par
  une synchronisation complète au démarrage quand le réseau est là
  (`products.list` ou `products.paged` paginé).
- `MovementScreen` et `_ProductPicker` lisent **d'abord le cache**, puis le réseau
  en arrière-plan. La recherche locale filtre sur `code`, `name*`, `nsn`.
- Le scan d'un code résout depuis le cache si le réseau échoue.
- **Critère d'acceptation** : en mode avion, ouvrir un mouvement, chercher un
  produit, saisir une quantité, valider → le mouvement part dans la file.

### P0.2 Détection de connectivité

- Ajouter `connectivity_plus`.
- Un service `ConnectivityService` expose un `Stream<bool>` et un état courant.
- Bandeau discret en haut de `StockHome` : « Hors-ligne — N mouvements en attente ».
- **Critère** : le bandeau apparaît/disparaît sans redémarrer l'application.

### P0.3 Synchronisation automatique

- Déclencher `syncOperations()` :
  - au retour de la connectivité (écoute du stream),
  - au réveil de l'application (`WidgetsBindingObserver.didChangeAppLifecycleState`
    → `resumed`),
  - après chaque mouvement enregistré hors-ligne (déjà le cas pour le premier).
- Verrou : un seul `syncOperations()` à la fois (le `_serialized` existant suffit).
- En cas de `MovementRejected` pendant la synchro : **ne pas bloquer la file** —
  marquer l'élément en erreur, continuer avec le suivant, et afficher un écran
  « 1 mouvement refusé — corriger / supprimer » (le `discardRejected` existe déjà).
- **Critère** : couper le réseau, enregistrer 3 mouvements, rétablir → les 3
  partent sans action de l'utilisateur, dans l'ordre.

## P1 — Robustesse et visibilité

### P1.1 Résolution de conflits

- Le serveur est la source de vérité : un mouvement refusé (stock insuffisant,
  emplacement inconnu) est **rejeté**, jamais réappliqué en boucle.
- Ajouter un statut local par élément : `pending | rejected | sent`.
- Afficher dans l'écran « File d'attente » : date, type, produit, quantité, statut,
  message d'erreur serveur.
- Ne jamais supprimer automatiquement un élément rejeté : l'opérateur décide.

### P1.2 Indicateur de fraîcheur du cache

- Afficher « Catalogue mis à jour il y a X min » dans les réglages.
- Forcer une resynchronisation si le cache a plus de 24 h et que le réseau est là.

### P1.3 Taille et purge du cache

- Purger les produits inactifs (`isActive = false`) à chaque synchro complète.
- Plafonner les images en cache (miniatures seulement, 200 Ko max).

## P2 — Confort

- `WorkManager` (Android) pour une synchro périodique même application fermée —
  à évaluer, le `ActivityJob.kt` existant montre déjà le pattern.
- Journal local des 50 derniers envois (succès/échec) pour le support.
- Test d'intégration `integration_test/offline_flow_test.dart` : mode avion simulé.

---

## Découpage en tâches

| # | Tâche | Dépend de | Estimation |
|---|---|---|---|
| 1 | Ajouter `sqflite` + `connectivity_plus` au `pubspec.yaml` | — | 0,5 j |
| 2 | `core/catalog_cache.dart` : schéma, lecture, écriture, recherche locale | 1 | 1,5 j |
| 3 | Brancher `MovementScreen` / `_ProductPicker` sur le cache | 2 | 1 j |
| 4 | `core/connectivity_service.dart` + bandeau hors-ligne | 1 | 0,5 j |
| 5 | Synchro auto (connectivité + cycle de vie) | 4 | 1 j |
| 6 | Statut par élément + écran file d'attente | 5 | 1 j |
| 7 | Tests : cache, synchro auto, rejet non bloquant | 2-6 | 1,5 j |
| 8 | Indicateur de fraîcheur + purge | 2 | 0,5 j |

**Total P0+P1 : ~7,5 jours-homme.**

## Tests à ajouter

- `test/catalog_cache_test.dart` : recherche locale par code, par nom, par NSN ;
  purge des inactifs.
- `test/offline_sync_test.dart` : 3 mouvements hors-ligne → retour réseau → 3 envois
  dans l'ordre ; un rejet au milieu n'empêche pas les suivants.
- `test/connectivity_banner_test.dart` : le bandeau reflète l'état.
