# Semel Stock (Flutter)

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
