# Architecture — Semel Savunma

Documentation de référence pour l’architecture logicielle, le modèle de
données, les contrôles d’accès et les modes de déploiement.

## Documents

- [Production Verinox, messagerie et notifications](./communications-production.md)
- [Recette opérateur : Mailbox et Supervision](./communications-production.md#recette-opérateur--mailbox-et-supervision)

- [Vue système et flux applicatifs](./system.md)
- [Déploiement local, réseau local et production](./deployment.md)
- [Reprise du VDS et de la veille TED](./reprise-vds-ted.md)
- [Modèle de données PostgreSQL](./data-model.md)
- [Authentification, rôles et secrets](./security.md)
- [Décision CMS en base](../adr/0001-cms-contenu-en-base.md)

## Sources de vérité dans le dépôt

| Sujet | Source |
|---|---|
| Dépendances et scripts | [`package.json`](../../package.json) |
| Schéma SQL typé | [`drizzle/schema.ts`](../../drizzle/schema.ts) |
| Migrations ordonnées | [`drizzle/migrations/`](../../drizzle/migrations/) |
| Routes API | [`server/routers.ts`](../../server/routers.ts), [`server/cms-router.ts`](../../server/cms-router.ts) |
| Processus serveur | [`server/_core/index.ts`](../../server/_core/index.ts) |
| Configuration Vite | [`vite.config.ts`](../../vite.config.ts) |
| Image de production | [`Dockerfile`](../../Dockerfile) |
| Exemples de variables | [`.env.example`](../../.env.example) |

Les diagrammes sont des vues de documentation, pas des fichiers générés. En cas
de divergence, le code, le schéma et les migrations versionnées font foi.
