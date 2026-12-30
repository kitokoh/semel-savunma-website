# Recette Android des notifications Client et Stock (#75)

## Ce que la revue a vérifié

Sur le poste de revue, le SDK Android est installé et `adb devices` ne voit
aucun téléphone autorisé. **Aucun délai de livraison ni aucune réception
sur appareil ne sont validés.** Ne publier ni jeton ni identifiant de
téléphone, compte, courriel, corps de message ou document commercial.

Les tests Vitest des notifications, du routage et de l’envoi FCM ont réussi
avec un transport simulé. Les quatre tests Flutter de la boîte de réception
client ont réussi. Ils couvrent la lecture, le consentement révocable, la
fiche produit et le dossier depuis la boîte de réception. Ces contrôles
sont indépendants de l'affichage d'une notification par Android.

## Préparer la recette

Utiliser deux téléphones Android autorisés, les applications Client et
Stock de la version à vérifier, des profils de test distincts et des
événements fictifs en environnement de test. Conserver les données locales.
Relever version Android, version et numéro de build de chaque application,
état de la permission et état de l'application. Tester l'éligibilité du compte,
la permission système et le consentement commercial séparément.

## Parcours à jouer

| Essai | Action | Observation attendue |
|---|---|---|
| Permission | Sur une première installation de test, refuser la permission puis l’accorder et se reconnecter. | Aucune nouvelle inscription après refus. Après autorisation, l'appareil figure sous le bon compte et la bonne application. |
| Diagnostic | Depuis Intégrations, déclencher le test avec le même compte administrateur que celui enregistré sur l’appareil. | Vérifier le premier plan puis l’arrière-plan. Un envoi accepté par Firebase ne prouve pas la réception. |
| Annonce Client | Utiliser un compte de test éligible ayant accepté les communications. Envoyer une annonce immédiate, puis une planifiée. | Le premier plan affiche une notification dans l’application. Vérifier séparément réception, appui et lecture dans la boîte. Une annonce ne contient pas de dossier. |
| Devis et commande Client | Publier une offre de test, puis utiliser un événement de commande lié à un dossier accessible. | Au premier plan, actualiser sans déplacer le client. Depuis l’arrière-plan ou après fermeture normale, toucher la notification. Vérifier l’ouverture unique du bon dossier. Un identifiant inconnu ou ambigu ne doit rien ouvrir. |
| Gestion Stock | Sur le second téléphone, utiliser un administrateur de test éligible et provoquer une alerte de gestion. Répéter avec un opérateur non autorisé. | L'alerte de gestion est réservée aux destinataires autorisés. Le téléphone Client ne reçoit pas cette alerte interne. |
| Séparation | Déconnecter le compte A, connecter B, puis envoyer vers A et B séparément. Réessayer après une déconnexion hors ligne. | Aucun contenu du compte A ni ouverture de son dossier chez B. Vérifier aussi le volet de notifications Android. Le retrait d'un appareil ne coupe pas l'autre. |
| Reconnexion | Reconnecter A, sans réinstaller ni supprimer de données. | Réinscription de l’installation au bon compte. Une notification n’est ouverte qu’une fois. |

Répéter les essais de réception au premier plan, en arrière-plan et après
fermeture normale depuis les applications récentes. Un arrêt forcé est un
scénario distinct. Au démarrage à froid, comparer le parcours par l’icône
de l’application à celui par un appui sur la notification. Pour la lecture
dans la boîte, utiliser la ligne du bon dossier et vérifier son indicateur.

## Mesurer sans extrapoler

Dans `server/client-push.ts`, un envoi direct appelle la livraison immédiatement.
Une campagne sans date demande aussitôt le traitement de la file. Les envois
planifiés sont contrôlés toutes les 30 secondes en production. Une file occupée,
la capacité de traitement et le transport peuvent ajouter du temps. Les 30 secondes
ne sont donc ni une mesure ni une garantie de livraison.

Pour chaque essai, consigner en UTC le déclenchement, l’heure prévue si elle
existe, l’acceptation par le transport si disponible, la première observation
sur le téléphone et l’ouverture. Calculer le délai à partir de l'heure prévue
ou du déclenchement immédiat. Signaler « non mesuré » pour tout point absent.

| Appareil | Application et version | Scénario | État | Début UTC | Réception UTC | Délai | Résultat |
|---|---|---|---|---|---|---|---|
| A | Client | À renseigner | — | — | — | Non mesuré | À exécuter |
| B | Stock | À renseigner | — | — | — | Non mesuré | À exécuter |

## Relancer les contrôles locaux

Depuis la racine du dépôt avec les dépendances installées, exécuter
`pnpm exec vitest run server/client-push.test.ts server/client-notifications.test.ts server/services/fcm-routing.test.ts server/services/fcm-send.test.ts`.
Depuis `mobile`, exécuter
`flutter test --no-pub test/client_inbox_test.dart test/dossier_notification_test.dart`.
Le ticket reste ouvert jusqu’à la validation sur les deux applications.

Le test `flutter test --no-pub test/fcm_session_75_test.dart` vérifie le parcours
Android avec une messagerie simulée, y compris le retrait de l’identifiant
au changement de compte. Répéter avec `--dart-define=SEMEL_APP_FLAVOR=client`.
La [fiche de relevé](recette-75-fiche-releve.md) est réservée aux essais réels.
