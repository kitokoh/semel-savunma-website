# Semel Client et Semel Stock

Les variantes Android partagent le projet Flutter et utilisent des identifiants distincts.
- **Client** — espace web `/hesabim`, téléchargement facultatif via `/media/semel-client.apk` avec une session client et une commande en production, expédiée ou livrée. Le compte du site permet de passer et suivre les commandes.
- **Stock** — tableau de bord administrateur, `/api/admin/mobile/latest.apk`. L’accès aux données dépend du rôle magasin ou administrateur.

Avant une mise à niveau, synchroniser les mouvements en attente sur chaque appareil. Les anciennes files sans identifiant de compte sont conservées mais ne sont pas envoyées automatiquement. Les nouvelles files sont propres à chaque opérateur. Après reconnexion, lancer la synchronisation depuis l’accueil. En cas de refus métier, vérifier la référence et la quantité avant de retirer le mouvement et de le saisir à nouveau.

Chaque mouvement est enregistré dans la file chiffrée avant son envoi. Si l’application se ferme ou si la réponse se perd, synchroniser depuis l’accueil sans ressaisir le mouvement. Le même identifiant est réutilisé et les mouvements suivants restent dans leur ordre de saisie.

Les APK actuels utilisent une signature de test. Pour une diffusion durable, configurer une clé de signature stable dans le système de compilation.

```powershell
flutter test --flavor client
flutter test --flavor stock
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

## Rôles

- **Lecture seule** : consulter le stock et scanner.
- **Opérateur** : enregistrer les mouvements.
- **Responsable** : gérer les réglages de traçabilité, emplacements et accès.
- **Administrateur du site** : reçoit le rôle responsable automatiquement.

L’API et la base partagent les mêmes tables que le site. Appliquer la migration `../drizzle/migrations/0036_stock_mobile.sql` sur chaque base avant d’activer l’app, puis vérifier qu’elle est inscrite dans le journal Drizzle de l’environnement concerné.
