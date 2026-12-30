# Recette #75 — fiche de relevé terrain des horodatages (appareils A et B)

Fiche à remplir **sur les deux téléphones Android de test autorisés**, en
exécutant `docs/recette-75.md` (« Protocole manuel sur deux appareils
autorisés »). Elle sert à recueillir les horodatages et les observations qui
manquent aujourd'hui : la réception et l'ouverture au premier plan, en
arrière-plan et après fermeture, et le délai réel de bout en bout.

**État actuel : fiche vierge.** Aucun appareil n'a été utilisé dans cette
session ; aucune ligne n'est pré-remplie et aucun résultat n'est déclaré. La
livraison réelle n'est pas validée.

Référence : ticket #75 — https://github.com/kitokoh/semel-savunma-website/issues/75

## Comment remplir

- Une ligne par étape et par appareil. Ne rien inventer : une étape non faite
  reste vide ou porte « non fait ».
- **Heure d'envoi** : l'heure où le super-admin déclenche l'envoi de test.
- **Heure de réception** : l'heure lue sur le téléphone (barre de notification
  ou `SnackBar`), pas l'heure d'un autre écran.
- **Délai** = heure de réception − heure d'envoi. La file d'envoi est
  interrogée toutes les 30 s (`server/client-push.ts:64`) : un délai de 0 à
  30 s est attendu, plus le transit FCM. Un délai hors de cette plage est une
  observation à noter, pas une erreur à corriger dans la fiche.
- Écrire toutes les heures dans **un seul fuseau** et le noter en tête de
  fiche (par exemple « heure de Paris, UTC+1 ») ; préciser les minutes et les
  secondes.
- **Aucun identifiant réel** dans la fiche : ni jeton FCM/FID, ni adresse
  e-mail, ni numéro de téléphone, ni identifiant de compte ou de dossier
  réel. Utiliser les libellés anonymisés (`Appareil A`, `Compte 1`, `Dossier
  T1`).

## En-tête à remplir

| Champ | Valeur |
|---|---|
| Date de la campagne de mesure | |
| Fuseau horaire utilisé | |
| Testeur (initiales) | |
| Build client installée (version / date) | |
| Appareil A — modèle, version Android | |
| Appareil B — modèle, version Android | |
| Compte de test de A (libellé anonymisé) | |
| Compte de test de B (libellé anonymisé) | |
| Super-admin qui déclenche les envois | |
| Réseau utilisé (Wi-Fi / données mobiles) | |

## A. Inscription de l'appareil (étape 2)

| Appareil | Permission demandée | Réponse (Autoriser / Refuser) | Inscription constatée (`auth.registerPushDevice`, `app: 'client'`) | Heure d'inscription | Remarque |
|---|---|---|---|---|---|
| A | | | | | |
| B | | | | | |

## B. Réception et ouverture (étapes 3 à 6)

Une ligne par envoi de test. `n°` = numéro de l'annonce de test, dans l'ordre
d'envoi.

| n° | Appareil | État au moment de l'envoi | Heure d'envoi | Heure de réception | Délai | Ce qui s'est affiché (SnackBar / notification système / rien) | Appui : dossier ouvert = dossier de l'annonce ? | Entrée passée à « lu » dans l'inbox ? | Remarque |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A | Premier plan | | | | | | | |
| 2 | A | Arrière-plan (Accueil) | | | | | | | |
| 3 | A | Après fermeture normale (glissé hors des récents) | | | | | | | |
| 4 | A | Rouverte après fermeture (`getInitialMessage`) | | | | | | | |
| 1 | B | Premier plan | | | | | | | |
| 2 | B | Arrière-plan (Accueil) | | | | | | | |
| 3 | B | Après fermeture normale (glissé hors des récents) | | | | | | | |
| 4 | B | Rouverte après fermeture (`getInitialMessage`) | | | | | | | |

Rappel du comportement attendu : au premier plan, un `SnackBar` « titre ·
corps » et un acquittement `received` ; en arrière-plan et après fermeture, la
notification système et un acquittement `received` sans ouverture d'écran ; à
l'appui, `tap` puis ouverture du dossier référencé.

## C. Changement de compte et cloisonnement (étape 7)

| Appareil | Compte quitté | Compte reconnecté | Message destiné au compte quitté : affiché ? | Message destiné au compte quitté : acquitté sous le nouveau compte ? | Annonce du nouveau compte reçue après réinscription du FID ? | Heure de la reconnexion | Remarque |
|---|---|---|---|---|---|---|---|
| A | Compte 1 | Compte 2 | | | | | |
| B | Compte 2 | Compte 1 | | | | | |

Réponse attendue : « non » aux deux premières colonnes de résultat, « oui » à
la troisième. Toute réponse contraire est un **écart** à décrire en clair.

## D. Deux appareils (étape 8)

| Vérification | Résultat (oui / non) | Heure | Remarque |
|---|---|---|---|
| A et B reçoivent indépendamment la même annonce de test | | | |
| Déconnexion de A : A ne reçoit plus, B continue de recevoir | | | |
| Déconnexion de B : B ne reçoit plus, A continue de recevoir | | | |

## E. Délai réel (à comparer à la référence)

| État | Envoi n° | Heure d'envoi | Heure de réception | Délai | Dans la plage 0–30 s + transit ? |
|---|---|---|---|---|---|
| Premier plan | | | | | |
| Arrière-plan | | | | | |
| Après fermeture | | | | | |
| Premier plan (B) | | | | | |
| Arrière-plan (B) | | | | | |
| Après fermeture (B) | | | | | |

Référence architecturale : file interrogée toutes les 30 s
(`server/client-push.ts:64`) puis envoi FCM (`sendPushToUser`,
`server/client-push.ts:26`). Le délai réel n'a jamais été mesuré : c'est cette
section qui le produit.

## F. Écarts observés

| n° | Étape | Ce qui était attendu | Ce qui a été observé | Heure | Gravité (bloquant / mineur) |
|---|---|---|---|---|---|
| | | | | | |
| | | | | | |
| | | | | | |

## G. Contrôle croisé côté serveur (facultatif, sans donnée client réelle)

Si le testeur a accès à l'écran d'administration des envois
(`client/src/pages/PushCenter.tsx`, « Last 30 sends »), relever pour chaque
annonce de test :

| n° | Statut de l'envoi | `accepted` / `failed` | `receivedAt` affiché | `openedAt` affiché |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |
| 6 | | | | |
| 7 | | | | |
| 8 | | | | |

L'écran rappelle que l'acceptation par Firebase ne confirme pas l'affichage :
seule la colonne « heure de réception » de la section B fait foi pour la
réception.

## Ce que cette fiche ne prouve pas

- Elle ne remplace pas une build client signée ni un appareil réel : sans les
  deux téléphones autorisés, elle reste vide.
- Les tests automatisés (`docs/recette-75.md`, section « Couverture
  automatisée ») couvrent le cloisonnement côté serveur et le code Dart, pas
  la réception réelle.
- Tant que les sections B, C, D et E ne sont pas remplies et relues, la
  livraison réelle **n'est pas déclarée validée**.
