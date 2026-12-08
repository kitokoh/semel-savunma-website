# Architecture du système

## Résumé

Application web multilingue et full-stack composée d’un client React, d’une API
Node.js/Hono et d’une base PostgreSQL. Le client et l’API sont séparés en
développement ; en production, Hono sert aussi le build statique Vite.

Le rendu SEO pré-remplit les métadonnées et un corps éditorial sémantique dans
le HTML. Ce n’est pas un rendu serveur complet des composants React : React
monte ensuite l’interface interactive dans le navigateur.

## Diagramme de composants

```mermaid
flowchart LR
  Visitor["Visiteur"] --> Browser["Navigateur<br/>React 19 · wouter"]
  Browser -->|"tRPC · HTTP"| Hono["Hono sur Node.js"]
  Hono --> Router["Routeurs tRPC<br/>Zod · règles d’accès"]
  Router --> Services["Logique métier<br/>CMS · commandes · devis"]
  Services --> Drizzle["Drizzle ORM"]
  Drizzle --> DB[("PostgreSQL")]
  Hono --> SEO["Rendu SEO<br/>métadonnées · corps pré-rendu"]
  SEO --> Browser
  Services -. "API e-mail, si configurée" .-> Resend["Resend"]
  Browser -. "développement : HMR / assets" .-> Vite["Vite"]
  Vite -. "proxy /trpc et /api" .-> Hono
  Hono --> Static["Production : dist/public"]
```

## Flux d’une requête

```mermaid
sequenceDiagram
  actor U as Utilisateur
  participant B as Navigateur React
  participant H as Hono / tRPC
  participant A as Contrôle d'accès
  participant S as Service métier / Drizzle
  participant P as PostgreSQL
  U->>B: Ouvre une page ou utilise une fonction
  B->>H: HTML public ou requête /trpc
  H->>H: Résout le chemin, la langue et le rendu SEO
  H-->>B: HTML, assets ou réponse JSON
  B->>H: Requête tRPC interactive
  H->>A: Validation d'entrée et session
  A-->>H: Accès public, connecté ou admin
  H->>S: Exécute la logique métier autorisée
  S->>P: Requête typée via Drizzle
  P-->>S: Résultat
  S-->>H: Résultat métier
  H-->>B: Réponse tRPC
```

## Couches et responsabilités

| Couche | Principaux éléments | Responsabilité |
|---|---|---|
| Interface | `client/src/`, React, wouter | Pages publiques, connexion, espace client et administration |
| Client API | tRPC React, TanStack Query, SuperJSON | Appels typés, cache et désérialisation |
| API | `server/routers.ts`, `server/cms-router.ts` | Procédures, validation Zod et autorisations |
| Services | `server/services/`, `server/db.ts`, `server/cms.ts` | Logique métier, accès aux données et intégration e-mail |
| Runtime | `server/_core/index.ts` | Hono, compression, API, médias, stockage et santé |
| SEO | `server/seo.ts`, `server/_core/serve.ts` | Balises par langue, redirections, sitemap et HTML pré-rendu |
| Données | `drizzle/schema.ts`, `drizzle/migrations/` | Schéma PostgreSQL, relations et évolutions ordonnées |

## Données et repli

- PostgreSQL est la source persistante des utilisateurs, commandes, CMS,
  demandes et médias.
- Drizzle porte le schéma TypeScript et les requêtes. Les migrations SQL
  ordonnées sont la procédure de changement du schéma.
- Le CMS privilégie la valeur éditée en base et le dictionnaire compilé est
  utilisé comme repli côté interface.
- Les fichiers médias du CMS résident dans `media_blobs`, pas sur le disque
  éphémère du conteneur.
- `GET /api/health` distingue l’état du processus de celui de la base :
  `ok`, `unconfigured`, `unreachable` ou `migrations_pending`.

## Répertoires utiles

```text
client/src/             interface React, routes et traductions
client/public/          images et ressources statiques du site
server/routers.ts       API tRPC métier
server/cms-router.ts    API tRPC du CMS
server/_core/           runtime Hono, auth, configuration et base
server/services/        intégrations externes
drizzle/schema.ts       modèle PostgreSQL typé
drizzle/migrations/     évolutions de base versionnées
shared/                 types et constantes client/serveur
docs/architecture/      cette documentation et ses diagrammes
```
