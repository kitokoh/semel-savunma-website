# Matrice des accès — issue #128

Date : 2026-12-29. Base : main (merge d4e0e2cb). Aucune modification de code.

## Profils testés
- Anonyme : aucune session.
- Client : session utilisateur, rôle `user`.
- Administrateur : session administrateur, rôle `admin`.
- Super administrateur : administrateur dont l’identifiant correspond à `SUPER_ADMIN_ID`.

## Ce que la matrice décrit, et ce qu’elle ne décrit pas

Deux choses distinctes, souvent confondues :

- **Le menu** : ce que l’interface affiche (entrées de navigation, écrans,
  boutons). C’est une commodité d’affichage, pas une autorisation.
- **L’autorisation API** : ce que la procédure tRPC accepte pour la session
  appelante. C’est la seule qui protège les données ; elle est vérifiée côté
  serveur, à chaque requête, à partir de `ctx.user` (relu en base) et jamais
  d’un champ fourni par le client.

Un écran masqué ne protège rien : la procédure reste appelable. À l’inverse,
une entrée de menu visible ne donne aucun droit si la procédure refuse.

## Autorisation API (source : `server/routers.ts`, `server/permissions.ts`)

| Procédure | Anonyme | Client | Admin | Super admin |
|---|---|---|---|---|
| Catalogue public (`products.list`, `detail`, `byCodes`) | OK | OK | OK | OK |
| Recherche globale (`products.globalSearch`) | OK | OK | OK (inclut inactifs) | OK (inclut inactifs) |
| Espace client : `orders.mine`, `orders.minePaged`, `orders.mineCount` | UNAUTHORIZED | OK, **ses seules** commandes | OK, **ses seules** commandes | OK, **ses seules** commandes |
| `orders.byId`, `orders.transferNotice` | UNAUTHORIZED | OK sur **ses** commandes ; `NOT_FOUND` pour la commande d’un autre | idem | idem |
| `customerOrders.mine`, `customerOrders.myDocumentPdf` | UNAUTHORIZED | OK sur **son** adresse ; `NOT_FOUND` pour le document d’un autre | idem | idem |
| `quotes.mineByEmail` | UNAUTHORIZED | OK, filtré sur **l’adresse du compte connecté** | idem (le rôle admin n’ouvre rien de plus) | idem |
| `inventory.*` (lecture) | UNAUTHORIZED | Selon rôle magasin | OK (`manager` implicite) | OK |
| `inventory.record` (écriture) | UNAUTHORIZED | `operator`/`manager` seulement | OK | OK |
| `inventory.access`, `grantAccess`, `revokeAccess` | UNAUTHORIZED | FORBIDDEN | OK | OK |
| Administration (`admin.stats`, `admin.orders`, `admin.users`) | UNAUTHORIZED | FORBIDDEN | OK | OK |
| Rôles utilisateurs (`admin.setUserRole`) | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | OK |
| Maintenance / release | UNAUTHORIZED | FORBIDDEN | Lecture | Écriture |
| Prix internes / export | UNAUTHORIZED | FORBIDDEN | OK | OK |
| Audits catalogue | UNAUTHORIZED | FORBIDDEN | OK | OK |

### Point corrigé après revue : `quotes.mineByEmail`

La version précédente de cette matrice indiquait « Espace client : Refusé pour
l’admin ». C’était faux et contredisait le code.

`quotes.mineByEmail` est une `protectedProcedure` (`server/routers.ts`, ≈ l. 1062) :
tout compte connecté peut l’appeler, **y compris un administrateur**. La
procédure ne refuse pas l’admin ; elle **filtre sur le compte connecté** :

```ts
if (!ctx.user.email || ctx.user.email.toLowerCase() !== input.email.toLowerCase()) {
  return [];
}
const rows = await q.listAccountQuotes(ctx.user.id);
```

L’adresse passée en entrée ne sert qu’à comparer : une adresse différente de
celle du compte connecté renvoie `[]`, sans lecture en base. Un administrateur
qui appelle `quotes.mineByEmail` avec sa propre adresse voit ses propres
demandes, pas celles d’un client. Le rôle `admin` n’ouvre donc aucun accès aux
données d’un autre client par cette procédure.

Le même cloisonnement s’applique aux commandes : `orders.mine` lit
`listOrdersByUser(ctx.user.id)`, `orders.byId` passe par
`getOrderForUser(id, ctx.user.id)` (qui filtre sur `orders.user_id`), et
`customerOrders.mine` par `listCustomerOrdersForEmail(ctx.user.email)`. Un
administrateur n’a pas de vue « toutes les commandes » par ces procédures : il
passe par `admin.orders` / `customerOrders.list`, réservés au rôle `admin`.

## Menu (interface)

- `AdminDashboard.tsx` : la navigation d’administration n’est affichée que si
  `user.role === "admin"` ; `AdminAccountMenu.tsx` masque de même l’entrée de
  sécurité.
- Les écrans du magasin mobile ne sont rendus que pour un rôle magasin
  attribué par `inventory.me` ; le bouton d’enregistrement n’est pas montré en
  `viewer`.
- Le menu ne fait que masquer : l’autorisation réelle est celle du tableau
  ci-dessus.

## Révocation

- Le rôle magasin est relu avant chaque mouvement ; un rôle retiré entre deux
  requêtes bloque l’action (`inventory.me` puis `inventory.record` → `FORBIDDEN`).
- Un administrateur perd ses droits d’écriture sensible si `SUPER_ADMIN_ID` ne
  correspond plus.
- Le rôle de compte est relu à chaque requête depuis la table `users`
  (`toSessionUser`) : un rétrogradage s’applique à la session déjà ouverte, le
  JWT ne portant pas le rôle.
- **Limite connue, non corrigée dans ce lot** : la déconnexion efface le cookie
  mais ne révoque pas le jeton côté serveur (pas de table de sessions ni de
  liste de révocation). Un jeton copié avant la déconnexion reste valide jusqu’à
  son expiration (30 jours). Voir `docs/recette-128.md` § 4 et § 6.

## Commandes de vérification

Depuis la racine du dépôt (aucun chemin propre à une machine) :

```bash
node node_modules/vitest/vitest.mjs run server/routers.test.ts
node node_modules/vitest/vitest.mjs run server/droits-roles.test.ts
node node_modules/typescript/bin/tsc --noEmit
```

Résultats au 2026-12-29 : `server/routers.test.ts` 73 tests verts,
`server/droits-roles.test.ts` 20 tests verts, `tsc --noEmit` sans erreur.

## Blocages

- Aucun test automatisé ne couvre l’interface graphique complète des quatre
  profils ; la matrice repose sur les procédures tRPC et les tests existants.
  Recette visuelle à faire manuellement.
- La révocation réelle d’un jeton déjà émis et le comportement des cookies
  restent à vérifier sur la VDS, hors de ce lot (aucune action de production).
