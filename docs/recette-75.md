# Recette des notifications push sur appareils Android (#75)

## Périmètre et contexte

Vérification du parcours de notification push (FCM) de l'application mobile
**client** sur deux téléphones Android de test autorisés, avec une version déjà
installée : permission, inscription de l'appareil, réception au premier plan,
en arrière-plan et après fermeture normale, ouverture du bon dossier depuis la
notification, et cloisonnement lors d'un changement de compte.

Référence du ticket : #75 — https://github.com/kitokoh/semel-savunma-website/issues/75

Branche de recette : `qa/75-fcm-devices`
(worktree `D:/Codex-Semel/qa-75-fcm-devices`).

## Comportement attendu (dérivé du code, à valider sur appareil)

Le protocole ci-dessous découle de l'implémentation actuelle. Chaque étape
renvoie au fichier qui porte la règle à observer.

- **Permission** — `mobile/lib/push_notifications.dart:55` demande
  `requestPermission(alert, badge, sound)`. Si le statut est `denied`
  (ligne 60), aucun appareil n'est inscrit pour le compte : la notification ne
  doit jamais arriver et aucun jeton n'est envoyé au serveur.
- **Inscription** — à l'octroi de la permission, `onRegistered` (ligne 68)
  mémorise le FID localement (`push_fid`, `_remember`, ligne 176) puis appelle
  `auth.registerPushDevice` avec `app: 'client'` (`_register`, ligne 184).
  À la reconnexion, le FID mémorisé est réinscrit au compte courant
  (lignes 98-102) car `onRegistered` ne se déclenche qu'à la première
  inscription.
- **Réception au premier plan** — `FirebaseMessaging.onMessage` (ligne 117)
  affiche un `SnackBar` « titre · corps » (`_notify`, lignes 143-165) et, pour
  une `announcement` du public `client`, acquitte `clientPush.acknowledge`
  avec l'événement `received`.
- **Réception en arrière-plan / après fermeture** — le handler
  `semelFirebaseBackgroundHandler` (lignes 11-30) acquitte `received` sans
  ouvrir l'écran. À la réouverture, `getInitialMessage` (ligne 104) rejoue le
  message comme ouvert (`foreground: false`).
- **Ouverture du bon dossier** — un appui sur la notification passe par
  `onMessageOpenedApp` (ligne 120) puis met à jour `latestMessage`. L'inbox
  client ouvre le dossier correspondant via `openClientDossier(dossierId)`
  (`mobile/lib/client_inbox.dart:287`, `mobile/lib/main.dart:4519`). Le dossier
  ouvert doit être celui référencé par la notification (`row['dossierId']`).
- **Changement de compte (cloisonnement)** — `unbind` (lignes 199-220) annule
  l'abonnement, vide `latestMessage`, appelle `auth.unregisterPushDevice` côté
  serveur, et **n'invalide pas** le FID local (commentaire lignes 217-219) pour
  permettre la reconnexion. `_notify` refuse tout message lorsque `_api == null`
  (lignes 145-147) : un message du compte précédent ne doit ni s'afficher ni
  être acquitté sous le compte suivant.

## Protocole manuel sur deux appareils autorisés

Pré-requis : deux téléphones Android de test **explicitement autorisés**, une
build client déjà installée, un compte client de test par appareil, et un
super-admin pour déclencher des **événements de test** uniquement (aucune donnée
client réelle, aucun courriel réel, aucun identifiant publié).

Pour chaque appareil (A et B), exécuter et horodater :

1. **Permission** — lancement à froid : la demande de permission apparaît.
   - Cas 1a : **Autoriser** → passer à l'étape 2.
   - Cas 1b : **Refuser** → vérifier qu'aucune notification n'arrive ensuite et
     qu'aucun jeton n'est inscrit (comportement `denied`).
2. **Inscription** — après octroi, vérifier côté serveur/admin que l'appareil
   est inscrit pour le compte (`auth.registerPushDevice`, `app: 'client'`).
3. **Premier plan** — application ouverte au premier plan : envoyer une
   annonce de test rattachée à un dossier. Observer le `SnackBar` et noter
   l'heure d'envoi et l'heure d'affichage.
4. **Arrière-plan** — application envoyée en arrière-plan (bouton Accueil) :
   renvoyer une annonce de test. Observer la notification système, noter
   l'heure.
5. **Après fermeture normale** — fermer l'application normalement (glisser hors
   des applications récentes, sans forcer l'arrêt des données) : renvoyer une
   annonce de test. Vérifier la réception, puis rouvrir l'application et
   vérifier le rejeu (`getInitialMessage`).
6. **Ouverture du bon dossier** — appuyer sur la notification : vérifier que le
   dossier ouvert correspond au `dossierId` de l'annonce, et que l'entrée passe
   à « lu » dans l'inbox.
7. **Changement de compte** — sur l'appareil A, se déconnecter du compte 1 puis
   se connecter au compte 2. Vérifier qu'un message destiné au compte 1 ne
   s'affiche pas et n'est pas acquitté sous le compte 2, et que le compte 2
   reçoit bien ses propres annonces après réinscription du FID.
8. **Deux appareils** — confirmer que A et B reçoivent indépendamment et que le
   retrait d'un appareil (déconnexion) ne coupe pas la réception de l'autre.

## Délai réel

**Non mesuré.** Le délai réel de bout en bout n'a pas pu être chronométré dans
cette session (voir « Blocage »). Référence architecturale à confronter à la
mesure terrain :

- En production, la file d'envoi est interrogée toutes les **30 s**
  (`server/client-push.ts:64`, `setInterval(..., 30_000)`), puis l'envoi passe
  par FCM (`sendPushToUser`, `server/client-push.ts:26`). Le délai attendu est
  donc d'environ **0 à 30 s de file + temps de transit FCM**, à mesurer sur
  appareil en relevant l'heure d'envoi (déclenchement admin) et l'heure
  d'affichage/réception pour chaque état (premier plan, arrière-plan, fermé).

## Cas non testés (aucun n'a été exécuté sur appareil dans cette session)

Tous les cas ci-dessous sont **non testés**, faute d'appareil Android de test
autorisé accessible à cette session :

- Permission : octroi et refus (cas 1a, 1b).
- Inscription de l'appareil et réinscription du FID à la reconnexion.
- Réception au premier plan (SnackBar + acquittement `received`).
- Réception en arrière-plan (acquittement sans ouverture).
- Réception après fermeture normale et rejeu à la réouverture
  (`getInitialMessage`).
- Ouverture du bon dossier depuis la notification (`dossierId`).
- Changement de compte : cloisonnement et non-acquittement sous un autre compte.
- Réception indépendante sur deux appareils et retrait d'un appareil.
- **Délai réel** de bout en bout (non chronométré).

## Blocage

Cette session ne dispose d'aucun moyen d'exécuter la recette sur appareils :
aucun SDK Android, aucun `adb`, aucun émulateur et aucun appareil physique
connecté ou autorisé sur la machine, et pas d'accès physique aux deux téléphones
de test. Les vérifications « permission / inscription / réception premier plan /
arrière-plan / après fermeture / ouverture du bon dossier / changement de
compte » exigent un appareil réel et **n'ont pas été simulées ni inventées**.
Le protocole ci-dessus est prêt à être exécuté par un testeur disposant des
deux appareils Android autorisés.

## Couverture automatisée (relancée dans ce worktree)

Les tests ci-dessous couvrent la logique push côté serveur. Ils **ne remplacent
pas** la recette sur appareil (permission, réception réelle, délai) mais ils
prouvent le cloisonnement par compte et par application que l'appareil doit
ensuite confirmer.

- `server/services/fcm-identity.test.ts` — **nouveau, 6 cas verts** : un
  événement client ne part que vers les appareils `client` du compte visé
  (jamais vers `listAdminPushDevices`) ; un compte sans appareil ne reçoit rien
  et le résultat le dit ; le diagnostic admin `testPushForUser` ne vise que
  `stock` et jamais un appareil `client` ; plusieurs appareils Stock bloquent le
  diagnostic (`multiple_devices`) ; les alertes de gestion ne visent que
  `listAdminPushDevices` ; un compte désinscrit ne reçoit plus rien.
- `server/services/fcm-routing.test.ts`, `server/client-push.test.ts`,
  `server/services/fcm-send.test.ts` — relancés verts (24 cas sur les deux
  premiers, le troisième inclus dans la suite FCM).
- `mobile/test/fcm_session_75_test.dart` — **nouveau, 7 cas verts** (voir ci-dessous) :
  couvre le changement de compte au niveau du code Dart de l'application
  (`PushNotifications.bind` / `unbind`, message courant vidé, aucun acquittement
  sous le second compte, FID mémorisé non réinscrit tant que `bind` n'a pas
  abouti).
- `mobile/test/client_inbox_test.dart` — **exécuté et vert (4 cas)** : la
  boîte de réception cliente (annonce, consentement, ouverture du dossier ou
  du produit) reste conforme.

Limite de la suite Dart : sous `flutter test`, `Platform.isAndroid` est faux et
`PushNotifications.bind` sort dès sa première ligne. Aucun cas de ce fichier ne
peut donc parcourir l'inscription réelle, la permission ou la réception : ils
verrouillent le retrait côté serveur et l'absence d'acquittement sous un autre
compte. La réception réelle reste à mesurer sur les deux appareils autorisés.

## Commandes exécutées

```bash
cd D:/Codex-Semel/qa-75-fcm-devices
# node_modules du worktree absent : jonction temporaire vers le dépôt principal,
# retirée ensuite (aucun fichier du worktree n'est modifié).
node node_modules/vitest/vitest.mjs run server/services/fcm-identity.test.ts
node node_modules/vitest/vitest.mjs run server/services/fcm-routing.test.ts server/client-push.test.ts

# Suite Dart (SDK Flutter 3.50.2 / Dart 3.14.2 du poste), hors ligne :
# flutter.bat échoue (pwsh absent), le test passe par le snapshot du SDK.
cd mobile
"C:/Users/hp/Documents/Codex/tools/flutter/bin/cache/dart-sdk/bin/dart.exe" \
  --packages="C:/Users/hp/Documents/Codex/tools/flutter/packages/flutter_tools/.dart_tool/package_config.json" \
  "C:/Users/hp/Documents/Codex/tools/flutter/bin/cache/flutter_tools.snapshot" \
  test --no-pub test/fcm_session_75_test.dart test/client_inbox_test.dart
```

Résultats : `fcm-identity.test.ts` 6/6 verts ; `fcm-routing.test.ts` +
`client-push.test.ts` 24/24 verts ; `fcm_session_75_test.dart` 7/7 verts ;
`client_inbox_test.dart` 4/4 verts. Aucun serveur, aucun réseau :
`outboundFetch`, le stockage et Firebase/FCM (doubles de test) sont simulés.

Aucun appareil Android n'a été utilisé dans cette session : la réception et
l'ouverture au premier plan, en arrière-plan et après fermeture restent **non
mesurées**, et la livraison réelle n'est pas déclarée validée.

## Anonymisation

Aucun identifiant d'appareil, jeton FCM/FID, compte client, courriel ou donnée
client réelle n'est publié dans ce document. La recette n'utilise que des
**événements de test** sur des appareils de test explicitement autorisés. Les
preuves terrain (captures d'écran, horodatages) doivent être jointes au ticket
après anonymisation des identifiants et des données de compte.
