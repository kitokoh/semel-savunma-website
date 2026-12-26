# Notifications mobiles FCM — recette et suivi (#75, #141)

Ce document consigne ce qui est **vérifié par le code et les tests** et ce qui
**exige encore un appareil physique autorisé**. Aucun identifiant d'appareil,
jeton, FID ni contenu client n'y figure.

## 1. Ce qui a été corrigé et vérifié automatiquement

| Point | Constat | Correctif | Preuve |
|---|---|---|---|
| Ciblage FCM | `firebase_messaging` 17.2.0 enregistre un **Firebase Installation ID (FID)** via `register()`/`onRegistered`, mais le serveur envoyait `message.token` (déprécié). | Envoi par `message.fid` dans l'API HTTP v1. | `server/services/fcm-send.test.ts` |
| Cloisonnement rôle/application | Un compte client pouvait inscrire un appareil `stock` ; un admin pouvait inscrire un appareil `client`. | `auth.registerPushDevice` refuse `stock` sans rôle magasin (`operator`/`manager`) et refuse `client` pour un admin. | `server/routers.test.ts` |
| Alertes Stock | `listAdminPushDevices` ne visait que `users.role = 'admin'`, excluant les opérateurs/responsables magasin. | Jointure `inventory_access` : admin **ou** `operator`/`manager`, appareils `stock` uniquement. | `server/db.ts` |
| Déconnexion / changement de compte | Le dernier message restait en mémoire et pouvait s'afficher ou être acquitté sous le compte suivant ; `unregister()` Firebase invalidait le FID et cassait la reconnexion. | `unbind()` vide `latestMessage`, retire l'appareil côté serveur et n'appelle plus `FirebaseMessaging.unregister()`. `_notify` ignore tout message sans session. | `mobile/lib/push_notifications.dart` |
| Refus de permission | `_api` restait affecté avant le contrôle de permission. | `_api` n'est affecté qu'après autorisation ; en cas de refus, aucun appareil n'est inscrit. | `mobile/lib/push_notifications.dart` |
| Reconnexion | `onRegistered` ne se déclenche qu'à l'inscription : après déconnexion/reconnexion, le FID n'était pas réinscrit. | Le FID est mémorisé localement (`push_fid`) et réinscrit au compte connecté. | `mobile/lib/push_notifications.dart` |
| Réception vs ouverture (#141) | Seule l'ouverture était confirmée ; la réception en arrière-plan ne l'était pas. | Le handler d'arrière-plan envoie `acknowledge(event: "received")` pour les annonces Client ; l'ouverture reste `tap`/`read`. | `mobile/lib/push_notifications.dart` |
| Consentement commercial (#141) | Présent sur le web, absent de l'application Client mobile. | Case distincte, décochée par défaut, révocable, dans la boîte de réception mobile. | `mobile/test/client_inbox_test.dart` |
| Appareils enregistrés | Aucun écran ne montrait les appareils inscrits. | `clientPush.devices` (super-admin) + tableau agrégé par application/rôle, **sans jeton ni identifiant**. | `server/client-push.test.ts` |

## 2. Ce qui reste à faire sur appareils physiques autorisés (#75)

Ces points ne peuvent pas être prouvés par les tests unitaires et doivent être
réalisés avec des comptes et téléphones de test autorisés :

- [ ] Installer l'APK **Client** signé, se connecter avec un compte client de test, accorder la permission Android, vérifier l'inscription (compteur « Appareils enregistrés »).
- [ ] Depuis Administration → Intégrations → Firebase, lancer « Envoyer un test aux appareils de ce compte » et constater la réception **au premier plan** puis **en arrière-plan**.
- [ ] Vérifier les événements de commande et de devis côté Client, puis les alertes de gestion côté Stock ; contrôler le cloisonnement par rôle et application.
- [ ] Contrôler déconnexion, changement de compte, refus de permission et reconnexion : un message du compte précédent ne doit plus apparaître.
- [ ] Consigner versions et résultats **sans** identifiant d'appareil, jeton ou contenu client.

## 3. Suivi #141

- [x] P0 Consentement commercial explicite et révocable (web + mobile), sélection d'un client équipé, aperçu, confirmation, protection contre le double envoi (`claim` sur l'identifiant), historique par appareil en nombre (`accepted`/`failed`).
- [x] P0 Boîte de réception mobile, confirmations de réception et d'ouverture distinctes des acceptations Firebase.
- [ ] P1 Brouillons, ciblage multiple, planification, modèles multilingues, liens produits, automatisations, reprises et validation des campagnes — partiellement en place (campagnes programmées, produit actif, annulation) ; reste à compléter.
- [ ] P2 Rapports de conversion et assistance à la rédaction.

## 4. Tests

```sh
pnpm exec vitest run server/services/fcm.test.ts server/services/fcm-routing.test.ts \
  server/services/fcm-send.test.ts server/client-push.test.ts server/routers.test.ts
flutter test --flavor client --dart-define=EXPECTED_APP=client test/client_inbox_test.dart
```
