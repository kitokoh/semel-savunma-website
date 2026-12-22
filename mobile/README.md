# Semel Client et Semel Stock

Les variantes Android partagent le projet Flutter et utilisent des identifiants distincts.
- **Client** — une fois connecté au [portail client](https://semelsavunma.com.tr/fr/hesabim/mobil), télécharger l’application via `/api/mobile/client/latest.apk`. Le compte du site permet de passer et suivre les commandes.
- **Stock** — le [tableau de bord administrateur](https://semelsavunma.com.tr/fr/admin) propose Stock via `/api/admin/mobile/latest.apk` et Client via `/api/admin/mobile/client/latest.apk`. L’accès aux données du magasin dépend du rôle attribué dans l’administration.

### Mises à jour depuis une application déjà installée

La version 341 ouvre encore le navigateur. Installer une première fois la version signée qui inclut la mise à jour intégrée, sans désinstaller l’ancienne. Pour les mises à jour suivantes, ouvrir **Version** dans Client ou **Paramètres** dans Stock, puis **Rechercher des mises à jour**. La session de l’application suffit. Le téléchargement de Stock exige toujours un compte administrateur, celui de Client un compte client.

Une fois le téléchargement confirmé, le fichier est enregistré dans le cache privé de l’application. Android vérifie le paquet, la signature et le numéro de version avant de proposer l’installation. Si le téléphone demande une autorisation pour cette source, la confirmer pour cette application puis valider l’installation. En cas de refus, vérifier les droits du compte. Si la session a expiré, se reconnecter dans l’application. Un fichier incomplet ou une réponse HTML ne peut pas lancer l’installation.

Avant une mise à niveau, synchroniser les mouvements en attente sur chaque appareil. Les anciennes files sans identifiant de compte sont conservées mais ne sont pas envoyées automatiquement. Les nouvelles files sont propres à chaque opérateur. Après reconnexion, lancer la synchronisation depuis l’accueil. En cas de refus métier, vérifier la référence et la quantité avant de retirer le mouvement et de le saisir à nouveau.

Chaque mouvement est enregistré dans la file chiffrée avant son envoi. Si l’application se ferme ou si la réponse se perd, synchroniser depuis l’accueil sans ressaisir le mouvement. Le même identifiant est réutilisé et les mouvements suivants restent dans leur ordre de saisie.

## Retrouver son accès

Si la lecture de la session échoue, déverrouiller le téléphone et choisir **Réessayer**. Si le serveur est indisponible, vérifier le réseau puis réessayer. Une session expirée ramène à la connexion. Si Stock signale un accès refusé, faire contrôler les droits du compte indiqué, puis réessayer. La reprise vérifie la session et les droits sur le serveur avant d’ouvrir le magasin. Elle ne soumet aucun mouvement.

## Tester les deux variantes

Les commandes locales produisent des APK de test. Pour mettre à jour un appareil déjà en service, utiliser les APK signés de la livraison GitHub, disponibles dans les espaces ci-dessus. Si Android refuse la mise à niveau, conserver les données de l’application et vérifier le certificat et le numéro de version avec le responsable de la livraison.

```powershell
flutter test --flavor client --dart-define=EXPECTED_APP=client
flutter test --flavor stock --dart-define=EXPECTED_APP=stock
flutter build apk --release --flavor client
flutter build apk --release --flavor stock
```

## Espace client et service après-vente

Appliquer la migration `0058_service_client.sql` avant de déployer le serveur et les clients. Le devis est accessible dans le compte associé à l’adresse de la demande, même en cas d’échec du courriel. Une offre valide préremplit la recherche et la note de commande. Le client choisit l’article et confirme les quantités. Le prix proposé reste indicatif dans ce parcours, sans débit automatique.

Depuis le détail de commande, ouvrir « Messages et retours » sur la ligne concernée. Les avis publics sont publiés sur la fiche produit sous « Client Semel » et modérés depuis Administration → Messages. Les messages privés et les retours sont traités depuis Administration → Commandes → Messages et retours. Les réponses se consultent sur la même ligne de commande. Un accord de retour ne déclenche ni remboursement ni mouvement de stock.

## Semel Stock (Flutter)

Application native Android/iOS pour les opérations quotidiennes du magasin Semel Savunma. Elle utilise le catalogue et l’API du site existant; les comptes et les rôles magasin sont administrés depuis l’application.

## Fonctions

- Recherche dans les références actives par code, NSN et nom.
- Consultation des quantités, lots, numéros de série et emplacements déjà suivis.
- Réception, stock initial, production, retour, transfert, sortie et ajustements.
- Lot, série et emplacement activés séparément pour chaque mouvement. Aucun n’est obligatoire.
- Numéros de série générés à la demande; ils restent modifiables avant validation.
- Lecture QR, DataMatrix et Code 128; formats disponibles configurables par le responsable.
- File locale chiffrée pour les opérations créées sans réseau; chaque opération porte un identifiant unique afin d’éviter un doublon à la synchronisation.
- Accès aux données réservé aux comptes avec un rôle magasin ou administrateur.

## Configuration

L’API par défaut est `https://semelsavunma.com.tr`. Le cookie de session par défaut est `app_session_app`, correspondant à `APP_SLUG=app` côté serveur. Pour un autre slug, fournir les valeurs Dart define correspondantes :

```powershell
flutter run --dart-define=API_BASE_URL=https://semelsavunma.com.tr --dart-define=SESSION_COOKIE_NAME=app_session_app
```

Pour l’émulateur Android, utiliser l’adresse de l’hôte visible depuis l’émulateur, par exemple `http://10.0.2.2:3110`. Le serveur local doit accepter le trafic HTTP en développement. Ne pas utiliser HTTP pour une version distribuée.

## Démarrage local

Installer Flutter stable, Android Studio et le SDK Android, puis depuis ce dossier :

```powershell
flutter pub get
flutter doctor
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3110
```

La caméra est demandée uniquement à l’ouverture du scanner. iOS requiert Xcode et CocoaPods sur macOS pour compiler l’app iPhone.

## Notifications Android en temps réel

Les deux APK utilisent Firebase Cloud Messaging (FCM). Après connexion, l’application demande l’autorisation de notifications Android, enregistre le jeton de l’appareil sur le compte connecté et le retire à la déconnexion. Les notifications reçues au premier plan affichent un message dans l’application et actualisent les commandes ou le tableau de bord. Android affiche les notifications système lorsque l’application est en arrière-plan.

La configuration publique Firebase Android est propre à chaque identifiant d’application : `com.semelsavunma.semel_stock` (stock) et `com.semelsavunma.client` (client). Les fichiers `google-services.json` ne sont pas suivis par Git. Pour les builds de release GitHub, enregistrer les deux fichiers encodés en Base64 dans les secrets du dépôt `FIREBASE_STOCK_JSON_BASE64` et `FIREBASE_CLIENT_JSON_BASE64`. La CI vérifie les identifiants d’application et compile séparément les deux APK avec leur variante. Les builds locaux sans ces fichiers restent utilisables, mais ne reçoivent pas de notifications Firebase.

Le serveur utilise une clé de compte de service ayant le rôle Firebase Cloud Messaging API Admin. Un super administrateur enregistre le JSON complet dans **Administration → Intégrations → Notifications mobiles · Firebase** ; la clé est chiffrée en base et n’est pas renvoyée à l’interface. Le bouton de test envoie une notification à l’appareil connecté. La migration `0058_push_notifications.sql` ajoute uniquement le registre des appareils, sans modifier les données métier existantes.

## Rôles

- **Lecture seule** : consulter le stock et scanner.
- **Opérateur** : enregistrer les mouvements.
- **Responsable** : gérer les réglages de traçabilité, emplacements et accès.
- **Administrateur du site** : reçoit le rôle responsable automatiquement.

L’API et la base partagent les mêmes tables que le site. Appliquer la migration `../drizzle/migrations/0036_stock_mobile.sql` sur chaque base avant d’activer l’app, puis vérifier qu’elle est inscrite dans le journal Drizzle de l’environnement concerné.
