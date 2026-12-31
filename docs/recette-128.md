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

## 5. Absence de fuite des identifiants

- `toSessionUser` retire `password_hash` avant que la session n'atteigne les
  procédures (`auth.ts` l. 37).
- `admin.users` renvoie la liste d'administration sans hachage ; les tests le
  vérifient.
- Aucun secret (`SUPER_ADMIN_ID`, `JWT_SECRET`, chaîne de connexion) n'est
  renvoyé par une procédure ni journalisé dans les preuves.

## 5 bis. Contrôles distincts lors du changement de rôle

Avec un appelant super-administrateur, la procédure valide d’abord le format UUID de la cible.
Un identifiant mal formé donne BAD_REQUEST avant toute lecture du compteur.
Un UUID valide désignant le super-administrateur donne FORBIDDEN avant le comptage.
Pour une autre cible administratrice, le retrait du dernier rôle admin donne BAD_REQUEST
après lecture du compteur. Les trois cas doivent laisser les rôles inchangés.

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

- Les écrans web ont maintenant été contrôlés en navigateur local sur les sept
  comptes de recette, en français à 360 et 1440 px : un Super Admin voit les
  57 lignes et les sept contrôles de rôle actifs, un administrateur ordinaire
  voit ses 33 lignes sans contrôle actif, et les cinq autres comptes voient le
  refus d'accès sans table ni sélecteur. Les appels de privilèges donnent 200
  pour les deux admins et 403 pour les cinq autres. La déconnexion de chacun
  révoque son accès aux privilèges. Aucun compte distant n'a été utilisé.
- Les attributs réels du cookie (`HttpOnly`, `Secure`, `SameSite`) restent à
  observer sur le domaine de recette. La migration 0139 n'est pas encore sur la
  VDS : sa révocation réelle à distance sera contrôlée après une publication
  expressément autorisée.
- Cette vérification est web, pas une recette sur téléphone. Les droits
  d'inventaire sur Stock et les parcours des appareils restent distincts.

## 7. Commandes

Depuis la racine du dépôt (aucun chemin propre à une machine) :

```bash
node node_modules/vitest/vitest.mjs run server/droits-roles.test.ts
node node_modules/vitest/vitest.mjs run server/routers.test.ts
node node_modules/typescript/bin/tsc --noEmit
```

Résultats au 2026-12-29 : `server/droits-roles.test.ts` 20 tests verts,
`server/routers.test.ts` 73 tests verts, `tsc --noEmit` sans erreur.

## 8. Avancement du correctif — 31 décembre 2026

La migration additive `0139_revocable_auth_sessions` ajoute un registre de
sessions. Chaque connexion reçoit un identifiant aléatoire conservé en base.
La déconnexion révoque cette session précise et conserve les autres appareils
connectés au même compte. Les sessions expirées sont retirées lors d'une
nouvelle connexion. Les anciennes données et colonnes du compte ne sont pas
modifiées.

`server/auth-session-postgres.test.ts` vérifie le vrai fournisseur de session
avec PostgreSQL jetable : deux connexions pour un même compte, déconnexion de
l'une, refus de son jeton ensuite, maintien de l'autre session et ligne de
révocation persistée. `scripts/test-migration-upgrade.mjs` exécute ce scénario
après la migration sur le clone isolé. La suite d'intégration et les nouveaux
contrôles d'autorisation sont verts.

La première mise en production de cette migration invalidera les cookies créés
avant elle, qui ne possèdent pas d'identifiant de session. Chaque utilisateur
devra se connecter de nouveau. Aucun test de révocation sur le VDS après cette
migration n'a encore été possible.

## 9. Blocages

Il reste à vérifier après une publication autorisée la migration et la
révocation sur le serveur distant ainsi que les attributs réels des cookies.
La matrice web des sept comptes locaux a réussi ; la recette de Stock sur
téléphone demeure séparée.

## 10. Limites de la recette (à lire avant de conclure)

- **Révocation** : le test PostgreSQL isolé valide désormais des jetons réellement
émis et une révocation persistante. La table `auth_sessions` n'est pas encore
installée en production, et aucun jeton du VDS n'a été testé après son activation.
- **Cookies** : la recette locale confirme la révocation après déconnexion,
  mais les attributs de cookie (`HttpOnly`, `Secure`, `SameSite`, expiration)
  restent à observer sur l'hôte distant.
- **Menu** : la page utilisateur a été ouverte dans le navigateur local avec
  les sept comptes et deux tailles d'écran. La recette API et les contrôles de
  rôle ne remplacent pas la vérification sur le domaine après migration.
- **Rôles magasin** : la navigation d'administration ne distingue pas `viewer`,
`operator` et `manager` ; seule l'API restreint.
- **Données** : l'intégration PostgreSQL n'utilise que des comptes fictifs
  (`*.test`). La recette navigateur utilise les comptes locaux du fichier privé ;
  aucun identifiant ni résultat nominatif n'est ajouté à ce document.
- **Périmètre** : seules les sessions de l'application ont été corrigées ;
les essais sur les appareils et le VDS restent à effectuer après publication.

## 11. CI de la révision bf33cf5e

Le workflow GitHub Actions 52989211589 a terminé avec succès : suite web/API,
validation et répétition de migrations, compilation des APK Android et
compilation des applications iOS sans signature. Les étapes de signature,
release et déploiement ont été ignorées. Aucun déploiement n'a été lancé.
https://github.com/kitokoh/semel-savunma-website/actions/runs/52989211589
