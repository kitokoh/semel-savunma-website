# Recette EH (#191) — Rattachement des boîtes .com.tr à Roundcube

Contrôle **local et hors ligne** du lot EH, branche `lot/eh-roundcube-validation`,
base commune `e74dfd3d`. Aucune clé, aucun changement DNS, aucune modification
serveur, aucun envoi réel, aucun secret. Le script ne fait que lire le
`Caddyfile.production` versionné et simuler ses réponses.

## 1. Ce que le contrôle prouve (sans authentification)

Source unique : le snippet `(semel_mail_entry)` du `Caddyfile.production`,
importé par les deux alias `mail.` (`.com` et `.com.tr`) et par
`webmail.semelsavunma.com.tr`.

| Requête | Attendu | Prouvé |
|---|---|---|
| `GET /` sans paramètre | `302` vers `https://webmail.semelsavunma.com/` | oui |
| `HEAD /` sans paramètre | `302` vers la même cible | oui |
| `POST /` (et PUT/PATCH/DELETE) | `404`, aucune redirection | oui |
| `GET /?_task=login`, `/roundcube/`, `/index.php` | `404`, aucune redirection | oui |
| En-têtes de la réponse | `Cache-Control: no-store`, `Referrer-Policy: no-referrer` | oui |

La cible ne porte ni paramètre, ni fragment, ni identité de boîte : la
redirection ne transmet pas le lien d'origine. Le site `.com.tr` lui-même
(`www.semelsavunma.com.tr`) redirige vers `semelsavunma.com{uri}`, pas vers
Roundcube.

## 2. Priorité de la passerelle d'équipe

Lorsque la passerelle d'équipe (`webmail.semelsavunma.com.tr` derrière
Authelia) est déjà approuvée, le snippet de renvoi de secours est retiré par
`scripts/prepare-webmail-team-caddy-route.py` et le bloc approuvé le remplace.
La politique Authelia est vérifiée en mémoire : `default_policy: deny`,
`policy: two_factor` sur le groupe `group:semel-webmail`, socket privé
`/run/semel-webmail-team/auth.sock`, TOTP non désactivé, cookie
`semel_webmail_gate`. Une politique `one_factor` est refusée. La double
authentification reste donc prioritaire et intacte.

## 3. Ce que le contrôle ne prouve pas

**La page de connexion Roundcube n'est pas une preuve d'accès IMAP ou SMTP.**
`https://webmail.semelsavunma.com/` répond HTTP 200 avec une page de connexion,
mais ce fait n'établit pas que les boîtes `info@` et `contact@` du VDS y sont
rattachées, ni qu'un envoi aboutirait. Le renvoi `302` s'arrête à la page de
connexion ; il ne dit rien du serveur IMAP ni du relais SMTP.

## 4. Prérequis manquants

1. **Rattachement IMAP** : hôte IMAP réel du VDS, port, TLS et compte autorisé
   pour `info@` et `contact@`, à vérifier avec des identifiants de test
   anonymisés fournis hors dépôt par le responsable habilité.
2. **Soumission SMTP** : hôte, port et `AUTH` du webmail vers Postfix, plus une
   trace de livraison sans contenu de message.
3. **Propriétaire de l'hébergement Roundcube** : `webmail.semelsavunma.com`
   relève d'un hébergement distinct du VDS ; son autorisation et sa liaison
   restent à confirmer.
4. **Identifiants de test** : aucun secret n'entre dans ce dépôt ; les essais
   d'authentification sont hors lot.
5. **Double authentification côté serveur** : la politique Authelia est
   vérifiée ici en mémoire, pas son exécution réelle.

## 5. Tests exécutés

```
python scripts/test_roundcube_eh.py -v
```

Le script couvre : les redirections `GET`/`HEAD` sans paramètres, le refus de
`POST` et des autres chemins, l'absence de transmission d'identité ou de
paramètre, la priorité et la double authentification de la passerelle, la
séparation explicite entre page de connexion et preuve IMAP/SMTP, et la
présence des prérequis manquants dans ce document.

## 6. Vérification complémentaire avec Caddy

`python -B scripts/check-roundcube-caddy.py` vérifie les trois alias en utilisant
l’image déjà présente de Caddy indiquée dans `docker-compose.production.yml`.
Il faut un moteur Docker local. Le test isole le conteneur du réseau, désactive
HTTPS pour cet essai et n’expose aucun port. Il n’utilise aucun compte.

La règle `path /` seule accepte aussi une URL avec paramètres. Le contrôle
de l’URI complète garantit que seule la racine sans paramètres ouvre le webmail.
Les 21 requêtes vérifient le statut, la destination et les en-têtes sur chaque
alias. La préparation de la route d’équipe se teste séparément avec
`python -B scripts/test-prepare-webmail-team-caddy-route.py`.

## 7. Limites

Ces tests laissent à confirmer la configuration active du VDS, les certificats
publics, l’authentification des boîtes de test dans Roundcube, la soumission
du courrier et le second facteur sur la passerelle d’équipe.
