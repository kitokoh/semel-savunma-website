# Recette 191 — Messagerie .com.tr, webmail et architecture d'envoi

Lot P1 « Mail webmail and sending architecture ». **Audit documentaire sans
modification de DNS, sans envoi réel, sans secret.** Les observations réseau
ci-dessous sont des relevés antérieurs, pas une nouvelle recette de la VDS.

Révision de référence : `4188d1af` (base de la branche
`qa/191-mail-architecture`), documentation de revue #260 corrigée sur
`b53b6596`. Relevés : PR #255,
`docs/verification-messagerie-com-tr.md`, notamment §5 (26/12) et §8 (29/12).

## 1. Inventaire (état du dépôt + relevés du 29 décembre)

| Élément | Valeur / limite de preuve | Source |
|---|---|---|
| MX | `10 mail.semelsavunma.com.tr` | `docs/verification-messagerie-com-tr.md` §2, §8 |
| SPF | `v=spf1 ip4:193.111.76.178 ~all` | même, §3, §8 |
| DKIM | sélecteur `vds2026` publié (`vds2026._domainkey`) ; signature d'un message livré non vérifiée ici | même, §3, §8 |
| DMARC | `v=DMARC1; p=none; adkim=r; aspf=r` (observation) | même, §3 |
| PTR | `mail.semelsavunma.com.tr` | même, §2, §3 |
| Boîtes / identités | deux boîtes distinctes `info` et `contact` (Maildir) ; `no-reply` est l'identité d'envoi automatique, pas une troisième boîte IMAP démontrée | `docs/messagerie-semel.md`, `scripts/mail_bridge.py`, `server/services/vds-mail.ts` |
| Soumission applicative locale | SMTP vers Postfix sur socket Unix `/run/semel-mail/smtp.sock`, sans port SMTP public requis | `server/services/vds-mail.ts`, `docker-compose.production.yml` |
| Pont Mailbox | HTTP privé sur socket Unix `SEMEL_MAIL_BRIDGE=/bridge/mail.sock` ; service `mailbox` exécutant `scripts/mail_bridge.py`, sans réseau, et relayant via `/relay/smtp.sock` (montage de `/run/semel-mail`) | `server/mailbox.ts`, `docker-compose.production.yml`, `scripts/mail_bridge.py` |
| IMAPS 993 | connexion TLS 1.2 et certificat validés depuis Windows le 29/12 ; aucune authentification | relevé §8 |
| SMTP 465 (TLS implicite) | TLS 1.2 et certificat validés ; EHLO/QUIT Postfix réussis, AUTH PLAIN/LOGIN annoncé sous TLS. Certificat annoncé valide jusqu'au 17/03/2027. Ni AUTH effectif ni remise vérifiés | relevé §8 |
| SMTP 587 (submission STARTTLS) | expiration depuis ce poste le 29/12 ; le timeout ne prouve ni désactivation ni panne générale. Pas de validation TLS/AUTH | relevé §5, §8 |
| Webmail HTTPS | `webmail.` : échec de négociation TLS ; `mail.` : HTTP 404. Cela ne démontre pas l'absence d'un service webmail sur la VDS | relevé §4, §8 |
| Interface admin | `/fr/admin/mailbox` : HTTP 200 (SPA), pas une preuve de session authentifiée ni de lecture/envoi | relevé §8 |

Le 26/12, les deux connexions 465 et 587 avaient expiré depuis le poste
Linux (§5). Le relevé Windows du 29/12 actualise donc **465** (TLS et annonce
AUTH observées) et **993**, sans établir que les identifiants fonctionnent,
que 587 est fermé ni que Gmail peut envoyer un message. L'affirmation
historique « soumission SMTP externe non activée » du §4 ne doit pas être
présentée comme un constat de désactivation sur 465/587 après ce relevé.
La remise réelle entre deux boîtes autorisées reste à vérifier (#83).

## 2. Qui envoie quoi (code du dépôt)

Il faut distinguer trois chemins, sans confondre les sockets :

1. **Envoi applicatif local** : `server/services/vds-mail.ts` vérifie
   `VDS_MAIL_ENABLED` et l'existence du socket
   `/run/semel-mail/smtp.sock`. Il construit le message (From commercial
   `contact` si `sales`, sinon `no-reply` ; Reply-To adapté,
   Message-ID et références si réponse), puis transmet l'enveloppe SMTP
   `MAIL FROM` / `RCPT TO` à Postfix sur ce socket Unix.
   Il ne passe pas par `SEMEL_MAIL_BRIDGE`.

2. **Administration Mailbox, comptes locaux** : `server/mailbox.ts`
   sélectionne explicitement `info` ou `contact` et appelle
   `local("send", input, …)` par HTTP sur le socket privé défini par
   `SEMEL_MAIL_BRIDGE` (Compose : `/bridge/mail.sock`). Le pont est
   **versionné** : `scripts/mail_bridge.py`, monté en lecture seule dans
   le service `mailbox` sans réseau. Sa fonction `submit` fixe
   `From` et l'adresse d'enveloppe au compte sélectionné, ajoute les
   en-têtes et transmet à Postfix via `Relay` sur
   `/relay/smtp.sock`. Elle conserve une copie de l'envoi et son état
   dans le stockage du pont (base locale, mise en file `queued` après
   acceptation SMTP). Ce statut ne prouve pas une remise finale.

3. **Compte Resend optionnel** : dans `server/mailbox.ts`, le troisième
   choix `resend` utilise son propre expéditeur configuré et
   `https://api.resend.com/emails` avec `Idempotency-Key` ; ce chemin
   est distinct du pont local et du transport du domaine .com.tr.

Les deux premiers chemins utilisent donc le même relais Postfix local,
mais pas la même interface de soumission. Les clients externes (Gmail,
Outlook, téléphone) et le webmail indépendant constituent un parcours
distinct ; l'annonce AUTH sur 465 ne démontre aucun de ces parcours.

### Mélange de comptes / défaut Gmail : diagnostic ouvert

Aucune cause unique n'est établie. Il faut distinguer la sélection du compte
dans l'interface, le chemin réellement utilisé (pont, envoi applicatif,
Resend ou client externe), l'identité affichée par Gmail, l'adresse
d'enveloppe et les éventuelles réécritures/alias côté transport. Le fait que
le code du pont utilise le compte sélectionné ne prouve pas à lui seul
l'identité d'un message effectivement livré.

Pour la recette K / #83, comparer avec des identifiants de test anonymisés
(A = info, B = contact) : compte sélectionné, chemin utilisé, From, Sender
si présent, Reply-To, Return-Path et `Authentication-Results` (SPF/DKIM/DMARC), corrélation
par Message-ID et statut de remise. N'inclure ni adresse de destinataire,
ni corps, ni identifiant personnel, ni secret. Aucun en-tête réel n'a été
collecté par Dev T ; le diagnostic reste ouvert et aucun envoi ne relève
de ce lot.

## 3. Ce qui reste à vérifier (non fait ici)

1. **Transport réel, développeur K / #83** : réception, envoi, sélection
   de l'identité et en-têtes d'authentification anonymisés. Ne pas confondre
   succès TLS/EHLO, AUTH, acceptation SMTP et remise effective.
2. **Webmail indépendant** : vérifier les routes HTTPS protégées, le certificat
   et le parcours d'authentification avec double facteur, sans conclure à
   l'absence du service sur le seul échec TLS observé. Toute décision de
   configuration ou de restauration est hors lot.
3. **Récupération de compte** : procédure de réinitialisation des mots de passe
   des boîtes, par le responsable habilité ; aucun secret ici.
4. **465 / 587** : la preuve 465 s'arrête à TLS/EHLO/QUIT et à l'annonce AUTH.
   Le 587 reste non concluant depuis le réseau testé. Les essais de transport
   et d'authentification sont réservés à K ; aucun test actif dans ce lot.

## 4. Recommandation

Conserver la séparation des boîtes, du pont Mailbox et de la soumission
applicative privée. L'accès SMTP authentifié externe, lorsqu'il est validé,
est une voie séparée et ne remplace pas ces sockets. Ne modifier ni DNS,
ni pare-feu, ni comptes, ni politique DMARC sur le seul fondement du présent
audit ; un durcissement DMARC exige d'abord une observation des messages
livrés et une décision du responsable.

## 5. Résultats et limites

- Contrôle documentaire de cohérence sur les sources versionnées et les
  relevés du 29/12 ; aucun nouveau test réseau ni essai de transport.
- Preuves non sensibles : distinction des deux sockets et du service pont,
  TLS/EHLO/QUIT observés sur 465, timeout sur 587 depuis le poste testé,
  état HTTPS non concluant pour le webmail. Pas de preuve AUTH, remise ou
  cause unique du défaut Gmail.
- Aucune donnée client, aucun secret, aucun message réel, aucune modification
  de production. Le transport reste au développeur K (#83).

## 6. Contrôle complémentaire du 30 décembre 2026

- Version active vérifiée : v2026.12.29-1, 132/132 migrations. Le routage
  des raccourcis HTTPS ajouté ultérieurement dans main n'est pas déployé
  sur cette version.
- `mail.semelsavunma.com.tr` répond HTTP 404 ; `mail.semelsavunma.com`
  et `webmail.semelsavunma.com.tr` échouent à la négociation HTTPS.
- `webmail.semelsavunma.com` répond HTTP 200 avec une page de connexion
  Roundcube. Le DNS le dirige vers un hébergement distinct du VDS des
  boîtes .com.tr. Cette page ne prouve pas que les identifiants des boîtes
  VDS y sont utilisables ; ne pas les confier à cet hébergement sans
  validation de la liaison et de son autorisation.
- La page intégrée `/fr/admin/mailbox` répond HTTP 200 sans preuve
  d'authentification. Aucun mot de passe, connexion à une boîte, envoi
  ni changement DNS/VDS n'a été effectué.

## 7. Pourquoi l'ancienne interface personnalisée ne s'ouvre plus

Le [journal du déploiement du 29 décembre](https://github.com/kitokoh/semel-savunma-website/actions/runs/52464710300/job/162306664740) indique à 07:26 UTC : `Webmail preservation not opted in; release left unchanged.` Le Caddyfile du commit actif `6d1821af` répond explicitement 404 à `mail.semelsavunma.com.tr`. Le mécanisme de préservation de la passerelle webmail d'équipe (`#219`) n'a donc pas ajouté ses routes HTTPS au fichier de cette release. Cela confirme une rupture de routage de l'accès web ; cela ne prouve pas que les boîtes, le thème ou les services d'origine ont été supprimés, ni que le même nom d'hôte servait auparavant cette page.

La récupération doit vérifier en privé la présence et l'état des services de webmail existants, de leurs sockets et de la configuration approuvée. Conserver la double authentification et l'isolation des boîtes. Ne pas créer le marqueur d'activation, réinitialiser les comptes, reconfigurer DNS ou recharger Caddy tant que les prérequis et la route cible ne sont pas validés. Les nouveaux raccourcis de main vers le portail d'administration ne reconstituent pas à eux seuls une interface indépendante avec son ancien thème.
