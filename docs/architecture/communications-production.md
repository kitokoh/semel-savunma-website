# SEMEL — communications et production Verinox

## Inventaire daté du 17 décembre 2026

Les états ci-dessous distinguent les contrôles sur le serveur, la version Git et les composants préparés. Le SHA de production se vérifie sur /api/health et dans /opt/semel/current. Une branche publiée ne prouve pas le déploiement.

| Couche | Implantation et état observé |
|---|---|
| Hébergement | VDS Verinox à Istanbul, Ubuntu 24.04, 2 vCPU, 4 Go de RAM, disque de 40 Go. Contrôler l’espace avant chaque compilation et sauvegarde. |
| Domaine | semelsavunma.com.tr, DNS chez Verinox. A du site, de www et de mail vers 193.111.76.178. SPF autorisant cette IPv4, DMARC en observation et DKIM vds2026 lus depuis le VDS. |
| Web | Caddy, conteneur semel-caddy-1, vers semel-app-1 sur le réseau Compose. Node 22, Hono, tRPC et ressources React. Port applicatif publié uniquement sur la boucle locale. |
| Données | semel-db-1, PostgreSQL 17 prévu dans Compose, volume semel_postgres_data. Voir [sauvegardes](../production-backups.md) et [schéma](data-model.md). |
| Publication | GitHub Actions, sources par SHA sous /opt/semel/releases, lien /opt/semel/current. Deux variantes Flutter Android stock et client, APK sous /opt/semel/downloads/mobile. |
| SMTP sortant | Postfix sur 127.0.0.1:25, aucun relais externe, IPv4, TLS obligatoire. OpenDKIM sur 127.0.0.1:8891. Liaison par semel-mail.socket et semel-mail.service. |
| Réception demandée | Deux boîtes distinctes contact et info, rejets séparés. SMTP entrant et IMAP chiffré à valider avant publication MX. |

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

Les envois transactionnels restent désactivés par défaut. Le groupe hôte semel-mail a le GID 986 sur ce VDS. Régler SEMEL_APP_GID dans /opt/semel/.env avant la recréation du conteneur. Le processus Node conserve son utilisateur habituel. Le montage /run/semel-mail est en lecture seule. Aucun compte SMTP ni clé privée DKIM dans l’application.

Les événements automatiques utilisent no-reply. Les demandes et alertes internes vont à info par défaut ou à contact, sur le .com.tr uniquement. Les réponses individuelles partent de contact et acceptent un PDF de 2 Mo maximum. Les campagnes restent des brouillons Resend destinés à un segment déjà constitué. Aucun export automatique de comptes, commandes, documents ou listes. Vérifier les autres intégrations externes séparément.

Le fil authentifié montre au plus vingt événements. Les administrateurs voient notamment les créations de compte et les demandes. Les autres comptes voient leur propre suivi. Les deux APK proposent une option de notification Android. JobScheduler réutilise la session de l’application via Flutter et interroge le VDS à intervalles d’au moins quinze minutes, sous réserve des contraintes Android. Le téléphone compare la date la plus récente à celle enregistrée à l’activation. L’alerte est générique, sans identité, montant ni référence. La désactivation et la déconnexion annulent la tâche. Deux événements à la même milliseconde peuvent être regroupés. Il ne s’agit pas d’une garantie de livraison immédiate.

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

## Réception prévue et procédure de mise en service

Le script [semel-inbound.sh](../../scripts/semel-inbound.sh) est une procédure de première installation à déclencher manuellement. La publication de la version web ne lance pas ce script. La réception n’est confirmée qu’après les essais ci-dessous.

1. Vérifier l’espace disque et les sauvegardes. Vérifier que Caddy a obtenu un certificat public pour mail.semelsavunma.com.tr dans le volume semel_caddy_data. Le chemin web de mail renvoie 404 volontairement. Le site principal conserve ses routes.
2. Sur Ubuntu 24.04, après contrôle des services existants et de la file vide, lancer `sudo bash /opt/semel/current/scripts/semel-inbound.sh install`. Le script cible uniquement un serveur dédié sans Dovecot existant. Il installe Dovecot 2.3 et Rspamd, prépare les répertoires Maildir et active SMTP et IMAPS. Les configurations initiales sont conservées sous /etc/semel-inbound. Si une étape échoue, examiner les journaux et les fichiers déjà créés avant de reprendre. Ne pas relancer aveuglément.
3. Le propriétaire définit en console privée deux mots de passe différents via `sudo semel-inbound password contact` et `sudo semel-inbound password info`. Les comptes IMAP utilisent les adresses complètes et le port 993 TLS sur mail.semelsavunma.com.tr. Le fichier users contient uniquement les empreintes. Aucun accès SSH pour les boîtes. Le serveur ne fournit pas de soumission SMTP publique sur 587. Les réponses commerciales sont envoyées depuis la plateforme.
4. Contrôler les règles entrantes du VDS. N’autoriser pour la messagerie que TCP 25 et 993, après tests locaux. Tester le certificat, l’authentification des deux boîtes et l’isolation des dossiers. Vérifier depuis une machine externe le refus des destinataires inconnus et du relais vers un tiers au stade RCPT sans envoyer de courriel. Vérifier le filtrage Rspamd, la livraison locale et la rotation du certificat par /etc/cron.d/semel-inbound toutes les huit heures.
5. Le domaine virtuel a deux boîtes, contact et info. Les adresses postmaster et abuse aboutissent à info. Les retours vers no-reply sont classés dans info/.Rejets sans réponse automatique. Contrôler les volumes et prévoir une sauvegarde chiffrée de /var/vmail/semel et des configurations, indépendante de PostgreSQL.
6. Une fois les tests réussis, publier un MX de priorité 10 vers mail.semelsavunma.com.tr et vérifier sa résolution. Surveiller les journaux, la file et le stockage. En cas de retrait après publication, maintenir la réception pendant la durée du cache DNS et préserver les messages avant restauration. La mise hors service de Dovecot n’efface pas les boîtes.
