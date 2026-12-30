# Recette 128 — Droits, rôles et révocation

Lot D. Environnement : local, données fictives, aucun compte réel, aucun secret,
aucune action de production. Tests : `server/droits-roles.test.ts` (appelant
`appRouter` par rôle, avec la base simulée comme dans `server/routers.test.ts`).

Révision testée : `d4e0e2cb` (base de la branche `qa/128-role-boundaries`,
fusionnée depuis `origin/main` avant le lot). Les tests ont été complétés sur
cette branche par `157b2e66` puis `c6475776` ; la matrice de référence est
`docs/qa-128-role-boundaries.md`.

## 1. Les quatre profils

Le dépôt n'a pas quatre rôles nommés mais deux axes qui se composent :

| Profil | Compte (`users.role`) | Rôle magasin (`inventory_access.role`) |
| --- | --- | --- |
| Client | `user` | aucun |
| Magasin — lecture seule | `user` | `viewer` |
| Magasin — opérateur | `user` | `operator` |
| Responsable magasin | `user` | `manager` |
| Administrateur | `admin` | implicite `manager` |

Un administrateur n'a pas besoin de ligne `inventory_access` : `routers.ts`
(≈ l. 685) lui attribue `manager`. Un compte client n'a aucune ligne et est
refusé sur tout le magasin.

## 2. Matrice des droits (UI et API)

### Côté API (`server/routers.ts`)

| Procédure | Client | viewer | operator | manager | admin |
| --- | --- | --- | --- | --- | --- |
| `inventory.balances`, `inventory.movements`, `inventory.me` | `FORBIDDEN` | ✅ | ✅ | ✅ | ✅ |
| `inventory.record` (entrée, sortie, transfert) | `FORBIDDEN` | `FORBIDDEN` | ✅ | ✅ | ✅ |
| `inventory.access` (liste des autorisations) | `FORBIDDEN` | `FORBIDDEN` | `FORBIDDEN` | ✅ | ✅ |
| `inventory.grantAccess` (accorder un rôle) | `FORBIDDEN` | `FORBIDDEN` | `FORBIDDEN` | ✅ | ✅ |
| `admin.users`, `admin.privileges` | `FORBIDDEN` | `FORBIDDEN` | `FORBIDDEN` | `FORBIDDEN` | ✅ |
| `admin.setUserRole` | `FORBIDDEN` | `FORBIDDEN` | `FORBIDDEN` | `FORBIDDEN` | ✅ (super-admin seul) |
| `registerPushDevice` app `stock` | `FORBIDDEN` | `FORBIDDEN` | ✅ | ✅ | ✅ |
| `registerPushDevice` app `client` | ✅ | ✅ | ✅ | ✅ | `FORBIDDEN` |
| Toute procédure `protectedProcedure` sans session | `UNAUTHORIZED` | — | — | — | — |

### Côté UI

- `AdminDashboard.tsx` (≈ l. 267) : la navigation d'administration n'est
  affichée que si `user.role === "admin"` ; `AdminAccountMenu.tsx` (≈ l. 105)
  masque de même l'entrée de sécurité.
- Les écrans du magasin mobile ne sont rendus que pour un rôle magasin
  attribué par `inventory.me` ; le bouton d'enregistrement n'est pas montré en
  `viewer`.

## 3. Changement de rôle

- `admin.setUserRole` (≈ l. 1586) est réservé au super-administrateur
  (`SUPER_ADMIN_ID`).
- Un rôle `admin` ne peut pas être retiré à la dernière administratrice ou au
  dernier administrateur : `countAdmins() <= 1` renvoie `BAD_REQUEST`.
- Le super-administrateur lui-même n'est pas modifiable (`FORBIDDEN`).
- Chaque changement écrit une ligne d'audit `user.role` et un événement
  `roleChanged` dans le journal d'activité.
- **Prise d'effet** : le rôle est relu à chaque requête depuis la ligne
  `users` (`toSessionUser`), donc un rétrogradage s'applique immédiatement, y
  compris pour une session déjà ouverte. Le jeton JWT ne porte pas le rôle.

## 4. Révocation de session

Ce qui est vérifié : la session est un JWT `HS256` signé avec `env.jwtSecret`,
30 jours d'expiration, dans un cookie. `getSession` relit la ligne `users` à
chaque requête ; un jeton expiré, falsifié ou signé avec une autre clé est
traité comme anonyme (donc `UNAUTHORIZED` sur toute procédure protégée).

**Limite constatée, à traiter séparément** : la déconnexion
(`server/_core/auth.ts`, `LocalAuthProvider.logout`) efface le cookie mais ne
révoque pas le jeton côté serveur. Un jeton copié avant la déconnexion reste
valide jusqu'à son expiration (30 jours). Il n'existe ni table de sessions ni
liste de révocation. C'est un constat, pas une correction : le lot interdit de
modifier le serveur.

### Constat de révocation de jeton (lot D, preuve `server/session-revocation-128.test.ts`)

Le test `server/session-revocation-128.test.ts` (lot D, commit `33a225c1`)
simule deux sessions actives — A, administratrice (`users.role = admin`) ; B,
cliente (`users.role = user`) — et rejoue le contexte à chaque requête comme
`createContext` (`authProvider().getSession(c)`), sans base réelle ni compte
réel. Ce qu'il établit, et ce qu'il ne peut pas établir :

| Ce qui est révoqué | Preuve | Requête suivante |
| --- | --- | --- |
| Rôle administrateur de A (`users.role` passe à `user`) | `getSession` relit la ligne `users` ; le JWT ne porte pas le rôle | `admin.users`, `admin.privileges`, `admin.analytics`, `admin.audit` → `FORBIDDEN`, aucune lecture en base (`listUsersAdmin`, `getAdminAnalytics`, `listAudit` non appelés) |
| Droit magasin (`inventory_access` sans rôle pour A, plus de `manager` implicite) | `inventoryRoleForUser` relit à chaque appel | `inventory.balances`, `movements`, `access`, `grantAccess`, `revokeAccess`, `record` → `FORBIDDEN`, sans lecture ni écriture |
| Droit magasin retiré à B entre deux requêtes (`operator` → aucun) | même contrôle, sans toucher au rôle de compte | `inventory.me` répond `operator`, puis `inventory.balances` → `FORBIDDEN` |
| Session dont le jeton n'est plus reconnu (`getSession` → `null`) | jeton expiré, falsifié ou signé avec une autre clé | `UNAUTHORIZED` sur `orders.mine`, `admin.users`, `inventory.balances`, sans lecture |

**Ce que le test ne prouve pas** : la révocation d'un jeton déjà émis. La
déconnexion efface le cookie mais ne révoque pas le JWT côté serveur (pas de
table de sessions, pas de liste de révocation) : un jeton copié avant la
déconnexion reste valide jusqu'à son expiration, 30 jours. Le test ne fait que
constater ce comportement (`getSession` rend encore la session pour un jeton
déjà émis) ; il ne le corrige pas et ne le couvre pas par une preuve serveur.
De même, la révocation du rôle et du droit magasin est vérifiée à l'échelon du
routeur, avec un fournisseur de session simulé : elle n'est pas observée sur un
cookie réel de navigateur (`HttpOnly`, `Secure`, `SameSite`), ni sur la VDS.

## 5. Absence de fuite des identifiants

- `toSessionUser` retire `password_hash` avant que la session n'atteigne les
  procédures (`auth.ts` l. 37).
- `admin.users` renvoie la liste d'administration sans hachage ; les tests le
  vérifient.
- Aucun secret (`SUPER_ADMIN_ID`, `JWT_SECRET`, chaîne de connexion) n'est
  renvoyé par une procédure ni journalisé dans les preuves.

## 5 bis. Constats du test (comportement réel, non corrigé)

- `admin.setUserRole` sur le super-administrateur renvoie `BAD_REQUEST` et non
  `FORBIDDEN` : la garde « dernier administrateur » (compteur d'administrateurs)
  est évaluée avant la garde « super-administrateur ». Dans les deux cas aucune
  écriture n'a lieu (`setUserRole` n'est pas appelé), mais le code d'erreur ne
  correspond pas à l'intention du code. À corriger dans un lot serveur.

### Constat `BAD_REQUEST` sur `admin.setUserRole` (détail vérifié)

Source : `server/routers.ts`, procédure `admin.setUserRole` (≈ l. 1607) et
`server/permissions.ts` (`superAdminProcedure`, `isSuperAdmin`). Preuve :
`server/droits-roles.test.ts`, test « le super-administrateur ne peut pas être
rétrogradé, ni le dernier admin », avec `SUPER_ADMIN_ID = "root-1"`.

Ordre réel des contrôles dans la mutation, tel que le code les enchaîne :

1. `superAdminProcedure` (`permissions.ts`) : `isSuperAdmin(ctx.user.id)` —
   l'appelant doit être le super-administrateur, sinon `FORBIDDEN` ;
2. `if (isSuperAdmin(input.id)) throw new TRPCError({ code: "FORBIDDEN" })` —
   la cible super-administrateur, qui devrait répondre `FORBIDDEN` ;
3. seulement ensuite `countAdmins()` + lecture de la ligne `users` de la cible
   (`if (target?.role === "admin" && n <= 1)`), qui répond
   `BAD_REQUEST` avec « Impossible de retirer le dernier administrateur. » ;
4. `setUserRole`, `writeAudit`, `journalActivity`.

Le contrôle 3 est évalué avant le contrôle 2 : quand la cible est le
super-administrateur et que `countAdmins() <= 1`, la requête part sur
`BAD_REQUEST` alors que le code voulait `FORBIDDEN`. Conséquence observée par
le test : `admin.setUserRole({ id: "root-1", role: "user" })` renvoie
`BAD_REQUEST`, et `setUserRole` n'est pas appelé (aucune écriture, aucune ligne
d'audit, aucun événement d'activité). Le même appel sur la cible
`22222222-2222-4222-8222-222222222222` (compteur à 1) renvoie `BAD_REQUEST`
lui aussi, ce qui est le comportement voulu pour la garde « dernier
administrateur ».

Ce que ce constat ne change pas : aucune donnée n'est écrite dans les deux cas
(`dbMocks.setUserRole` non appelé, vérifié par le test), et un appelant qui
n'est pas le super-administrateur reste refusé en `FORBIDDEN` par
`superAdminProcedure` avant tout le reste. Le défaut est donc un code d'erreur
et un message trompeurs pour un seul cas (cible super-administrateur, dernier
administrateur), pas une ouverture de droit. Correction à porter dans un lot
serveur : évaluer `isSuperAdmin(input.id)` avant la garde « dernier
administrateur », ou tester la cible super-administrateur en premier.

- Les procédures d'appareil vivent sous `auth.registerPushDevice` (routers.ts
  l. 140) et non à la racine du routeur.

## 5 ter. Périmètre des données d'un client (ajouté en `c6475776`)

- `orders.byId` et `orders.transferNotice` passent par
  `getOrderForUser(id, ctx.user.id)` : la commande d'un autre renvoie
  `NOT_FOUND`, y compris pour un administrateur. Aucune procédure « espace
  client » n'offre de vue globale.
- `orders.mine`, `minePaged`, `mineCount` lisent sur `ctx.user.id` ;
  `customerOrders.mine` sur `ctx.user.email`.
- `quotes.mineByEmail` renvoie `[]` pour toute adresse différente de celle du
  compte connecté, sans lecture en base — le rôle `admin` ne l'ouvre pas.
- La révocation est vérifiée sur deux sessions fictives : couper la session A
  laisse la session B valide et ses lectures intactes.

## 6. Ce qui n'a pas été testé

- Le comportement réel du navigateur (cookie `HttpOnly`, `Secure`, `SameSite`)
  et la révocation d'un jeton déjà émis : à faire sur la VDS, marqué à part.
- Les écrans d'administration sur appareil (recette visuelle).
- Le menu n'est pas couvert par un test automatisé : seule l'autorisation API
  l'est (voir `docs/qa-128-role-boundaries.md`, « Menu »).

## 7. Commandes

Depuis la racine du dépôt (aucun chemin propre à une machine) :

```bash
node node_modules/vitest/vitest.mjs run server/session-revocation-128.test.ts
node node_modules/vitest/vitest.mjs run server/droits-roles.test.ts
node node_modules/vitest/vitest.mjs run server/routers.test.ts
node node_modules/typescript/bin/tsc --noEmit
```

Résultats au 2026-12-29 : `server/droits-roles.test.ts` 20 tests verts,
`server/routers.test.ts` 73 tests verts, `tsc --noEmit` sans erreur.

Lot D (`server/session-revocation-128.test.ts`, commit `33a225c1`) : 10 tests
verts, `tsc --noEmit` sans erreur. Décompte vérifié sur les trois fichiers
ensemble : 105 tests verts (10 + 20 + 73), 3 fichiers, aucun échec.

## 8. Blocages

Aucun blocage de test. Deux constats à arbitrer : la révocation de session
absente (§ 4) et l'absence de rôle « viewer » dans la navigation d'administration
(tous les rôles magasin voient la même interface, seule l'API restreint).

## 9. Limites de la recette (à lire avant de conclure)

- **Révocation** : elle n'est vérifiée que sur deux sessions fictives, à l'échelon
du routeur (`getSession` simulé, § 4). Rien ne prouve la révocation d'un jeton
réellement émis : le serveur n'a ni table de sessions ni liste de révocation.
- **Cookies** : le comportement réel du navigateur (`HttpOnly`, `Secure`,
`SameSite`, expiration) n'est pas observé ; il n'est pas testé ici.
- **Menu** : aucun test automatisé ne couvre l'interface ; la matrice repose sur
les procédures tRPC. Une recette visuelle manuelle reste à faire.
- **Rôles magasin** : la navigation d'administration ne distingue pas `viewer`,
`operator` et `manager` ; seule l'API restreint.
- **Données** : uniquement des données fictives (`*.test`), aucune base réelle,
aucun compte réel, aucun secret.
- **Périmètre** : lot D seul ; aucune correction du serveur (constats § 4 et
§ 5 bis laissés à un lot serveur).
