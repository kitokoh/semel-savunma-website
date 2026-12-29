# Recette #75 — alertes de gestion Stock, diagnostic admin et cloisonnement Client/Stock

## Périmètre de ce lot

Ce document ne traite que le volet **Stock** de la recette des notifications
push (#75), reçu sous le protocole `fb803f79` (`docs/recette-75.md`, branche
`qa/75-fcm-devices`, worktree `D:/Codex-Semel/qa-75-fcm-devices`) :

1. les **alertes de gestion Stock** (nouvelles demandes de devis et de
   commandes, étapes d'offre acceptée et de proforma signée, packing list,
   réponses au support, révision d'offre demandée) ;
2. le **diagnostic depuis le même compte administrateur** (bouton de test de
   la page Intégrations) ;
3. le **cloisonnement Client/Stock** par rôle et par application.

Le parcours client (réception au premier plan, en arrière-plan, après
fermeture, ouverture du dossier, changement de compte côté Client) relève du
protocole `fb803f79` et de `docs/recette-75.md` : il n'est pas repris ici.

**État de la mesure sur appareil : non mesuré.** Aucun téléphone Android de
test autorisé n'était connecté au contrôle de cette session ; aucune réception
réelle n'a été constatée ni simulée. Tout ce qui suit est soit vérifié par les
tests automatisés, soit **non mesuré** et à confronter sur appareil par le
testeur disposant des téléphones autorisés.

## Comportement attendu (dérivé du code)

### Alertes de gestion Stock

- **Destinataires** — `sendPushToAdmins` (`server/services/fcm.ts:127-134`)
  interroge `listAdminPushDevices` (`server/db.ts:2112-2123`), qui ne retient
  que les appareils inscrits avec `app = "stock"` **et** dont le compte est
  administrateur ou titulaire d'un accès magasin `operator`/`manager`. Un
  compte client sans accès magasin n'est jamais retenu, même s'il a enregistré
  un appareil avec l'application « stock ».
- **Événements émis** — demande de devis (`server/commercial-flow-router.ts:96`,
  `kind: "commercial_request"`), nouvelle commande
  (`server/routers.ts:1277`, `kind: "new_order"`), étape d'offre acceptée
  (`server/services/commercial-flow.ts:1046`), révision d'offre demandée
  (`server/services/commercial-flow.ts:1108` et `1172`), proforma signée
  (`server/services/order-flow.ts:498`), packing list envoyé
  (`server/services/packing-list.ts:259`), réponse au support
  (`server/support.ts:47`).
- **Rendu dans l'application Stock** — `PushNotifications._notify`
  (`mobile/lib/push_notifications.dart:143-165`) affiche un `SnackBar` au
  premier plan et met à jour `latestMessage` ; les écrans Stock abonnés à
  `latestMessage` (`mobile/lib/main.dart:1109` et `4194`) rechargent leurs
  données. En arrière-plan, le handler `semelFirebaseBackgroundHandler`
  (lignes 11-30) ne fait rien pour `appAudience != 'client'` : la notification
  système vient de la charge `notification` envoyée par FCM.

### Diagnostic depuis le même compte administrateur

- **Bouton** — page Intégrations, panneau « Notifications mobiles · Firebase »,
  libellé « Envoyer un test à un appareil Stock »
  (`client/src/pages/admin/AdminIntegrations.tsx:30` et `103`), actif seulement
  si la connexion Firebase est enregistrée, sans clé en cours de saisie.
- **Serveur** — `integrations.testPush` est une mutation `adminProcedure`
  (`server/routers.ts:1751`) : le diagnostic part **du compte administrateur
  connecté** (`ctx.user.id`), jamais d'un autre compte. `testPushForUser`
  (`server/services/fcm.ts:149-170`) ne vise que les appareils `stock` de ce
  compte (`listPushDevicesForUser(userId, "stock")`), envoie `data.kind = "test"`
  et **refuse de choisir** entre plusieurs appareils Stock
  (`blocked: "multiple_devices"`, aucun envoi).
- **Retour affiché** — `FirebaseTestStatus`
  (`client/src/pages/admin/FirebaseTestStatus.tsx:70-110`) distingue :
  aucun appareil Stock inscrit pour ce compte, plusieurs appareils inscrits
  (test bloqué, compte de recette à un seul téléphone), clé Firebase absente,
  demande acceptée par Firebase, envoi partiel, échec. Le texte rappelle que
  **Firebase ne confirme pas l'affichage** de la notification.
- **Sens à retenir** — « Acceptés par Firebase » est une acceptation de
  requête, pas une preuve de réception sur le téléphone.

### Cloisonnement Client/Stock

- **Inscription** — `auth.registerPushDevice`
  (`server/routers.ts:140-156`) : un appareil `stock` n'est inscrit que pour un
  administrateur ou un compte `operator`/`manager` ; un appareil `client` n'est
  inscrit que pour un compte non administrateur. Un compte client qui tente
  d'inscrire un appareil `stock` reçoit `FORBIDDEN` ; un administrateur qui
  tente d'inscrire un appareil `client` reçoit `FORBIDDEN`.
- **Application émettrice** — `_register`
  (`mobile/lib/push_notifications.dart:186-197`) envoie
  `app: appAudience == 'client' ? 'client' : 'stock'`. La valeur par défaut de
  `appAudience` est `stock` (`mobile/lib/app_flavor.dart`) : une build sans
  saveur explicite s'inscrit comme Stock.
- **Ciblage** — `sendPushToUser` (`server/services/fcm.ts:114-125`, requête
  ligne 119) réserve les événements client aux appareils `client` du compte
  visé (sauf `kind: "test"`, qui reste le diagnostic admin) ; `sendPushToAdmins`
  ne vise que les appareils Stock autorisés. Aucune alerte de gestion ne part donc vers un appareil
  Client, et aucun événement client ne part vers un appareil Stock.
- **Désinscription** — `unregisterPushDevice` retire l'appareil du compte
  (`server/db.ts:2096-2099`) ; `PushNotifications.unbind`
  (`mobile/lib/push_notifications.dart:199-220`) appelle cette désinscription
  à la déconnexion et vide `latestMessage`, sans invalider le FID local.

## Protocole manuel (appareils de test autorisés uniquement)

Pré-requis : un téléphone Android de test **explicitement autorisé**, une build
**Stock** déjà installée (saveur `stock`, application
`com.semelsavunma.semel_stock`), un **compte administrateur de recette**
dédié, la connexion Firebase enregistrée dans Intégrations, et des
**événements de test** uniquement (aucune donnée client réelle, aucun courriel
réel, aucun identifiant publié). Ne pas utiliser de compte de production ni de
téléphone personnel.

Pour chaque étape, noter l'horodatage local (fuseau du testeur) et le résultat
observé :

1. **Permission** — lancement à froid de l'application Stock, se connecter
   avec le compte administrateur de recette. La demande de permission Android
   apparaît (`mobile/lib/push_notifications.dart:55-65`).
   - Cas 1a : **Autoriser** → l'appareil doit être inscrit (`auth.registerPushDevice`,
     `app: "stock"`), visible comme appareil Stock du compte.
   - Cas 1b : **Refuser** → aucun appareil inscrit, aucune alerte de gestion ne
     doit arriver ; le diagnostic doit répondre « Aucun appareil Stock inscrit
     pour ce compte ».
2. **Diagnostic même compte** — rester connecté avec ce compte administrateur,
   ouvrir Intégrations → Notifications mobiles · Firebase, appuyer sur
   « Envoyer un test à un appareil Stock ». Relever le retour affiché
   (`FirebaseTestStatus`) et l'heure d'appui, puis l'heure d'affichage de la
   notification de test sur le téléphone, au premier plan puis en arrière-plan.
3. **Alertes de gestion** — depuis un second compte de test (client ou
   opérateur selon l'événement), déclencher des événements de test : demande de
   devis, nouvelle commande, réponse au support. Vérifier que l'appareil Stock
   du compte administrateur reçoit l'alerte correspondante, et que l'écran
   Stock se recharge (`latestMessage`).
4. **Cloisonnement** — avec le même téléphone, vérifier :
   - une alerte de gestion ne part jamais vers un appareil inscrit `client` ;
   - un événement client (offre prête, étape de commande) ne part jamais vers
     l'appareil `stock` ;
   - un compte client sans accès magasin ne peut pas inscrire d'appareil
     `stock` (refus `FORBIDDEN`) ;
   - un administrateur ne peut pas inscrire d'appareil `client` (refus
     `FORBIDDEN`).
5. **Déconnexion / reconnexion** — sur l'application Stock, se déconnecter :
   l'appareil est désinscrit (`unregisterPushDevice`) ; une alerte de gestion
   émise ensuite ne doit plus arriver. Se reconnecter avec le compte
   administrateur : le FID mémorisé est réinscrit (`push_fid`) et les alertes
   suivantes doivent de nouveau arriver.
6. **Plusieurs appareils Stock** — si le compte administrateur de recette a
   plusieurs appareils Stock inscrits, le diagnostic doit répondre
   « Plusieurs appareils Stock inscrits : test bloqué » sans rien envoyer.
   Utiliser pour la recette un compte de recette à **un seul** téléphone Stock.

## Résultats

### Réception sur appareil

**Non mesuré.** Aucun téléphone Android de test autorisé n'était connecté au
contrôle de cette session : permission, inscription, réception réelle au premier
plan, en arrière-plan et après fermeture normale, délai de bout en bout et
ouverture du bon écran Stock sont **non mesurés**. Aucune capture, aucun
horodatage terrain et aucun résultat de réception n'est joint ici.

### Délai réel

**Non mesuré.** La file d'envoi client est interrogée toutes les 30 s
(`server/client-push.ts:64`, `setInterval(..., 30_000)`) et l'envoi passe par
FCM (`server/services/fcm.ts:67-100`, `sendTokens`) ; le délai attendu est de 0 à 30 s de
file plus le transit FCM. Ce n'est **pas une mesure** : il doit être chronométré
sur appareil (heure d'appui du diagnostic ou de l'événement, heure d'affichage).

### Couverture automatisée (relancée dans ce worktree)

Tests serveur et interface, sans appareil, sans réseau réel (transport FCM
simulé) :

| Fichier | Cas | Résultat |
| --- | --- | --- |
| `server/services/fcm-identity.test.ts` | 6 | 6/6 verts |
| `server/services/fcm-routing.test.ts` | 4 | 4/4 verts |
| `server/services/fcm-send.test.ts` | 10 | 10/10 verts |
| `server/services/fcm.test.ts` | 5 | 5/5 verts |
| `server/client-push.test.ts` | 20 | 20/20 verts |
| `server/routers.test.ts` | 73 | 73/73 verts |
| `client/src/pages/admin/IntegrationPresentation.test.tsx` | 24 | 24/24 verts |

Total : **7 fichiers, 142 cas verts** (relevé du 29 décembre 2026, voir
« Commandes exécutées »). `server/commercial-flow-router.test.ts` (9 cas) a
aussi été relancé vert séparément. Les cas utiles au volet Stock :

- `fcm-identity.test.ts` — le diagnostic admin part vers un appareil Stock et
  jamais vers un appareil client ; plusieurs appareils Stock bloquent le
  diagnostic (`multiple_devices`) ; les alertes de gestion ne visent que
  `listAdminPushDevices` ; un appareil désinscrit ne reçoit plus rien.
- `fcm-routing.test.ts` — les événements client sont limités à `client` ; le
  diagnostic est limité aux appareils `stock` du compte connecté ; une panne de
  lecture des appareils ne fait pas échouer l'opération enregistrée.
- `routers.test.ts` (« push device registration isolation (#75) ») —
  inscription `stock` refusée à un client sans accès magasin (`viewer` inclus),
  acceptée pour `operator`, `manager` et `admin` ; inscription `client`
  acceptée pour un client, refusée à un administrateur.
- `fcm-send.test.ts` — l'envoi vise le FID par le champ `fid` de l'API v1 ; un
  appareil `UNREGISTERED` est retiré ; le diagnostic est bloqué avant tout
  appel fournisseur quand plusieurs appareils Stock existent ; le texte du
  diagnostic est neutre dans les six langues ; aucun appel fournisseur si la
  lecture des appareils Stock échoue.
- `fcm.test.ts` — les événements client ne publient ni prix ni donnée
  sensible sur l'écran verrouillé (cas générique, statut traduit, locale
  client, disponibilité de devis, photo d'expédition).
- `client-push.test.ts` — les agrégats d'appareils n'exposent jamais de jeton
  et restent réservés au super-administrateur ; l'inbox et les acquittements
  sont limités au compte connecté.
- `IntegrationPresentation.test.tsx` — l'interface distingue l'absence
  d'appareil, l'absence de configuration, le refus et l'acceptation, et
  affiche le blocage « plusieurs appareils Stock » sans révéler de diagnostic
  fournisseur (six langues).

### Non exécuté dans cette session

- `mobile/test/client_inbox_test.dart` et les tests Flutter en général :
  `flutter` et `dart` ne sont pas installés sur cette machine (`command -v`
  sans résultat). Rien n'a été compilé ni lancé côté mobile.
- Toute mesure sur appareil (voir « Non mesuré » ci-dessus).

## Commandes exécutées

```bash
cd D:/Codex-Semel/qa-75-fcm-devices
# node_modules du worktree absent : jonction temporaire vers le dépôt principal,
# retirée ensuite (aucun fichier suivi du worktree n'est modifié).
node node_modules/vitest/vitest.mjs run \
  server/services/fcm-identity.test.ts \
  server/services/fcm-routing.test.ts \
  server/services/fcm-send.test.ts \
  server/services/fcm.test.ts \
  server/client-push.test.ts \
  server/routers.test.ts \
  client/src/pages/admin/IntegrationPresentation.test.tsx

# Relancé séparément :
node node_modules/vitest/vitest.mjs run server/commercial-flow-router.test.ts
```

Résultat : `Test Files 7 passed (7)`, `Tests 142 passed (142)` ; puis
`commercial-flow-router.test.ts` 9/9 vert. Détail par fichier (relevé JSON
Vitest, 29 décembre 2026) : fcm-identity 6, fcm-routing 4, fcm-send 10,
fcm.test 5, client-push 20, routers 73, IntegrationPresentation 24.

```bash
# Vérification de l'absence d'outillage mobile :
command -v flutter dart   # aucun résultat
```

## Preuves anonymisées

- **Tests automatisés** : sortie agrégée ci-dessus (7 fichiers, 142 cas verts),
  rejouable par la commande. Aucun jeton, FID, identifiant d'appareil, compte
  client, courriel ou donnée client réelle n'y figure ; les fixtures sont
  fictives (`fid-stock-1`, `compte-a`, `test@example.invalid`).
- **Terrain** : aucune preuve de réception, aucun horodatage et aucune capture
  ne sont joints, faute d'appareil autorisé connecté.

## Blocages

1. **Aucun téléphone Android de test autorisé connecté** à ce contrôle : la
   réception réelle des alertes de gestion Stock, le diagnostic sur appareil et
   le délai sont **non mesurés**. Le protocole ci-dessus est prêt à être
   exécuté par le testeur qui dispose des appareils autorisés.
2. **`flutter`/`dart` absents de la machine** : les tests Flutter
   (`mobile/test/`) n'ont pas pu être relancés.
3. Aucune autre modification n'a été faite : pas de déploiement, pas de
   suppression, pas de secret, pas de donnée client, pas de vrai courriel, pas
   de push, pas de PR, pas de fusion.

## Anonymisation

Aucun identifiant d'appareil, jeton FCM/FID, compte client, courriel ou donnée
client réelle n'est publié dans ce document. Les noms de comptes et de jetons
cités dans les tests sont des fixtures fictives. Les preuves terrain
éventuelles devront être jointes au ticket après anonymisation des identifiants
et des données de compte.
