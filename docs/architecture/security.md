# Sécurité, rôles et comptes de test

Ce document décrit les mécanismes visibles dans le code ; il ne constitue pas
un audit de sécurité ni une garantie de conformité.

## Rôles d’application

```mermaid
flowchart TD
  Guest["Visiteur non connecté"] --> Public["publicProcedure<br/>pages publiques, catalogue, inscription"]
  Member["Compte connecté · role=user"] --> Protected["protectedProcedure<br/>profil, commandes et favoris propres"]
  Admin["Compte connecté · role=admin"] --> Protected
  Admin --> AdminGate["adminProcedure<br/>gestion et opérations d'administration"]
  Public --> Auth["Connexion locale<br/>e-mail + mot de passe"]
  Auth --> Member
  Auth --> Admin
```

| Rôle | Identifiant | Accès fonctionnel |
|---|---|---|
| Visiteur | Aucun compte | Pages publiques et fonctions explicitement publiques |
| `user` | Adresse e-mail + mot de passe | Profil, espace client et données rattachées à son compte |
| `admin` | Adresse e-mail + mot de passe | Accès client plus routes et mutations réservées à l’administration |

Les contrôles UI des routes admin améliorent la navigation, mais l’autorisation
de référence est côté serveur via `protectedProcedure` et `adminProcedure`.
Changer le rôle d’un compte est une opération administrative sur la base ; ne
donnez pas ce rôle à un compte de test en production.

## Authentification et secrets

- Les mots de passe locaux sont hachés avec bcrypt ; ils ne sont pas conservés
  en clair dans la base.
- Le serveur crée une session JWT signée dans un cookie ; les options du cookie
  dépendent de HTTPS et du mode production.
- `JWT_SECRET` est obligatoire en production. Le repli de développement du
  dépôt ne doit jamais être utilisé comme secret de production.
- Les jetons de réinitialisation stockés en base sont hachés (SHA-256).
- `DATABASE_URL`, `JWT_SECRET` et `RESEND_API_KEY` ne doivent pas apparaître
  dans un fichier versionné, une image, une page HTML ou un rapport de CI.
- Le fournisseur SSO est réservé, mais n’est pas implémenté dans cette
  application ; ne définissez pas `AUTH_PROVIDER=sso` en attendant son
  intégration.

## Comptes de démonstration

Les identifiants de test existent uniquement dans la base ciblée par
`scripts/seed-test-accounts.mjs` :

| Rôle | E-mail par défaut | Données |
|---|---|---|
| `admin` | `admin@semelsavunma.com` | Compte administrateur de test |
| `user` | `client@semelsavunma.com` | Commande et demande de devis de démonstration |
| `user` | `client2@semelsavunma.com` | Compte client vierge |

Lancer `pnpm run db:seed-test` **uniquement contre une base locale ou de test**.
En l’absence de mot de passe dans `TEST_ADMIN_PASSWORD` ou
`TEST_CLIENT_PASSWORD`, le script en génère un, l’affiche une fois dans le
terminal puis ne l’écrit pas dans le dépôt. Notez-le dans un gestionnaire de
mots de passe local. Ne publiez ni mot de passe réel ni identifiant de session
dans la documentation.

Les e-mails par défaut sont des données de démonstration et ne signifient pas
que ces utilisateurs existent dans une base donnée. Les mots de passe générés
ne sont pas récupérables par ce guide ; réinitialisez-les ou relancez le seed
avec une variable locale si nécessaire.

## Exposition réseau et production

- Le partage LAN doit rester dans un réseau privé de confiance. Ouvrir le seul
  port Vite requis ; ne pas exposer l’API séparément ni autoriser un pare-feu
  public pour faciliter une démo.
- En production, utiliser HTTPS, secrets de plateforme et une base persistante
  avec sauvegardes. Restreindre l’accès aux journaux et aux identifiants.
- Cloud Run peut rendre le site public. Les pages et données d’administration
  doivent toutefois rester derrière les contrôles de rôle serveur.
- L’inscription publique attribue le rôle `user` ; la création d’un compte ne
  doit pas permettre de choisir `admin`.

## Références du code

- [`server/_core/auth.ts`](../../server/_core/auth.ts) — sessions, mots de passe et fournisseurs d’auth.
- [`server/_core/trpc.ts`](../../server/_core/trpc.ts) — procédures publiques, connectées et admin.
- [`server/routers.ts`](../../server/routers.ts) — flux d’inscription et de connexion.
- [`scripts/seed-test-accounts.mjs`](../../scripts/seed-test-accounts.mjs) — comptes de démonstration.
- [`drizzle/schema.ts`](../../drizzle/schema.ts) — comptes, réinitialisations et audit.
