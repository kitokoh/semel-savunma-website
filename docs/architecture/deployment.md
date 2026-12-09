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

  subgraph Prod["Production — cible Docker / Cloud Run"]
    Public["Navigateur Internet"]
    Run["Cloud Run<br/>un conteneur Node · Hono + SPA"]
    ProdDB[("PostgreSQL managé")]
    Secrets["Secrets de la plateforme<br/>DATABASE_URL · JWT_SECRET"]
    Mail["Resend (facultatif)"]
    Public -->|HTTPS| Run
    Run --> ProdDB
    Run -.-> Secrets
    Run -.-> Mail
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

## Production Docker / Cloud Run

Le `Dockerfile` multi-étape :

1. construit le client avec Vite ;
2. bundle le serveur TypeScript en ESM ;
3. crée une image d’exécution Node 22 minimale et non-root ;
4. démarre un seul processus Hono, qui sert l’API et `dist/public`.

Le conteneur ne conserve pas ses fichiers modifiés entre deux déploiements.
PostgreSQL doit être un service distinct et persistant. Les octets de la
médiathèque CMS résident en base.

### Ordre de déploiement

1. Provisionner le projet Cloud, Artifact Registry et une base PostgreSQL
   persistante.
2. Activer les API Cloud Run, Cloud Build, Artifact Registry et Secret Manager.
   Créer les secrets `DATABASE_URL` et `JWT_SECRET` dans le gestionnaire de
   secrets. Accorder l’accès au compte de service Cloud Run. Ajouter
   `RESEND_API_KEY` uniquement si les e-mails sont utilisés.
3. Vérifier la cible de la base et effectuer une sauvegarde.
4. Depuis un runner de déploiement contrôlé qui a les migrations du dépôt,
   appliquer `pnpm run db:migrate` avec l’URL de production. Le runtime Docker
   embarque les fichiers `drizzle/migrations` pour le contrôle de santé, mais
   pas `drizzle-kit` : cette étape doit donc précéder le déploiement, depuis le
   dépôt et hors du conteneur d’exécution.
5. Construire et publier l’image, puis déployer le service Cloud Run avec
   `NODE_ENV=production`, `PORT` fourni par la plateforme, `SITE_URL` et les
   secrets nécessaires.
6. Vérifier `/api/health`, les pages publiques, la session admin et les appels
   métier après le déploiement.

Utiliser `DB_DRIVER=http` uniquement avec une URL PostgreSQL compatible avec le
pilote HTTP Neon. Les autres bases PostgreSQL utilisent le pilote TCP
(`DB_DRIVER=tcp` ou valeur par défaut). `drizzle-kit migrate` se connecte en
TCP : fournir une URL directe adaptée au runner de migration.

Si l’intégration Resend est activée, ajouter aussi
`RESEND_API_KEY=RESEND_API_KEY:latest` aux secrets injectés dans Cloud Run.

### Variables par environnement

| Variable | Local | Production |
|---|---|---|
| `DATABASE_URL` | Facultative pour la page publique ; locale sur `5433` pour les fonctions DB | Obligatoire, secret |
| `JWT_SECRET` | Repli non sûr réservé au développement si absent | Obligatoire, secret fort et stable |
| `DB_DRIVER` | `tcp` pour PostgreSQL local | `http` pour Neon serverless ; sinon `tcp` |
| `PORT` / `API_PORT` | Ports de Vite / Hono lus depuis `.env` | `PORT` fourni par la plateforme |
| `SITE_URL` | Facultative pour les essais locaux | URL HTTPS canonique |
| `RESEND_API_KEY` | Facultative | Facultative, secret si l’e-mail est activé |
| `QUOTE_NOTIFY_EMAIL` | Facultative | Destinataire des demandes de devis |

Ne copiez jamais `.env` dans Git, une image Docker, une page HTML ou un journal
de CI. Configurez les valeurs de production dans un gestionnaire de secrets.

## Guide opératoire

La page [`deployer.html`](../../deployer.html) prépare des commandes de
démarrage local, réseau local et Cloud Run. Elle ne modifie aucun pare-feu, ne
crée aucun service distant et ne lance pas de commande automatiquement.
