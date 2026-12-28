# Diagnostic neutre du navigateur
Administration → Communication → Tests. Le test ne démarre que sur clic dans
l'onglet. Il ne concerne aucun événement métier, ne déclenche aucun envoi externe
et n'ouvre aucun flux permanent.

- **Acceptation** : le serveur accepte un essai de 45 secondes, limité à un par
  compte authentifié et 100 simultanés pour le processus.
- **Réception** : une deuxième requête reçoit un nonce aléatoire unique, distinct
  de l'identifiant initial. Aucune confirmation n'est possible avec le seul
  identifiant initial.
- **Confirmation** : une troisième requête rapporte le nonce, une seule fois,
  dans le même onglet déclaré et avec le même cookie d'authentification.
- **Son** : déclenchement local séparé de la confirmation ; il ne garantit pas
  que le volume de l'appareil soit audible.

Les trois appels sont POST, réservés au rôle administrateur, avec l'origine
canonique explicite de SITE_URL (par défaut https://semelsavunma.com), et le
cookie d'authentification reconnu par l'application. Si l'en-tête
Sec-Fetch-Site est fourni, il doit être same-origin. En environnement de
développement uniquement, SITE_URL peut désigner une origine HTTP loopback.
Une autre origine (y compris une variante de domaine) ne doit pas servir le test.

La liaison au cookie est un condensat HMAC avec clé aléatoire éphémère ; ni clé,
ni cookie, ni preuve ne sont stockés dans la base ou transmis à un fournisseur.
Les preuves expirent et ne survivent pas au redémarrage. Le serveur ne prouve
pas l'identité physique de l'appareil ni la révocation d'un JWT déjà copié ;
c'est une recette de transport aller/retour déclenchée par l'opérateur, pas un
WebSocket, un push en arrière-plan ni une preuve de livraison Firebase.

Tests : serveur Hono + adaptateur tRPC en mémoire, contexte utilisateur fictif,
mauvaises origines, cookies différents, absence de cookie, expiration et rejeu.
La vérification de l'accès réel derrière le proxy HTTPS et le test des deux
applications sur appareils physiques demeurent distincts.
