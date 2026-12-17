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
