# Architecture de déploiement

## Topologies prises en charge

```mermaid
flowchart TB
  subgraph Dev["Développement sur un poste"]
    DevBrowser["Navigateur"]
    Vite["Vite<br/>PORT"]
    HonoDev["Hono API<br/>API_PORT"]
    DevDB[("PostgreSQL Docker<br/>localhost:5433 — facultatif")]
    DevBrowser --> Vite
    Vite -->|proxy /trpc, /api| HonoDev
    HonoDev --> DevDB
  end

  subgraph LAN["Réseau privé (facultatif)"]
    OtherDevice["Autre appareil du même réseau"]
    LANVite["Vite écoute sur les interfaces réseau"]
    OtherDevice -->|HTTP · port du site seulement| LANVite
    LANVite -->|proxy local| HonoDev
  end

  subgraph Prod["Production — VDS Verinox"]
    Public["Navigateur Internet"]
    Caddy["Caddy<br/>HTTPS · reverse proxy"]
    Run["Docker Compose<br/>Node · Hono + SPA"]
    ProdDB[("PostgreSQL 17<br/>volume persistant")]
    Public -->|HTTPS| Caddy
    Caddy -->|réseau Docker| Run
    Run --> ProdDB
  end
```

## Démarrage local

Le fichier `.env.example` décrit les variables et ports par défaut. Les ports
peuvent être remplacés par `.env` :

- `PORT` : interface Vite en développement, serveur Hono en production ;
- `API_PORT` : API Hono en développement ;
- `DATABASE_URL` : PostgreSQL ; facultatif pour afficher le site public en
  développement ;
- `JWT_SECRET` : clé de session ; valeur locale de développement uniquement
  si elle n’est pas configurée.

```powershell
npm.cmd install --global pnpm@11.15.1
pnpm.cmd install
pnpm.cmd run dev
```

Pour les fonctionnalités qui nécessitent les données, Docker Compose démarre
PostgreSQL sur `127.0.0.1:5433`. Le volume `messavunma-db-data` persiste après
l’arrêt des conteneurs.

```powershell
docker compose up -d
pnpm.cmd run db:migrate
pnpm.cmd run dev
```

`docker compose down -v` supprime le volume et les données de développement :
ne l’utilisez pas si ces données doivent être conservées.

## Partage sur le réseau local

Vite est configuré pour écouter sur les interfaces réseau (`host: true`). Les
autres appareils utilisent `http://<IPv4-du-PC>:<PORT>/tr`, avec le même réseau
privé. Le proxy Vite relaie les appels API vers Hono ; ne publiez pas
volontairement `API_PORT`. Si le pare-feu Windows bloque l’accès, autorisez le
seul port Vite sur le profil **Privé** et seulement pour la durée nécessaire.

Ce mode est destiné à un réseau de confiance et n’équivaut pas à un déploiement
Internet : pas de domaine public, de terminaison TLS ou de disponibilité
garantie.

## Production Docker Compose / VDS Verinox

Le `Dockerfile` multi-étape :

1. construit le client avec Vite ;
2. bundle le serveur TypeScript en ESM ;
3. crée une image d’exécution Node 22 minimale et non-root ;
4. démarre un seul processus Hono, qui sert l’API et `dist/public`.

La production est hébergée sur le VDS Verinox (`193.111.76.178`). Docker Compose
gère l’application, PostgreSQL et Caddy ; Caddy termine HTTPS et transmet les
requêtes à Hono. L’application écoute localement sur `127.0.0.1:3000`. PostgreSQL
utilise le volume Docker persistant `semel_postgres_data` et n’est pas exposé
directement à Internet. Les octets de la médiathèque CMS résident en base.
Le domaine web canonique est `https://semelsavunma.com`. Le domaine
`semelsavunma.com.tr` reste utilisé pour les adresses de courrier ; ses
enregistrements MX, SPF, DKIM et DMARC ne doivent pas être remplacés par cette
bascule. Caddy redirige les pages publiques du `.com.tr` vers le même chemin
sur `.com`. Les anciennes routes `/api`, `/trpc` et `/app-storage` restent
servies sur `.com.tr` afin de garder les versions mobiles déjà installées.
Les deux hôtes `.com` restent servis pour compatibilité, tandis que les
canoniques, sitemaps, liens de partage et nouvelles APK utilisent `.com`.

Après déploiement, exécuter `node scripts/check-public-domains.mjs <commit>` et
`python3 scripts/verify-informational-alias.py --check-live`. Vérifier que les
pages publiques du `.com.tr` redirigent en 301 vers `.com`, que l’API de
compatibilité reste joignable sur `.com.tr`, et que les URL du sitemap,
canoniques et alternates `hreflang` utilisent toutes `.com`.

Lors d’une connexion administrative le 16 décembre 2026, la console a affiché
`psql (17.12)`. Cela établit la version du client `psql` utilisé pour cette
session, pas à lui seul la version exacte du serveur. Pour confirmer celle-ci,
exécuter `SELECT version();` dans PostgreSQL. L’image de production est définie
dans `docker-compose.production.yml` comme `postgres:17-alpine`.

### Répétition de mise à niveau sur PostgreSQL 17

La CI exécute ces contrôles avant toute livraison. Pour les reproduire depuis
la racine du dépôt, utiliser les dépendances du projet et Docker avec un
moteur Linux local.

```sh
node scripts/check-migrations.mjs
node --test scripts/migration-order.test.mjs
node scripts/test-migration-upgrade.mjs
```

Le journal historique compte 62 entrées jusqu’à `0060_push_notifications`.
Il contient un saut d’index et trois dates non croissantes. Le garder intact.
Chaque ajout doit avoir l’index suivant et une date strictement supérieure
au maximum de toutes les entrées précédentes.

Le dernier test crée un conteneur temporaire PostgreSQL 17 sans volume de
production et utilise un port local attribué par Docker. Il ne lit aucune URL
de base de l’application. Après les 58 premières migrations, il modifie un
libellé de produit et deux traductions de catégorie, ajoute une référence avec
code-barres et un réglage, puis applique les migrations restantes. Il vérifie
les données après le passage à 62, à la dernière version et après une relance.
Il compare également les empreintes SQL et les dates à celles du journal.

Ces exemples couvrent des régressions précises. Pour toute transformation de
données, ajouter les cas métier concernés, examiner la sauvegarde et préparer
la restauration avant la livraison. Un test isolé réussi ne vérifie pas le
contenu de la base distante.

### Ordre de déploiement

1. Fusionner dans `main` après les tests. Le résumé de la CI affiche les changements
   par rapport au commit en production et les parcours à tester. Le reproduire depuis
   un clone complet avec `node scripts/preview-main.mjs`. Si le site est injoignable,
   rétablir la comparaison avant de préparer une version.
2. Présenter cet aperçu au propriétaire. Attendre son ordre explicite avant de créer
   le tag et la version GitHub sur le commit examiné. La publier seule ne change rien sur le VDS.
   Sur ordre explicite de déployer cette version, ouvrir Actions → CI → Run workflow,
   sélectionner ce tag, cocher `deploy_production` et recopier le tag dans `confirm_tag`.
   Il doit s’agir d’une version publiée, stable, issue de main. Un nouvel essai exige
   un nouveau lancement manuel. Les anciens marqueurs dans les notes sont ignorés.
3. Le workflow construit l’application, sauvegarde PostgreSQL puis lance les
   migrations versionnées avant la bascule. Les migrations doivent être
   ajoutées sans réécrire l’historique ; les données et les contenus modifiés
   depuis l’administration doivent rester préservés.
4. Le rollout démarre et contrôle la nouvelle version avant de la laisser
   servir le trafic. Les APK ne sont recompilés et remplacés que si les fichiers
   mobile, l’API, la base ou le front concernés ont changé.
5. Vérifier `/api/health` (`db.status: ok`), les pages publiques, la connexion
   admin et client, les opérations métier et les deux routes APK protégées.
   Un workflow vert n’est pas une preuve de déploiement si le job de déploiement
   est indiqué comme ignoré.

Le transport des images est séparé de l’activation. Le runner crée une archive
gzip avec les deux images déjà construites, puis l’envoie par SFTP avec reprise.
Avant de continuer un fichier partiel, le script compare ses octets de préfixe
au nouvel artefact ; une différence supprime uniquement ce fragment d’import.
La VDS doit conserver l’archive et une marge libre de 3 Gio. Avant `docker load`,
la taille et le SHA-256 de l’archive distante doivent correspondre à la copie du
runner. Après chargement, le workflow compare les identifiants des deux images.
Ni le transfert ni son échec ne lancent sauvegarde PostgreSQL, migration ou
activation. Une validation de bout en bout sur le VDS reste nécessaire après
intégration de cette modification à `main`.

Avant le rechargement de Caddy, `scripts/rollout.sh` conserve aussi la route
`api.semelsavunma.com.tr` si le service API Leopardo et le réseau Docker
`leopardo_internal` existent. Après une recréation de Caddy, il le reconnecte à
ce réseau. Le déploiement Semel garde ainsi la route de l’API sur les releases
suivantes, sans modifier les routes des sites Semel.

La VDS utilise `DB_DRIVER=tcp`. `pnpm run db:migrate` se connecte en TCP. Le
service de migration du fichier `docker-compose.production.yml` partage le
réseau Docker de PostgreSQL. Ne remplacez jamais l’URL de production par celle
de la base locale.

Le service exécute `scripts/migrate-catalogue-safely.mjs`. Avant l’import
`0061_catalogue_kkairis`, il mémorise temporairement les identifiants présents.
Pendant `0062_virgule_libelles`, les lignes existantes sont protégées.
Si le premier import a eu lieu lors d’une livraison antérieure, toutes les
fiches présentes restent inchangées. Les protections et le journal font partie
de la même transaction. Le journal et les empreintes des fichiers historiques
restent inchangés. Éviter toute exécution directe des fichiers SQL.

Exécuter `node scripts/check-migrations.mjs` puis, avec Docker disponible,
`node scripts/test-migration-upgrade.mjs` dans la copie de test. Le scénario
reproduit les deux historiques sur PostgreSQL 17, force une erreur de mise en
forme puis vérifie l’annulation et la reprise. Avant la mise en service,
contrôler la sauvegarde et comparer le journal réel à celui de la version cible.

Les e-mails de commande passent par la passerelle locale du VDS. Contrôler
`VDS_MAIL_ENABLED`, le montage du socket et la réception sur une boîte de test.
Ne copiez jamais les secrets dans Git ou dans ce document.

### Variables par environnement

| Variable | Local | Production |
|---|---|---|
| `DATABASE_URL` | Facultative pour la page publique ; locale sur `5433` pour les fonctions DB | Obligatoire, secret |
| `JWT_SECRET` | Repli non sûr réservé au développement si absent | Obligatoire, secret fort et stable |
| `DB_DRIVER` | `tcp` pour PostgreSQL local | `tcp` sur la VDS |
| `PORT` / `API_PORT` | Ports de Vite / Hono lus depuis `.env` | `3000` dans le conteneur, lié à `127.0.0.1` sur l’hôte |
| `SITE_URL` | Facultative pour les essais locaux | URL HTTPS canonique |
| `RESEND_API_KEY` | Facultative | Facultative, secret si l’e-mail est activé |
| `QUOTE_NOTIFY_EMAIL` | Facultative | Destinataire des demandes de devis |

Ne copiez jamais `.env` dans Git, une image Docker, une page HTML ou un journal
de CI. Configurez les valeurs de production dans un gestionnaire de secrets.

## Guide opératoire

Pour remplacer l’hôte, restaurer les données et éviter deux veilles actives,
voir [Reprise du VDS et de la veille TED](./reprise-vds-ted.md).

La page [`deployer.html`](../../deployer.html) prépare des commandes de
démarrage local et réseau local. Le déploiement de production suit le workflow
GitHub Actions et les contrôles décrits ci-dessus ; la page ne modifie aucun
pare-feu et ne lance aucune commande distante.

### Mise en ligne des contrôles de supervision

L’onglet **Intégrations → Supervision** peut être publié sans trafic
externe. Les deux verrous serveur sont indépendants : **SENTRY_MONITORING_EGRESS**
est à **off** et **SEMEL_POSTHOG_HEALTH_ALLOWED** à **false** par défaut.
Avant toute activation, vérifier l’autorisation, le projet privé, ses
paramètres de confidentialité et les limites du compte. L’activation
dans l’administration reste distincte de la mise en ligne.

Les exceptions APK de ce lot comparent uniquement les contenus exacts
revus de Caddy, du démarrage serveur, des routeurs et des réglages. Toute
modification ultérieure différente de ces blobs retrouve les contrôles de
compatibilité ordinaires. L’absence d’une paire d’APK vérifiée ne doit
pas entraîner une reconstruction implicite pour ce lot web.

### Lot d’administration après #55

Terminologie, signatures Mailbox et demandes entrantes sont internes :
ils ne changent aucun protocole mobile. Les transitions de routeur,
du registre d’intégrations et des nouveaux fichiers internes sont
revues par leurs empreintes exactes, sans exclusion générale. Le
contrôle conserve la paire d’APK antérieure vérifiée ; une absence de
paire ou une version imprévue doit bloquer un lot web. Caddy, la
configuration d’exécution et les verrous de supervision du lot #55
restent inchangés.
