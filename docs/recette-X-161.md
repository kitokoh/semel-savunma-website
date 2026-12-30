# Recette #161 — Notifications client web et mobile (lot X)

Branche : `qa/30-x-notifications-client` — dossier `D:/Codex-Semel/30-x-notifications-client`.
Base : `1e369054` (revue #271). Aucun push, aucun déploiement, aucun envoi réel,
aucun appel Firebase, aucune donnée de production ni secret.

Tout ce qui suit est **simulé** (réponses d'API fictives, `example.invalid`,
références `DOS-2026-*`, `OFF-FICTIF-*`) sauf mention explicite « essai réel ».

## 1. Périmètre

Même dossier fictif comparé sur le web (`client/`) et sur Flutter (`mobile/`) :

| Point | Web | Mobile |
| --- | --- | --- |
| Compteur non lu | `ClientNotificationBell.tsx` : `rows.filter(r => !r.openedAt).length`, badge `N` / `99+`, en-tête `N non lues` | `client_inbox.dart` : aucune pastille chiffrée ; l'état non lu est porté par l'icône `mark_email_unread` de chaque ligne |
| Ouverture du bon dossier | `open(row)` → `navigate('/hesabim/dossiers/' + row.dossierId)` | `onTap` → `openClientDossier(context, api, row['dossierId'])` |
| Lecture | `acknowledge.mutate({id, event: 'read'})` seulement si `!row.openedAt`, puis invalidation de l'inbox | `_read(row)` : sort si `openedAt != null`, sinon `clientPush.acknowledge {id, event:'read'}` ; icône basculée si la réponse est `true` |
| Double réception | Le serveur dédoublonne (clé primaire `client_notification_reads`, `onConflictDoNothing`) ; côté web, une seule mutation par clic | `DossierNotification.recordTap(data, messageId)` ignore un `messageId` déjà traité ; `consume()` ne rend la cible qu'une fois |
| Changement de compte | L'inbox est une requête `protectedProcedure` filtrée sur `ctx.user.id` | `PushNotifications.unbind()` vide `latestMessage`, `dossierTap.clear()` ; une session sans `_api` ignore tout message |
| Textes FR / EN / TR / UK | `copy` dans `ClientNotificationBell.tsx` (6 langues, dont AR et RU) | `copy` / `consentCopy` dans `client_inbox.dart` (6 langues ; `consentCopy` : 4 langues) |

### Correspondance des clés de notification (vérifiée par lecture)

- Commercial (serveur, `server/services/client-notifications.ts`) :
  `dossier-offer:<offerId>`, `dossier-offer-accepted:<offerId>`,
  `dossier-offer-declined:<offerId>`, `dossier-shipment:<shipmentId>`,
  `dossier-date:<dateChangeId>`, `dossier-proforma:<proformaId>`,
  `dossier-event:<eventId>`. Toutes portent `dossierId` = id du dossier et
  `dossierReference` = référence.
- Annonce (`push_dispatches`) : id = UUID du dispatch, `dossierId` nul,
  `productCode` éventuel.
- Le préfixe réservé côté serveur est `dossier-` (`isCommercialNotificationKey`),
  et non `dossier:` : une clé `dossier:...` serait traitée comme un dispatch.

## 2. Preuves exécutées (simulées)

### 2.1 Flutter — `mobile/test/client_notification_x_test.dart`

```sh
flutter test --flavor client --dart-define=EXPECTED_APP=client \
  test/client_notification_x_test.dart \
  test/client_inbox_test.dart test/dossier_notification_test.dart
```

Résultat : **3 fichiers, 26 tests, 26 passés** (18 nouveaux + 4 `client_inbox_test.dart` + 4 `dossier_notification_test.dart`).

Couvert par les nouveaux tests :

1. Compteur non lu : 3 icônes non lues à l'affichage, aucun acquittement
   automatique, 2 après lecture d'une annonce.
2. Ouverture du bon dossier : la notification d'offre du dossier `d1` ouvre
   `d1` (`DOS-2026-AAAAAA`, `OFF-FICTIF-d1-R2`) et jamais `d2` ; la
   notification d'expédition du dossier `d2` ouvre `d2` (`DOS-2026-BBBBBB`,
   `CMD-FICTIF-D2`), après retour par la flèche de l'AppBar.
3. Lecture : une notification déjà lue (`openedAt` non nul) n'est pas
   réacquittée et ouvre quand même le dossier ; l'icône passe de
   `mark_email_unread` à `drafts_outlined` ; un seul appel `read`.
4. Changement de compte : la boîte du compte B (inbox vide) n'affiche ni la
   notification ni la référence du compte A, zéro icône non lue, aucun
   acquittement émis. Une ligne sans `dossierId` ne navigue vers aucun dossier.
5. Double réception (`DossierNotification`) : même `messageId` → une seule
   ouverture ; message suivant → de nouveau accepté ; facture et liste de
   colisage routent par l'identifiant de commande ; cible étrangère, ambiguë
   (deux lignes) ou malformée (entier, blanc, `kind` inconnu, sans id) →
   aucun dossier ; `clear()` ou session vide → tap abandonné.
6. Textes : titres, consentement, infobulles « Actualiser » / « Préférences »,
   état vide et message « Lecture non synchronisée » vérifiés en FR, EN, TR et
   UK ; message d'erreur + « Actualiser » vérifié dans les 4 langues.
7. Libellés web : titres web attendus (lus dans `ClientNotificationBell.tsx`)
   comparés au titre mobile ; écarts d'état vide constatés et figés.

### 2.2 Analyse statique

```sh
flutter analyze test/client_notification_x_test.dart
```

Résultat : `No issues found` (après retrait d'un import inutilisé).

### 2.3 Web

Aucune exécution : `node_modules` est absent du dossier (voir § 4). Les
constats web ci-dessous sont **de lecture seule**, non rejoués.

## 3. Écarts et constats (lecture statique, non rejoués)

| # | Écart | Portée | Statut |
| --- | --- | --- | --- |
| 1 | État vide : « Aucune annonce » (mobile) vs « Aucune notification pour le moment. » (web) | FR/EN/TR/UK | Constaté, figé par test ; non modifié (hors périmètre : seuls le test et ce document sont ajoutés) |
| 2 | Compteur : pas de pastille chiffrée sur mobile, seulement des icônes par ligne ; le web affiche `N` et `99+` | UX | Constaté ; aucune correction dans ce lot |
| 3 | Le mobile n'a pas d'action « Marquer comme lue » distincte de l'ouverture | UX | Constaté |
| 4 | `consentCopy` mobile : 4 langues (FR, EN, TR, UK), repli FR ; le web et `copy` en couvrent 6 | AR/RU | Constaté |
| 5 | Collision d'identifiants : `DossierNotification.consume()` accepte `row['id'] == target` **ou** `order['id'] == target` sans distinguer l'origine. Une facture dont l'`orderId` égale l'id d'un dossier ouvrirait ce dossier. Les UUID sont uniques par table, pas entre tables | Théorique | Constaté, non corrigé (code applicatif hors périmètre) |
| 6 | Le web navigue vers `/hesabim/dossiers/<dossierId>` sans vérifier que le dossier figure dans `commercialFlow.mine` ; la page détail filtre ensuite par `useParams` et `mine`. Mobile : `ClientDossierScreen` cherche l'id dans `commercialFlow.mine` et affiche « Dossier introuvable. » sinon | Sécurité | Constaté : le payload ne donne aucun droit, le serveur filtre |
| 7 | `open()` web déclenche `acknowledge` même si la ligne n'a ni `dossierId` ni `productCode` ; mobile aussi (`_read` avant toute navigation) | — | Comportement identique, conforme |
| 8 | Après retour d'un dossier, mobile recharge l'inbox (`_reload`) ; web invalide la requête | — | Comportement identique |

## 4. Limites et blocages

- **Web non exécuté** : `node_modules` absent dans le dossier. Les tests
  existants `client/src/components/ClientNotificationBell.test.tsx` n'ont pas
  été rejoués. Blocage d'environnement, pas de contournement tenté (aucune
  installation).
- **Aucun essai réel** : pas d'appareil, pas de compte, pas de Firebase. La
  réception FCM, la permission Android, l'affichage système et le
  comportement « cold start » restent à recetter sur appareils autorisés
  (voir `docs/architecture/mobile-notifications-recette.md`, § 2).
- **Flutter** : `flutter`/`dart` ne sont pas sur le PATH ; l'outil a été lancé
  par le snapshot `flutter_tools.snapshot` avec le SDK local. `mobile/assets/`
  n'est pas matérialisé dans ce clone partiel (sparse checkout) ; pour la
  durée du test, la ligne `assets:` de `mobile/pubspec.yaml` a été retirée
  localement puis remise. Aucun fichier partagé n'est modifié au commit.
- **Serveur** : `server/client-push.ts`, `client-push-storage.ts` et
  `services/client-notifications.ts` n'ont pas été exécutés (pas de
  `node_modules`, pas de base jetable dans ce lot). Le cloisonnement par
  `ctx.user.id` est vérifié par lecture uniquement.
- Le lot ne modifie ni le journal des migrations, ni les fichiers partagés,
  ni les autres dossiers.

## 5. Fichiers livrés

- `mobile/test/client_notification_x_test.dart`
- `docs/recette-X-161.md`
