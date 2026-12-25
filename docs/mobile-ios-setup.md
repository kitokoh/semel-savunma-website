# Configuration iOS manquante — Semel Stock / Semel Client

## État actuel

Le dossier `mobile/ios/` est un squelette Flutter par défaut :

- **Pas de `Podfile`** versionné → `pod install` impossible, les plugins
  (`firebase_core`, `firebase_messaging`, `flutter_secure_storage`, `mobile_scanner`,
  `image_picker`, `printing`, `video_player`) ne sont pas liés.
- **Pas de `GoogleService-Info.plist`** ni de configuration Firebase iOS.
- **Un seul bundle id** : `com.semelsavunma.semelStock` (dans `project.pbxproj`),
  aucune variante `Client`.
- **Pas de `PrivacyInfo.xcprivacy`** (obligatoire App Store depuis mai 2024).
- `app_update.dart` et `push_notifications.dart` sont gardés par `Platform.isAndroid` :
  sur iPhone, ni mise à jour ni notifications.
- Aucun build iOS en CI.

## 1. Fichiers ajoutés dans ce dépôt

| Fichier | Rôle |
|---|---|
| `mobile/ios/Podfile` | Dépendances CocoaPods, iOS 13 minimum, Firebase sans `use_frameworks!` global |
| `mobile/ios/Runner/PrivacyInfo.xcprivacy` | Déclaration des API à raison documentée, aucun tracking |
| `mobile/ios/Flutter/Stock-Debug.xcconfig` / `Stock-Release.xcconfig` | Bundle id `com.semelsavunma.semelStock`, nom « Semel Stock » |
| `mobile/ios/Flutter/Client-Debug.xcconfig` / `Client-Release.xcconfig` | Bundle id `com.semelsavunma.client`, nom « Semel Client » |
| `mobile/ios/Runner/GoogleService-Info.plist.example` | Modèle sans secret, à remplacer par le vrai fichier |

## 2. Ce qui exige Xcode (à faire sur un Mac)

### 2.1 Créer le schéma Client

1. Ouvrir `mobile/ios/Runner.xcworkspace` dans Xcode.
2. Dupliquer la configuration `Debug` et `Release` en `Client-Debug` et
   `Client-Release` (onglet *Project → Info → Configurations*).
3. Pour chaque configuration, affecter le fichier `.xcconfig` correspondant
   (*Project → Info → Configuration → Based on Configuration File*).
4. Dupliquer le schéma `Runner` en `Runner-Client` et pointer ses configurations
   vers `Client-Debug` / `Client-Release`.
5. Dans *Target Runner → General*, vérifier que `PRODUCT_BUNDLE_IDENTIFIER` vaut
   `$(PRODUCT_BUNDLE_IDENTIFIER)` (défini dans le xcconfig) et que
   `INFOPLIST_KEY_CFBundleDisplayName` vaut `$(APP_DISPLAY_NAME)`.

### 2.2 Firebase iOS

1. Dans la console Firebase, ajouter une application iOS pour **chaque** bundle id
   (`com.semelsavunma.semelStock` et `com.semelsavunma.client`).
2. Télécharger les deux `GoogleService-Info.plist`.
3. Les placer dans `mobile/ios/Runner/` (Stock) et `mobile/ios/Runner/Client/`
   (Client), et ajouter le second au target via Xcode.
4. Ajouter les secrets CI `FIREBASE_STOCK_IOS_PLIST_BASE64` et
   `FIREBASE_CLIENT_IOS_PLIST_BASE64`, sur le modèle des secrets Android existants.
5. Activer **APNs** : téléverser la clé `.p8` dans Firebase (*Cloud Messaging →
   Configuration Apple*), activer la capability *Push Notifications* et
   *Background Modes → Remote notifications* dans Xcode.

### 2.3 Capacités et entitlements

- `Runner.entitlements` : `aps-environment` (development / production).
- *Signing & Capabilities* : Team, provisioning profiles, Associated Domains si
  liens universels.

### 2.4 Info.plist

Ajouter (le fichier actuel ne les contient pas) :

- `CFBundleURLTypes` avec le schéma `semelclient` (retour OAuth mobile).
- `NSUserTrackingUsageDescription` : **ne pas ajouter** — l'app ne fait pas de
  tracking, et `PrivacyInfo.xcprivacy` le déclare.
- `UIBackgroundModes` : `remote-notification`.

## 3. Ce qui exige du code Dart

- `app_update.dart` : sur iOS, la mise à jour passe par l'App Store — remplacer le
  garde `Platform.isAndroid` par un message « Mettre à jour depuis l'App Store »
  ou masquer le bouton.
- `push_notifications.dart` : retirer le garde `Platform.isAndroid` une fois
  Firebase iOS configuré ; demander la permission via
  `FirebaseMessaging.instance.requestPermission()`.
- `mobile_scanner` : vérifier la permission caméra (déjà déclarée dans `Info.plist`).

## 4. CI

Ajouter un job `build-ios` sur `macos-latest` :

```yaml
- name: Build iOS (no codesign)
  working-directory: mobile
  run: |
    flutter build ios --release --flavor client --no-codesign \
      --dart-define=SEMEL_APP_FLAVOR=client \
      --dart-define=API_BASE_URL=https://semelsavunma.com.tr
```

La signature et l'upload TestFlight restent manuels (certificats Apple).

## 5. Critères de fin

- `pod install` passe sur un Mac.
- `flutter build ios --no-codesign` réussit pour les deux flavors.
- L'app se lance sur simulateur, l'écran de connexion s'affiche.
- `PrivacyInfo.xcprivacy` est présent dans le bundle.
