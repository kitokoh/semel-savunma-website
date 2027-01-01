# Consulter le courrier SEMEL

## Accès à la messagerie : l’interface d’administration

Dans **Communication → Boîte mail**, choisissez **Webmails** près du sélecteur d’adresse. Chaque destination s’ouvre dans un nouvel onglet, sans transmettre l’identité de la boîte active, les identifiants ou le brouillon. Fermez le sélecteur avec Échap pour revenir au même endroit.

- **Semel · .com.tr** ouvre [le raccourci webmail](https://webmail.semelsavunma.com.tr/). Le 1er janvier 2027, la version en ligne redirige encore vers l’administration turque. Au prochain déploiement, les raccourcis webmail et mail ouvriront la page Roundcube sans transmettre les paramètres du lien. Une passerelle d’équipe déjà approuvée reste prioritaire. Pour lire les boîtes du VDS sans dépendre de Roundcube, ouvrez directement [Communication](https://semelsavunma.com/fr/admin/communication).
- **Gmail** et **Outlook** ouvrent le service choisi avec sa propre session. Vérifiez l’adresse d’envoi dans ce service. Ouvrir ce lien ne connecte aucune nouvelle boîte.
- **Resend** est proposé lorsque l’intégration est configurée. Ce lien ouvre le suivi des envois.

Le sous-domaine [webmail.semelsavunma.com](https://webmail.semelsavunma.com/) répond HTTP 200 et présente une page de connexion Roundcube. Il relève d’un autre hébergement que le VDS .com.tr : la liaison avec les boîtes .com.tr n’est pas vérifiée. Ne saisissez pas leurs identifiants sur cet hébergement tant que son autorisation et sa liaison IMAP ne sont pas confirmées.

Sur téléphone, le serveur IMAP reste `mail.semelsavunma.com.tr` sur le port 993 avec TLS. Un raccourci web ne configure ni le compte IMAP ni le serveur d’envoi.

- [https://semelsavunma.com/fr/admin/mailbox](https://semelsavunma.com/fr/admin/mailbox) (français)
- [https://semelsavunma.com/tr/admin/mailbox](https://semelsavunma.com/tr/admin/mailbox) (turc)

Le domaine `semelsavunma.com.tr` redirige (301) vers `semelsavunma.com` : utilisez donc l’adresse en `.com`. Voir `docs/verification-messagerie-com-tr.md` pour le détail des contrôles du 26 décembre 2026.

### Anciens liens et onglet inconnu

Les adresses retirées du menu restent valides et ouvrent l’onglet correspondant de **Communication** :

| Ancienne adresse | Destination |
|---|---|
| `/admin/mailbox` | `/admin/communication` (boîte mail) |
| `/admin/mailbox?tab=contacts` | `/admin/communication?tab=contacts` |
| `/admin/emails` | `/admin/communication?tab=templates` |
| `/admin/messages` | `/admin/communication?tab=channels` (onglet des avis) |
| `/admin/messages?tab=newsletter` | `/admin/communication?tab=channels&panel=newsletter` |
| `/admin/communication?tab=history` | `/admin/communication?tab=workflow&panel=history` |

Un paramètre `tab` inconnu retombe sur la boîte mail, jamais sur une page vide : `/admin/mailbox?tab=inconnu` mène à `/admin/communication` et `/admin/messages?tab=inconnu` à `/admin/communication?tab=channels`. La newsletter et les invitations aux avis vivent dans l’onglet **channels** (`panel=newsletter` ou `panel=reviews`). Les raccourcis de la messagerie vers ces deux panneaux sont de vrais liens, atteignables au clavier ; le sélecteur de boîte, les boutons Reçus/Envoyés et le bouton Réessayer d’une erreur de liste sont des contrôles natifs dont le nom accessible suit la langue de la page (français, anglais, turc, arabe, russe, ukrainien).

## Depuis le navigateur

1. Connectez-vous au [portail d’administration](https://semelsavunma.com/fr/admin) avec un compte administrateur.
2. Ouvrez [Messagerie](https://semelsavunma.com/fr/admin/mailbox) ou [la même page en turc](https://semelsavunma.com/tr/admin/mailbox).
3. Dans le sélecteur de boîte, choisissez `info@semelsavunma.com.tr` ou `contact@semelsavunma.com.tr`. Les listes **Reçus** et **Envoyés** dépendent de l’adresse choisie.
4. Pour répondre, ouvrez le courrier puis utilisez **Répondre**. Pour écrire, cliquez sur **Nouveau message**. Vérifiez l’adresse d’expédition et les pièces jointes avant l’envoi.

Le dossier Rejets est associé à la boîte info. Si un élément manque, changez de page avant de filtrer. La recherche porte sur la page courante. La confirmation de mise en file indique que le serveur a accepté le message. La livraison se vérifie chez le destinataire.

**Modèles d’e-mails** affiche les aperçus. **Communication** permet de contrôler les transports. Pour lire le courrier, revenez à **Messagerie**. Le nom `mail.semelsavunma.com.tr` sert aux logiciels de courrier.

## Depuis un logiciel de courrier

| Réglage | Valeur |
|---|---|
| Serveur IMAP | `mail.semelsavunma.com.tr` |
| Port et chiffrement | 993 avec SSL/TLS |
| Identifiant | Adresse complète de la boîte |
| Mot de passe | Mot de passe propre à cette boîte, distinct du compte administrateur |
| Serveur SMTP | `mail.semelsavunma.com.tr` |
| Port et chiffrement en sortie | 465 avec SSL/TLS dès la connexion |
| Authentification SMTP | Obligatoire, avec les identifiants de la même boîte |

Dans l’application Gmail, choisissez votre profil, puis **Ajouter un autre compte → Autre → Personnel (IMAP)**. Configurez la réception et l’envoi comme ci-dessus. N’acceptez jamais une alerte de certificat. Dans Gmail sur ordinateur, l’ajout d’une adresse d’expédition seule ne synchronise pas les dossiers IMAP.

**Contrôle du 30 décembre 2026** — Les pages d’accès française et turque répondent HTTP 200. Les serveurs IMAP 993 et SMTP 465 ont présenté un certificat valide pour `mail.semelsavunma.com.tr` et répondu en TLS 1.3 avant authentification. Le [diagnostic interne](https://github.com/kitokoh/semel-savunma-website/actions/runs/52688066604) a validé le pont de messagerie, le relais SMTP avec une commande sans envoi et le signalement des nouveaux messages. Ces contrôles ne valident ni le mot de passe d’une boîte ni la remise à un destinataire.

**Contrôle du 29 décembre 2026 (depuis le poste Windows)** : IMAPS 993 et SMTP 465 répondent en TLS 1.2 avec un certificat valide pour le serveur de courrier (expiration le 17 mars 2027). Sur 465, Postfix annonce AUTH PLAIN/LOGIN sous TLS. Le port 587 n'a pas répondu lors du contrôle ; utiliser 465 en SSL/TLS et non STARTTLS. Aucun identifiant, aucun envoi et aucune modification DNS ou VDS. La connexion effective de chaque boîte et la remise du premier message de test restent à vérifier.

## Activation sur le VDS, uniquement si nécessaire

Le déploiement du site ne modifie aucun port de messagerie. Ne pas relancer l’activation tant que le contrôle TLS et SMTP 465 est positif. En cas d’indisponibilité, utilisez le portail pour envoyer pendant le diagnostic. L’administrateur du serveur peut exécuter `sudo bash scripts/semel-submission.sh` depuis une copie vérifiée du dépôt. Ce script vérifie l’installation Semel existante, sauvegarde les deux configurations, configure un accès SMTP sur 465 avec Dovecot, recharge les services et vérifie le chiffrement et le refus de l’envoi anonyme. Si UFW est actif, il autorise le port 465 en IPv4 en l’absence de blocage explicite. Il ne modifie ni le DNS, ni les mots de passe, ni les données du site.

Vérifier depuis un autre réseau que le port est accessible et le certificat valide. Le pare-feu du fournisseur doit permettre TCP 465. Vérifier ensuite sur le téléphone une connexion avec chaque adresse réellement configurée et, avec accord, la remise d’un message de test. Une exécution ultérieure de l’installateur contrôle le service sans recréer la configuration.

En cas de problème, conserver le chemin de sauvegarde affiché. Comparer les versions avant toute restauration manuelle. Retirer uniquement les blocs délimités par `SEMEL AUTHENTICATED 465 V1` dans `/etc/postfix/master.cf` et `/etc/dovecot/dovecot.conf`, contrôler avec `postfix check` et `doveconf -n`, puis recharger Postfix et Dovecot. Retirer la règle de pare-feu ajoutée pour ce service si nécessaire. Conserver les fichiers de correspondance des expéditeurs tant que le service en dépend.

Si une boîte n’a pas encore de mot de passe définitif ou si celui-ci est perdu, le responsable du VDS peut le définir en console privée avec `sudo semel-inbound password info` ou `sudo semel-inbound password contact`. Une modification impose de reconnecter les logiciels concernés.

## Contrôle du 21 décembre 2026

Les listes des deux adresses ont chargé dans Chrome avec une session administrateur. Le [test de transport](https://github.com/kitokoh/semel-savunma-website/actions/runs/50738713740) a validé les certificats, IMAPS et l’acceptation des deux destinataires sans envoyer de message. L’authentification IMAP externe avec les mots de passe définitifs reste à vérifier.

## Contrôles automatisés de la messagerie (fictifs, sans envoi)

Ces contrôles tournent sur un poste de développement avec deux boîtes fictives et un relais simulé ; ils n'ouvrent aucun socket et n'écrivent aucune donnée réelle. Les commandes se lancent depuis la racine du dépôt :

| Contrôle | Commande | Ce qui est vérifié |
|---|---|---|
| Aller-retour entre boîtes autorisées | `python scripts/test_mail_roundtrip_fictif.py` | Expéditeur, destinataire, fil (`In-Reply-To`), pièce jointe et digest ; un seul exemplaire par dossier ; HTML reçu conservé à part et jamais rendu. |
| Identité, réponse, transfert, reprise | `python scripts/test_mail_identity_switch.py` | `From` et enveloppe de chaque boîte, réponse et transfert dans le même fil, pièce jointe, `unknown` après déconnexion, nonce non rejoué. |
| Pont et pièces jointes | `python scripts/test_mail_bridge.py` | Lecture Maildir, quotas, formats refusés, refus SMTP 552, taille annoncée, reprise après incident. |
| Notifications de boîte | `python scripts/test_mailbox_notices.py` | Compteurs persistés sans contenu de courriel, un seul signal par nouveau message. |
| Refus SMTP relayé | `npx vitest run server/mailbox-send-refusal.test.ts` | Refus 5xx/413/422 sans texte du relais, même nonce, même boîte. |
| WhatsApp autorisé, désactivé, refusé | `npx vitest run server/whatsapp-refusal.test.ts` | Numéro fictif, absence de configuration, erreur API, modèle invalide. |
| Anciens liens, onglet inconnu, clavier, langues | `npx vitest run client/src/pages/admin/AdminMailbox.links.test.tsx` | Redirections, onglet inconnu, noms accessibles dans les six langues, Réessayer au clavier, boîte conservée après refus. |

Le résultat SPF, DKIM et DMARC n'est pas testé par ces commandes : il se contrôle sur le DNS du domaine et sur un message reçu par un destinataire autorisé (voir `docs/verification-messagerie-com-tr.md`). Aucun test ne modifie les enregistrements DNS.
