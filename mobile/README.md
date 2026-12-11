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

## Rôles

- **Lecture seule** : consulter le stock et scanner.
- **Opérateur** : enregistrer les mouvements.
- **Responsable** : gérer les réglages de traçabilité, emplacements et accès.
- **Administrateur du site** : reçoit le rôle responsable automatiquement.

L’API et la base partagent les mêmes tables que le site. Appliquer la migration `../drizzle/migrations/0036_stock_mobile.sql` sur chaque base avant d’activer l’app, puis vérifier qu’elle est inscrite dans le journal Drizzle de l’environnement concerné.
