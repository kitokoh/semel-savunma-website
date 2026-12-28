# Diagnostic neutre du navigateur
Administration → Communication → Tests. Le flux SSE est désactivé par défaut
(SEMEL_WEB_NOTIFICATION_SSE_ENABLED=false) ; le diagnostic POST reste opérationnel.
Après recette navigateur et contrôle de la règle exacte Caddy, l’opérateur peut
autoriser le flux dans la configuration de déploiement. Le test ne démarre que sur clic dans
l'onglet. Il ne concerne aucun événement métier, ne déclenche aucun envoi externe
et n'ouvre aucun flux permanent.

- **Acceptation** : le serveur accepte un essai de 45 secondes, limité à un par
  compte authentifié et 100 simultanés pour le processus.
- **Réception** : si le flux est autorisé, une connexion SSE HTTP unique (EventSource) reçoit un
  nonce aléatoire unique, distinct de l'identifiant initial, puis se ferme.
  Aucune confirmation n'est possible avec le seul identifiant initial.
  Pas de polling. Le navigateur annule l'essai si le flux échoue, dépasse
  cinq secondes ou si l'utilisateur quitte le composant.
  L'ancien appel POST de lecture reste compatible avec un onglet déjà chargé,
  mais ne peut pas consommer un essai dont le flux est réservé.
- **Confirmation** : une troisième requête rapporte le nonce, une seule fois,
  dans le même onglet déclaré et avec le même cookie d'authentification.
- **Son** : déclenchement local séparé de la confirmation ; il ne garantit pas
  que le volume de l'appareil soit audible.

Les appels d'acceptation et de confirmation sont POST ; le flux SSE est un
GET (Accept: text/event-stream). Tous sont réservés au rôle administrateur,
avec l'origine canonique et le cookie d'authentification reconnu par
l'application. Pour le GET, Sec-Fetch-Site doit être same-origin ; Origin
peut être absent, mais jamais étranger. Le GET transporte uniquement deux
identifiants aléatoires de corrélation et ne contient ni cookie, ni nonce
de réception, ni secret d'authentification dans son URL.

En production, le SSE ne fonctionne qu'avec SITE_URL=https://semelsavunma.com,
afin de rester derrière la règle Caddy exacte du flux :
Cache-Control: private, no-store, no-transform. Cette règle est nécessaire
car l'adaptateur tRPC applique sa propre valeur no-cache, no-transform.
L'origine HTTP loopback n'est permise qu'en développement. Une autre
origine ne doit pas servir le test.

La liaison au cookie est un condensat HMAC avec clé aléatoire éphémère ; ni clé,
ni cookie, ni preuve ne sont stockés dans la base ou transmis à un fournisseur.
Les preuves expirent et ne survivent pas au redémarrage. Le serveur ne prouve
pas l'identité physique de l'appareil ni la révocation d'un JWT déjà copié ;
c'est une recette de transport aller/retour déclenchée par l'opérateur, pas un
WebSocket, un push en arrière-plan ni une preuve de livraison Firebase.

Tests : serveur Hono + adaptateur tRPC en mémoire, contexte utilisateur fictif,
mauvaises origines, métadonnées Fetch absentes/mauvaises, cookies différents,
absence de cookie, annulation, expiration, flux unique et rejeu. Une recette
HTTPS locale (nom .com résolu uniquement vers loopback, port 18443, certificat
de test, Caddy réel) confirme le reçu unique et les en-têtes privés. Le
navigateur Chromium n'a pas pu démarrer dans l'environnement de test ;
sa recette reste préalable à l'activation du lot.

## Limite mobile et gate de recette

Les deux applications partagent ActivityButton (lib/activity.dart), qui propose
un test local Android via MainActivity → ActivityJob.notifyActivity(test=true).
Le booléen envoyé au Dart signifie que NotificationManager.notify n'a pas rejeté
l'appel et que les permissions étaient présentes, pas que le téléphone a
effectivement affiché ou reçu un message serveur. Le job de fond est périodique.

Le client StockApi attache le cookie de session. Le FID enregistré et le
champ app déclaratif stock/client ne constituent pas une preuve d'identité
physique de l'installation. Avant une nouvelle recette de push :
- autoriser individuellement une installation Stock et une installation Client
  fictives à travers un enrôlement lié à la session et à sa génération ;
- obtenir le consentement local et ne cibler qu'une installation enrôlée,
  jamais une liste de terminaux ; révoquer la liaison au logout/changement ;
- créer une preuve isolée, à échéance, consommable atomiquement une fois, vers
  un seul destinataire de test et sans contenu métier ;
- distinguer acceptation fournisseur, réception du défi sur l'appareil,
  retour du nonce et affichage local ; vérifier aussi le refus de permission,
  la perte de connexion et un changement de compte.

Aucun FID, appareil, identifiant ni appel fournisseur réel ne participe au
présent lot. Aucun changement du canal mobile n'est proposé sans ces garanties.
