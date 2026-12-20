# SEMEL — communications et production Verinox

## Recette opérateur : Mailbox et Supervision

Cette liste ne lance aucun test. Les vérifications datées ci-dessous sont
historiques : elles ne prouvent pas l’état de la version aujourd’hui en ligne.

| Si vous voulez vérifier… | Commencer par… | Ce que le résultat établit |
|---|---|---|
| Version, base et passerelle Mailbox | Comparer `/api/health` au déploiement attendu ; consulter le contrôle `HEAD /health` du pont privé dans le [script de déploiement](../../scripts/rollout.sh). | La version et la base d’un côté, l’accès au pont depuis l’application de l’autre. Aucun message lu ou remis ; aucun diagnostic des boîtes à partir du contrôle web seul. |
| SMTP local ou TLS IMAPS | **Administration → Communication → Tests**, avec un super-administrateur. Voir [les contrôles sans message](./admin-communication.md#distinguer-les-vérifications). | Capacités du transport sans contenu ni accès à la boîte. Ne prouve ni l’authentification IMAP ni la remise à l’extérieur. |
| Cloche, son ou composition | [Tester le son dans l’onglet](./admin-mailbox-alerts.md) ou [afficher l’aperçu du brouillon et de sa signature](./mailbox-signatures.md). | Son local et texte prévisualisé. Ni nouvelle alerte serveur, ni envoi. Un onglet masqué ou un navigateur muet peut empêcher le son. |
| Réception, envoi et téléchargements réels | [Recette avec fichiers fictifs](./mailbox-attachments.md#vérifier-avec-des-fichiers-fictifs), **après approbation séparée du brouillon exact et des adresses contrôlées**. | **En file** : Postfix a accepté le message. **Reçu** : la boîte destinataire contrôlée a confirmé la réception. **Vérifié** : le fichier téléchargé correspond au fichier fictif approuvé. |
| Sentry ou PostHog | **Administration → Intégrations → Supervision**. Voir [Sentry](./admin-sentry-monitoring.md#activation-contrôlée) et [PostHog](./posthog-technical-health.md#activation-volontaire-non-réalisée). | L’aperçu local Sentry ne contacte pas le fournisseur. Un statut activé, une acceptation HTTP et un événement effectivement visible dans le projet privé sont des preuves distinctes. Le pouls PostHog ne vérifie pas Mailbox. |

Si **En file** est le dernier état connu, ne pas renvoyer d’emblée.
Contrôler **Envoyés** dans Mailbox, demander la confirmation de la boîte
de test et consigner « reçu non confirmé » tant que la preuve manque.
Si seule la cloche échoue, vérifier d’abord que l’onglet est actif et que
le relevé s’est terminé ; ne pas toucher à la configuration SMTP.

Consigner seulement la version, l’heure UTC, l’étape, le résultat et
l’action suivante dans le canal interne autorisé. Ne pas recopier les
adresses, objets, en-têtes, corps, fichiers, captures de boîte, DSN, clés
ou journaux bruts dans un ticket, Git ou une conversation. Laisser les
fournisseurs externes désactivés ; une vérification Mailbox ou un aperçu
local ne justifie ni l’activation de Supervision, ni un signal fournisseur.
Ne pas utiliser de données réelles dans les contrôles de recette.

## État actuel au 18 décembre 2026 — messagerie transactionnelle

Le test externe autorisé est arrivé dans la boîte de réception Gmail. Gmail a validé SPF, DKIM et DMARC. Le test utilisait le conteneur applicatif, le socket Unix Postfix, no-reply comme expéditeur et contact en Reply-To. Dovecot a confirmé la réponse manuelle dans contact/INBOX. Une réponse automatique distincte, marquée Auto-Submitted: auto-replied et adressée à no-reply, est arrivée dans info/Rejets. Le test ne déclenche aucune commande client.

Après bascule de v2026.12.18-2, le conteneur stable a confirmé la valeur true et l’accès au socket. File Postfix vide, 58 migrations sur 58 et HTTP 401 sans session pour les deux APK. Le réglage VDS_MAIL_ENABLED=true dans /opt/semel/.env autorise les envois individuels via Postfix. Les préférences de notification continuent de s’appliquer. L’inscription alerte l’équipe. Les mises à jour de commande peuvent notifier le client. Les réponses commerciales et pro forma restent soumises à une action de l’équipe. Aucune campagne ne doit utiliser ce transport.

Pour suspendre les nouveaux envois, régler VDS_MAIL_ENABLED=false et recréer le service app avec la version et le commit actifs via scripts/rollout.sh. Ne pas vider la file Postfix. Vérifier séparément la configuration du processus et le socket /run/semel-mail/smtp.sock. Le point /api/health vérifie la version et la base, pas le transport SMTP. Le script doit être en LF, règle inscrite dans .gitattributes après un échec de lecture de pipefail avec CRLF.

Les sections suivantes conservent les étapes antérieures à l’activation.

## Mise à jour du 18 décembre 2026 — réception et applications

Le dernier message du ticket Verinox lors de la publication était la demande de vérification de 08 h 35. Le test SMTP depuis GitHub avait expiré. Les journaux Postfix ont néanmoins montré deux adresses IPv4 publiques distinctes, hors VDS, avec EHLO et STARTTLS réussis. Les deux serveurs DNS de Verinox ne publiaient aucun MX et le domaine racine et mail pointaient déjà sur le même VDS. Les services de messagerie étaient actifs et les deux boîtes validées.

Le MX racine de semelsavunma.com.tr est publié avec priorité 10 vers mail.semelsavunma.com.tr et un TTL de 3 600 secondes. Résolution confirmée depuis le poste. La réception d’un message externe reste à vérifier. Le MX ne modifie pas VDS_MAIL_ENABLED.

### Confirmation de Verinox et reprise du déploiement

Le 18 décembre à 11 h 47 (Türkiye), Verinox a confirmé dans le [ticket 175865](https://www.verinox.com.tr/panel/destek/175865) une connexion depuis un autre centre de données. Postfix a répondu 220 sur TCP 25. STARTTLS a négocié TLS 1.3 avec un certificat valide pour mail.semelsavunma.com.tr. Le support confirme la cohérence des enregistrements MX, A et PTR et attribue le délai GitHub au filtrage sortant de son réseau de test. Aucun message transmis pendant ce contrôle.

La réception SMTP utilise le port 25 et la lecture IMAPS le 993. Les ports de soumission 465 et 587 restent fermés. Les deux boîtes sont donc consultables par IMAPS. Pour les réponses commerciales, l’application utilise le socket local Postfix après activation de VDS_MAIL_ENABLED. Tester la remise externe, la réponse vers contact et la séparation avec info avant de conclure la recette. Les campagnes restent hors du VDS.

Les deux APK ont été compilés mais la [livraison 117](https://github.com/kitokoh/semel-savunma-website/actions/runs/50237770473) a échoué pendant la phase de déploiement sur le VDS. Avant la reprise, /api/health indiquait v2026.12.17-9 et 58 migrations sur 58. Depuis la PR 36, GitHub construit les images Docker app et migrate pour linux/amd64 à partir des sources suivies, vérifie au moins 5 Gio disponibles sur le VDS, transfère les images par SSH et compare leurs identifiants avant la sauvegarde et les migrations. La [livraison 120](https://github.com/kitokoh/semel-savunma-website/actions/runs/50277143558) cible v2026.12.18-2 (6bce7d4).

La livraison 120 a réussi. Le transfert a duré 17 min 14 s et le travail de déploiement 18 min 03 s au total. Après bascule, https://semelsavunma.com.tr/api/health a confirmé v2026.12.18-2, commit 6bce7d4, base disponible et 58 migrations appliquées sur 58. Les vérifications HTTPS et de protection des deux APK sont passées.

Le 18 décembre, 267 tests Vitest et 7 tests Flutter ont réussi en local. Les tests de [l’activité](../../mobile/test/activity_test.dart) couvrent les fuseaux horaires du curseur, la création de compte, les demandes, les devis et le retrait des données après erreur de lecture. La vérification des alertes Android sur appareil reste à faire.

### Recette Stock et Client sur un seul téléphone Android

Le 18 décembre, les deux liens du VDS pointaient vers les fichiers du commit 6bce7d4 (v2026.12.18-2). Contrôles réussis sur chaque archive APK, présence de ActivityJob dans le manifeste et de activityWorker dans le binaire ARM64. Les 9 tests Flutter sont passés, dont deux scénarios avec un fil simulé pour vérifier le rafraîchissement, le défilement et la disparition de l’indicateur après consultation. Ces contrôles ne prouvent pas la livraison sur un appareil.

1. Dans Chrome sur Android, se connecter au site avec le compte administrateur. Télécharger [Semel Stock](https://semelsavunma.com.tr/api/admin/mobile/latest.apk) et [Semel Client](https://semelsavunma.com.tr/api/admin/mobile/client/latest.apk) dans cette même session. Un code 401 indique une session absente et 403 un rôle insuffisant. Les variantes ont des identifiants distincts. Elles utilisent actuellement une signature de test. Si Android refuse une mise à jour, vérifier la synchronisation des opérations Stock avant toute désinstallation.
2. Dans Stock, utiliser le compte administrateur ayant accès au magasin. Dans Client, utiliser un compte client de test non administrateur. Le serveur choisit le fil selon le rôle du compte. Le seul accès au magasin ne donne pas accès aux alertes globales.
3. Dans chaque application, ouvrir Activité (horloge ou cloche active). La cloche de préférences de Client est distincte. Activer les alertes et lancer le test local ci-dessous. Refaire cette activation après déconnexion.
4. Pour le test réseau, laisser les applications connectées en arrière-plan. Depuis le site, créer une demande de devis avec une référence produit réservée aux essais et l’adresse exacte du compte client de test. Attendre Demande reçue dans Stock. Depuis le site administrateur, envoyer le devis de test uniquement à cette adresse contrôlée. Attendre Devis envoyé dans Client. Cette action envoie un vrai courriel. Utiliser exclusivement des données de test.
5. Le fil est rechargé à chaque ouverture et le bouton est actualisé chaque minute au premier plan. Le contrôle Android en arrière-plan est périodique (15 minutes au minimum, délai variable). Vérifier les autorisations Android, le canal, la session, le réseau et les restrictions de batterie si seul le test local fonctionne. Noter le modèle, la version Android, l’application et les heures du test sans données personnelles.

### Vérification sur chaque téléphone après mise à jour

1. Ouvrir Activité, activer les alertes en arrière-plan puis autoriser Android. Choisir « Tester une notification sur ce téléphone ». Une notification locale générique doit apparaître. Elle a son propre identifiant et ne modifie pas la date du dernier événement.
2. Bloquer le canal dans les réglages Android et rouvrir Activité. Vérifier l’avertissement et la possibilité de désactiver la tâche. Une notification bloquée ne doit pas avancer le suivi. Rétablir les autorisations et répéter sur Stock et Client.
3. Ce contrôle local ne vérifie ni le réseau ni le réveil périodique. Pour ces points, suivre la recette de bout en bout ci-dessous. La déconnexion doit retirer également la notification de test.

## Point de production du 18 décembre 2026

- [Livraison 111](https://github.com/kitokoh/semel-savunma-website/actions/runs/50071853582) réussie. Le site public, latest.apk et latest-client.apk correspondent à v2026.12.17-9, commit 53a5c92. Le contrôle HTTPS /api/health indique 58 migrations appliquées sur 58. Les commits suivants jusqu’à e4f34ae concernent la documentation, la configuration d’exemple et le contrôle manuel.
- Le processus applicatif est membre du groupe 986. VDS_MAIL_ENABLED reste à false. Dans l’administration, info reçoit les alertes internes par défaut. Resend et WhatsApp restent à configurer.
- À 08 h 33, heure de Turquie, les connexions IPv4 du VDS aux MX Gmail et Outlook sur TCP 25 ont toutes deux négocié STARTTLS en TLS 1.3 avec vérification réussie. Aucun courriel remis à ces fournisseurs. Ces tests remplacent le constat de blocage sortant du 17 décembre.
- Un seul message technique de no-reply vers contact a été soumis depuis l’hôte par le socket Unix. Présence vérifiée dans le Maildir de contact avec un en-tête DKIM-Signature. File Postfix vide. La livraison hors domaine et la validation DKIM par un destinataire tiers restent à vérifier.
- Le [contrôle externe nº 2](https://github.com/kitokoh/semel-savunma-website/actions/runs/50233006464) a réussi IMAPS NOOP et expiré avant EHLO sur TCP 25. La cause reste indéterminée. Vérification du 220 et de STARTTLS demandée à Verinox à 08 h 35 sur le ticket 175865. Aucune bascule MX. Les accès IMAP temporaires ont été retirés.
- Accès IMAP activés le 18 décembre sur le VDS. Deux secrets aléatoires distincts ont été générés localement. Les connexions TLS sur le port 993 ont réussi avec les deux adresses complètes. Seul info voit le dossier Rejets. Le message de vérification est présent dans contact. Le fichier provisoire de remise appartient à root en mode 0600. Après transfert privé dans un gestionnaire de mots de passe, supprimer cette copie provisoire. Les empreintes Dovecot restent en place. Aucun secret dans Git.
- Pour passer en production, vérifier la réception depuis un réseau autorisant le SMTP sortant et les règles de destinataires, puis publier le MX. Avant l’activation client, vérifier une remise externe contrôlée avec autorisation distincte. L’essai unique précédent est consommé. Tester les alertes Android sur les deux appareils.

## Inventaire daté du 17 décembre 2026

Les états ci-dessous distinguent les contrôles sur le serveur, la version Git et les composants préparés. Le SHA de production se vérifie sur /api/health et dans /opt/semel/current. Une branche publiée ne prouve pas le déploiement.

| Couche | Implantation et état observé |
|---|---|
| Hébergement | VDS Verinox à Istanbul, Ubuntu 24.04, 2 vCPU, 4 Go de RAM, disque de 40 Go. Contrôler l’espace avant chaque compilation et sauvegarde. |
| Domaine | semelsavunma.com.tr, DNS chez Verinox. A du site, de www et de mail vers 193.111.76.178. SPF autorisant cette IPv4, DMARC en observation et DKIM vds2026 lus depuis le VDS. |
| Web | Caddy, conteneur semel-caddy-1, vers semel-app-1 sur le réseau Compose. Node 22, Hono, tRPC et ressources React. Port applicatif publié uniquement sur la boucle locale. |
| Données | semel-db-1, PostgreSQL 17 prévu dans Compose, volume semel_postgres_data. Voir [sauvegardes](../production-backups.md) et [schéma](data-model.md). |
| Publication | GitHub Actions, sources par SHA sous /opt/semel/releases, lien /opt/semel/current. Deux variantes Flutter Android stock et client, APK sous /opt/semel/downloads/mobile. |
| SMTP sortant | Postfix via la boucle locale sur le port 25, aucun relais externe, IPv4, TLS obligatoire. OpenDKIM sur 127.0.0.1:8891. Liaison par semel-mail.socket et semel-mail.service. |
| Réception | Postfix sur TCP 25 avec STARTTLS et Rspamd, Dovecot sur TCP 993 avec TLS. UFW et Verinox autorisent ces deux ports en IPv4. MX non publié. |

## Flux et limites

```mermaid
flowchart TD
  W[Web] --> C[Caddy HTTPS]
  A[APK stock et client] --> C
  C --> S[Hono et tRPC]
  S --> DB[(PostgreSQL)]
  S -->|Envoi individuel| U[Socket Unix local]
  U --> P[Postfix]
  P --> K[OpenDKIM]
  P -->|TLS sur TCP 25| M[MX destinataire]
  S -->|Brouillon public seulement| R[Resend]
  DB -->|Activité selon le compte| S
```

Les envois transactionnels restent désactivés par défaut. Le groupe hôte semel-mail a le GID 986 sur ce VDS. SEMEL_APP_GID=986 est enregistré dans /opt/semel/.env. Vérifier le groupe avec docker exec semel-app-1 id après recréation du conteneur. Le processus Node conserve son utilisateur habituel. Le montage /run/semel-mail est en lecture seule. Aucun compte SMTP ni clé privée DKIM dans l’application.

Les événements automatiques utilisent no-reply. Les demandes et alertes internes vont à info par défaut ou à contact, sur le .com.tr uniquement. Les réponses individuelles partent de contact et acceptent un PDF de 2 Mo maximum. Les campagnes restent des brouillons Resend destinés à un segment déjà constitué. Aucun export automatique de comptes, commandes, documents ou listes. Vérifier les autres intégrations externes séparément.

Le fil authentifié montre au plus vingt événements. Les administrateurs voient notamment les créations de compte et les demandes. Les autres comptes voient leur propre suivi. Les deux APK proposent une option de notification Android. JobScheduler réutilise la session de l’application via Flutter et interroge le VDS à intervalles d’au moins quinze minutes, sous réserve des contraintes Android. Le téléphone compare la date la plus récente à celle enregistrée à l’activation. L’alerte est générique, sans identité, montant ni référence. La désactivation et la déconnexion annulent la tâche. Deux événements à la même milliseconde peuvent être regroupés. Il ne s’agit pas d’une garantie de livraison immédiate.

### Couverture du fil d’activité

Le [service](../../server/services/activity.ts) assemble les vingt événements les plus récents à chaque consultation. Le [web](../../client/src/components/Activity.tsx) et les [deux applications ouvertes](../../mobile/lib/activity.dart) demandent une actualisation chaque minute.

| Destinataire | Événements visibles | Limites |
|---|---|---|
| Administrateur | Créations de compte, demandes de devis, retours, commandes et documents de commande | Les changements de statut ne constituent pas une alerte administrateur distincte |
| Compte hors administration | Offres envoyées à son adresse, statuts et documents de ses commandes | La création d’un autre compte et les demandes des autres clients restent invisibles |

Le fil ne fournit ni accusé de lecture partagé ni historique exhaustif. Une pointe de plus de vingt événements entre deux consultations peut masquer les plus anciens. Pour contrôler les alertes, utiliser deux comptes de test, relever les heures sur le web et les deux APK, puis vérifier que le changement de compte ne conserve aucune référence du compte précédent.

## Exploitation

1. Contrôler les différences avec origin/main et les migrations. Ne pas écraser les modifications concurrentes du poste d’origine. La branche communication-integration intègre les corrections de déploiement jusqu’à f6bb9a0.
2. Déclencher la CI depuis une version étiquetée avec le déploiement explicitement activé. Vérifier les deux APK, le contrôle SHA-256 du transfert, la sauvegarde pg_dump, les migrations et la bascule Caddy. Voir [déploiement](deployment.md).
3. Comparer le SHA du tag, la version de /api/health, le lien current et les deux liens APK. Vérifier la réponse 401 des téléchargements sans session. En cas d’écart, suspendre la bascule et vérifier le candidat actif avant de restaurer la version précédente compatible avec le schéma.
4. Valider la réception locale, le certificat de mail, le refus du relais non autorisé, les deux comptes et les rejets. Publier le MX après ces contrôles. Ne jamais versionner les mots de passe, les clés ou /opt/semel/.env.
5. Vérifier le ticket Verinox 175865 pour le PTR et TCP 25 sortant. Le dernier test SMTP externe a expiré. Le test local NOOP a retourné 250 et le test hors ligne a produit une signature DKIM. Vérifier une remise réelle autorisée, les en-têtes et la réception de la réponse avant de permettre les envois clients. [Procédure détaillée](../communication-vds.md).
6. Sur chaque APK, vérifier refus puis octroi de l’autorisation, création d’une activité par un second compte, reprise après perte de réseau, absence de doublon, déconnexion et changement d’utilisateur. Contrôler séparément les rôles et le cloisonnement des données.

## Historique opérationnel

- Première inspection de la version 23c450b et réalignement du lien current sur la version alors active. La branche GitHub a ensuite avancé indépendamment.
- Sauvegarde de Postfix, installation d’OpenDKIM et génération de la clé RSA 2048 bits sur le VDS. Publication A, SPF, DMARC et DKIM. Test de correspondance positif, sans validation DNSSEC confirmée.
- Conservation du PID attendu par systemd et séparation du compte dynamique semel-proxy du groupe semel-mail. File Postfix vide après les tests.
- Première publication du correctif sortant sur communication-integration à 08b89d0. La suite ajoute les alertes Android, les destinations internes et la présente documentation.
- [Demande de fusion nº 30](https://github.com/kitokoh/semel-savunma-website/pull/30) ouverte pour la branche. Le commit d7ddfff a passé 267 tests locaux, TypeScript, le contrôle des six langues et celui des 58 migrations.

## Contrôles du 17 décembre 2026 après la fusion de la PR 30

- La publication v2026.12.17-8 correspond à bb0c86e85ed1 sur GitHub, dans /opt/semel/current, sur /api/health et sur les deux liens de téléchargement Android. La base indique 58 migrations sur 58. La copie isolée semel a rejoint ce commit. La copie de travail initiale a des modifications indépendantes.
- Le PTR de 193.111.76.178 renvoie mail.semelsavunma.com.tr. Après la réponse du support, les connexions IPv4 vers les MX Gmail et Outlook ont chacune expiré après 8 secondes. Résultats transmis dans le ticket 175865 à 17 h 01, heure de Turquie. Aucun courriel client envoyé. VDS_MAIL_ENABLED reste à false.
- L’installation des paquets a signalé une erreur de configuration CloudPanel. Dovecot et Rspamd étaient installés. Reprise après contrôle des sauvegardes et des paquets, sans réinstaller ni reconfigurer CloudPanel. Le script complet a été remis en place sous /usr/local/sbin/semel-inbound. Vérifier l’état de dpkg avant toute mise à jour.
- Postfix, Dovecot, Rspamd et OpenDKIM actifs. Contrôles postfix check et rspamadm configtest réussis. Certificat Let's Encrypt de Caddy vérifié sur les deux services en TLS 1.3. Contrôle de synchronisation réussi et tâche cron toutes les huit heures.
- Depuis le VDS, connexion SMTP sur son IPv4 hors du réseau de confiance. Postfix refuse un relais tiers (554) et une boîte inconnue (550), puis accepte info (250). Aucun contenu transmis. Les tables associent contact à contact/, info à info/ et no-reply à info/.Rejets/.
- Les deux authentifications IMAPS ont réussi depuis le VDS avec deux secrets éphémères distincts. Seul info voit Rejets. Le fichier des empreintes est redevenu vide. Le propriétaire doit définir les deux accès définitifs en console privée.
- Les tests depuis le poste isolé échouent aussi sur le témoin HTTPS. Ils ne permettent pas de conclure sur l’accessibilité publique. Avant le MX, vérifier depuis un réseau indépendant les deux services et finaliser les contrôles de remise. Réserver le message autorisé à une adresse contrôlée après rétablissement de la sortie SMTP.
- La PR 35 utilise adm.emailConfigVdsOff dans le tableau de bord pour éviter le texte historique adm.emailConfigOff du CMS qui demandait une clé Resend. Les valeurs historiques restent en base. Vérifier le nouveau texte après déploiement de v2026.12.17-9 et tester les deux applications sur appareils réels.

## Vérification externe avant publication du MX

Lancer manuellement [Mail TLS](../../.github/workflows/mail-tls.yml) depuis Actions. Le contrôle utilise un exécuteur GitHub sans secret et valide le nom et la chaîne TLS du serveur, IMAPS NOOP et les réponses SMTP jusqu’à RCPT puis RSET. Aucun mot de passe, aucune donnée client, aucune commande DATA. Une expiration sur TCP 25 peut aussi venir du réseau de l’exécuteur. Ce test ne valide ni une remise réelle ni la sortie du VDS.

## Procédure de première installation et de mise en service

Le script [semel-inbound.sh](../../scripts/semel-inbound.sh) est une procédure de première installation à déclencher manuellement. La publication de la version web ne lance pas ce script. La réception n’est confirmée qu’après les essais ci-dessous.

1. Vérifier l’espace disque et les sauvegardes. Vérifier que Caddy a obtenu un certificat public pour mail.semelsavunma.com.tr dans le volume semel_caddy_data. Le chemin web de mail renvoie 404 volontairement. Le site principal conserve ses routes.
2. Sur Ubuntu 24.04, après contrôle des services existants et de la file vide, lancer `sudo bash /opt/semel/current/scripts/semel-inbound.sh install`. Le script cible uniquement un serveur dédié sans Dovecot existant. Il installe Dovecot 2.3 et Rspamd, prépare les répertoires Maildir et active SMTP et IMAPS. Les configurations initiales sont conservées sous /etc/semel-inbound. Si une étape échoue, examiner les journaux et les fichiers déjà créés avant de reprendre. Ne pas relancer aveuglément.
3. Le propriétaire définit en console privée deux mots de passe différents via `sudo semel-inbound password contact` et `sudo semel-inbound password info`. Les comptes IMAP utilisent les adresses complètes et le port 993 TLS sur mail.semelsavunma.com.tr. Le fichier users contient uniquement les empreintes. Aucun accès SSH pour les boîtes. Le serveur ne fournit pas de soumission SMTP publique sur 587. Les réponses commerciales sont envoyées depuis la plateforme.
4. Contrôler les règles entrantes du VDS. N’autoriser pour la messagerie que TCP 25 et 993, après tests locaux. Tester le certificat, l’authentification des deux boîtes et l’isolation des dossiers. Vérifier depuis une machine externe le refus des destinataires inconnus et du relais vers un tiers au stade RCPT sans envoyer de courriel. Vérifier le filtrage Rspamd, la livraison locale et la rotation du certificat par /etc/cron.d/semel-inbound toutes les huit heures.
5. Le domaine virtuel a deux boîtes, contact et info. Les adresses postmaster et abuse aboutissent à info. Les retours vers no-reply sont classés dans info/.Rejets sans réponse automatique. Contrôler les volumes et prévoir une sauvegarde chiffrée de /var/vmail/semel et des configurations, indépendante de PostgreSQL.
6. Une fois les tests réussis, publier un MX de priorité 10 vers mail.semelsavunma.com.tr et vérifier sa résolution. Surveiller les journaux, la file et le stockage. En cas de retrait après publication, maintenir la réception pendant la durée du cache DNS et préserver les messages avant restauration. La mise hors service de Dovecot n’efface pas les boîtes.
