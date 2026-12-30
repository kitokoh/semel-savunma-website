# Recette AP — Accès, rôles et cloisons (issue #128)

Lot AP. Branche locale `qa/30-ap-acces-roles`, base `dbfa9194`.
Environnement : local, **données fictives uniquement**, aucun compte réel, aucun
secret, aucune action de production, aucun envoi réel.

Preuve : `server/role-boundaries-ap.test.ts` (32 cas, appelant `appRouter` par
profil, base simulée comme dans `server/routers.test.ts`) et
`client/src/pages/admin/admin-role-menu.test.tsx` (6 cas : menu, coquille et
porte d'administration par rôle).
Repères du lot D conservés : `docs/recette-128.md`,
`docs/qa-128-role-boundaries.md`.

## 1. Les quatre profils

Le dépôt n'a pas quatre rôles nommés mais deux axes qui se composent : le
compte (`users.role`) et le rôle magasin (`inventory_access.role`).

| Profil | Compte (`users.role`) | Rôle magasin (`inventory_access.role`) | Identifiant fictif du test |
| --- | --- | --- | --- |
| Client | `user` | aucun | `client-1` |
| Magasin — lecture seule | `user` | `viewer` | `viewer-1` |
| Magasin — opérateur | `user` | `operator` | `operator-1` |
| Responsable magasin | `user` | `manager` | `manager-1` |
| Administrateur | `admin` | implicite `manager` | `admin-1` |
| Super-administrateur | `admin` + `SUPER_ADMIN_ID` | implicite | `11111111-…-111111111111` |

Un administrateur n'a pas besoin de ligne `inventory_access` : `routers.ts`
(≈ l. 685) lui attribue `manager`. Un compte client n'a aucune ligne et est
refusé sur tout le magasin. **Un rôle magasin n'ouvre jamais l'administration** :
un responsable magasin reste un compte `user`, `admin.users` et
`admin.privileges` lui sont fermés (test « aucun profil n'est administrateur par
simple attribution d'un rôle magasin »).

## 2. Matrice des droits (API)

Source : `server/routers.ts`, `server/permissions.ts`, `server/_core/trpc.ts`.
Chaque ligne est vérifiée dans `server/role-boundaries-ap.test.ts`.

| Procédure | Anonyme | Client | viewer | operator | manager | admin | super-admin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `inventory.balances`, `movements`, `me` | UNAUTHORIZED | FORBIDDEN | ✅ | ✅ | ✅ | ✅ | ✅ |
| `inventory.record` (entrée, sortie, transfert) | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | ✅ | ✅ | ✅ | ✅ |
| `inventory.access` (liste des autorisations) | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ | ✅ |
| `inventory.grantAccess` (accorder un rôle) | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ | ✅ |
| `inventory.revokeAccess` (retirer un rôle) | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ | ✅ |
| `commercialPrices.list` (tarifs internes) | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ |
| `commercialPrices.create` / `update` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ |
| `commercialPrices.exportXlsx` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ |
| `products.exportSeoAudit` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ |
| `customerOrders.myDocumentPdf` | UNAUTHORIZED | ✅ **son** document | ✅ **son** document | ✅ **son** document | ✅ **son** document | ✅ **son** document | ✅ **son** document |
| `customerOrders.documentPdf` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ |
| `admin.users`, `admin.privileges`, `admin.analytics`, `admin.audit` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ | ✅ |
| `admin.releaseControl`, `mainRevision`, `releaseStatus` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ (lecture) | ✅ |
| `admin.setMaintenance`, `requestReleaseAction`, `finishReleaseDecision` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ |
| `admin.setUserRole` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ |
| `admin.resetUserPassword`, `admin.loginSecurityAudit.list` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ |
| `stockBulletin.overview`, `stockBulletin.send` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | FORBIDDEN | FORBIDDEN | ✅ (envoi : super-admin) | ✅ |
| `auth.registerPushDevice` app `stock` | UNAUTHORIZED | FORBIDDEN | FORBIDDEN | ✅ | ✅ | ✅ | ✅ |
| `auth.registerPushDevice` app `client` | UNAUTHORIZED | ✅ | ✅ | ✅ | ✅ | FORBIDDEN | FORBIDDEN |

Points de contrôle notables :

- `inventory.record` vérifie le rôle magasin **avant** toute écriture : un
  client ou un `viewer` ne déclenche jamais `applyInventoryOperation`. Un
  transfert vers le même emplacement est refusé (`BAD_REQUEST`) avant écriture.
- `admin.releaseControl` est lisible par tout administrateur mais renvoie
  `canManage: false` pour un simple administrateur ; les mutations de contrôle
  de publication sont réservées au super-administrateur.
- `customerOrders.myDocumentPdf` filtre sur l'adresse du compte connecté : un
  administrateur n'obtient pas le document d'un client par cette procédure
  (`NOT_FOUND`), il passe par `customerOrders.documentPdf`.
- Aucune procédure de profil n'accepte d'identifiant de compte en entrée :
  `auth.updateProfile` écrit sur `ctx.user.id`, un champ `userId` ajouté par le
  client est ignoré.

## 3. Gestion des rôles

- `admin.setUserRole` est réservé au super-administrateur (`SUPER_ADMIN_ID`).
  Un client, un responsable magasin ou un administrateur non super-admin
  reçoivent `FORBIDDEN`, sans appel à `setUserRole`.
- La cible est validée avant toute règle métier : identifiant mal formé →
  `BAD_REQUEST` ; cible = super-administrateur → `FORBIDDEN` **avant** lecture
  du compteur d'administrateurs.
- Le retrait du dernier administrateur (`countAdmins() <= 1`) renvoie
  `BAD_REQUEST` ; avec deux administrateurs le retrait passe.
- Chaque changement écrit une ligne d'audit `user.role` (`entity: "user"`,
  `after: { role }`) et un événement `roleChanged` dans le journal d'activité.
- `inventory.grantAccess` / `revokeAccess` sont réservés au responsable magasin
  et à l'administrateur : un `operator` ou un `viewer` ne les appelle pas.

## 4. Tarifs internes

- `commercialPrices.list`, `create`, `update`, `exportXlsx` sont des
  `adminProcedure` : anonyme `UNAUTHORIZED`, client et rôle magasin `FORBIDDEN`,
  sans lecture (`listProductPriceHistory` non appelé).
- L'export `exportXlsx` renvoie un classeur XLSX (`internal: true`) et trace
  `price.export` dans l'audit. Le contenu porte la mention « DOCUMENT INTERNE —
  Tarifs fournisseurs confidentiels — Ne pas diffuser ».
- La lecture publique du catalogue (`products.list`) ne lit jamais la liste des
  tarifs internes.

## 5. Stock

- La lecture du stock (`balances`, `movements`, `me`) est ouverte à tout rôle
  magasin attribué, y compris `viewer`.
- L'écriture (`record`) exige `operator` ou `manager` ; l'administrateur a
  `manager` implicite. Un `viewer` est refusé (`FORBIDDEN`) sans écriture.
- La gestion des autorisations (`access`, `grantAccess`, `revokeAccess`) exige
  `manager` ou administrateur.
- `admin.audit` et `stockBulletin.*` restent fermés aux rôles magasin.

## 6. Téléchargement

- Documents client : `customerOrders.myDocumentPdf` ne sert que le document de
  l'adresse connectée ; la commande d'un autre renvoie `NOT_FOUND`.
- Documents d'administration : `customerOrders.documentPdf` est refusé au client
  et aux rôles magasin (`FORBIDDEN`), `UNAUTHORIZED` sans session.
- Exports internes (`products.exportSeoAudit`, `commercialPrices.exportXlsx`) :
  jamais servis à un client ni à un rôle magasin.
- Le paquet client (`/media/semel-client.apk`, `serveClientApk`) exige une
  session **et** un achat (`hasClientPurchase`) : un administrateur reçoit 403
  (`server/client-apk.test.ts`). Voir § 9 pour la limite de test.

## 7. Appels directs refusés

Un écran masqué ne protège rien : la procédure reste appelable, et c'est elle
qui refuse. Vérifié dans le test « appels directs refusés » :

- Client : `admin.users`, `privileges`, `analytics`, `audit`, `releaseControl`,
  `mainRevision`, `releaseStatus`, `setMaintenance`, `requestReleaseAction` →
  `FORBIDDEN`, aucune lecture en base.
- Administrateur non super-admin : `setMaintenance`,
  `requestReleaseAction`, `resetUserPassword`, `loginSecurityAudit.list` →
  `FORBIDDEN`.
- Anonyme : toute procédure `protectedProcedure` → `UNAUTHORIZED`
  (`inventory.balances`, `inventory.record`, `admin.users`,
  `admin.setUserRole`, `commercialPrices.list`, `orders.mine`,
  `customerOrders.documentPdf`).

## 8. Retrait d'un rôle et changement de session

| Situation simulée | Vérification | Requête suivante |
| --- | --- | --- |
| Retrait du rôle magasin (`operator` → aucun) | `inventoryRoleForUser` relu à chaque appel | `inventory.me` → `operator`, puis `balances` et `record` → `FORBIDDEN`, aucune écriture |
| Responsable retombé en `viewer` | même contrôle | lit encore (`balances`), mais `access`, `grantAccess`, `record` → `FORBIDDEN` |
| Rétrogradage d'un administrateur (`admin` → `user`) sur la session ouverte | rôle relu sur `users` à chaque requête, le JWT ne porte pas le rôle | `admin.users` → `FORBIDDEN` ; le droit magasin implicite tombe avec (`inventory.me` → `FORBIDDEN` sans ligne magasin) |
| Session remplacée (A admin, puis B client) | deux `getSession` successifs | la session B n'a plus les droits de A (`admin.privileges` → `FORBIDDEN`) |
| Session expirée (`getSession` → `null`) | jeton expiré, falsifié ou autre clé | `admin.users`, `inventory.balances`, `orders.mine` → `UNAUTHORIZED`, sans lecture |

Limite connue, non corrigée dans ce lot : la déconnexion efface le cookie mais
ne révoque pas le jeton côté serveur. Un jeton copié avant la déconnexion reste
valide jusqu'à son expiration (30 jours). Voir `docs/recette-128.md` § 4.

## 9. Écrans d'administration et menu par rôle

Preuve : `client/src/pages/admin/admin-role-menu.test.tsx`. Les écrans sont
rendus sans navigateur (`renderToStaticMarkup`) avec les faux profils
`user` (client et rôles magasin) et `admin` ; aucun compte réel, aucune donnée
de production.

| Situation | Ce que l'écran fait | Ce que le test vérifie |
| --- | --- | --- |
| Compte `user` (client, `viewer`, `operator`, `manager`) sur `/admin` | La porte `AdminSessionGate` rend l'écran « réservé aux administrateurs » | `denied` affiché, contenu réservé absent, pas de redirection vers `/giris` |
| Compte `admin` sur `/admin` | La porte laisse passer | contenu réservé affiché, `denied` absent |
| Coquille `AdminShell` pour un `user` | Pas de menu : ni `<nav>`, ni entrée `/admin/*`, ni tiroir mobile, ni cloche Mailbox/TED | aucun de ces éléments dans le HTML, `adminInterfaceLabels.labels` interrogé avec `enabled: false` |
| Coquille `AdminShell` pour un `admin` | Menu complet, libellés d'interface chargés | `<nav>` présent, `enabled: true`, bandeau de lecture seule absent |
| Coquille `AdminShell` pour un `user` avec la mention de lecture seule | Bandeau `role="note" data-admin-readonly="true"` | libellés `adm.readOnly` et `adm.readOnlyHint` dans les six langues |
| Écran `NotAdmin` | Message localisé, sans menu ni bandeau | `adm.notAdmin`, `adm.needAdmin` dans les six langues |
| Session absente | Redirection vers `/giris` | `data-redirect="/giris"` |
| Vérification de session en échec | Écran d'erreur avec « Réessayer » | contenu réservé absent, pas de redirection |

Le bandeau de lecture seule est un message d'interface : il n'ajoute aucun
droit. Toute écriture reste refusée par la procédure tRPC (§ 7).

## 10. Ce qui n'est pas vérifié ici

- **Contrôle d'identité du titulaire en production** : réservé au chef de
  projet. Aucune tentative sur le vrai site, aucune recherche d'identifiants,
  aucun accès à la production.
- **Révocation d'un jeton réellement émis** et comportement des cookies
  (`HttpOnly`, `Secure`, `SameSite`) : non observés, hors de ce lot.
- **Paquet APK** : `server/client-apk.test.ts` couvre la garde
  session + achat ; ce lot ne l'a pas rejoué (fichier distinct, aucune
  modification). La limite 403 administrateur y est déjà établie.
- **Interface** : le menu, la coquille et la porte d'administration sont
  couverts par `admin-role-menu.test.tsx` (§ 9), rendus sans navigateur. La
  recette visuelle (contraste, responsive, focus) reste manuelle.
- **Base réelle** : toutes les lectures (`users`, `inventory_access`, tarifs,
  documents) sont simulées ; aucun serveur, aucun secret.

## 11. Commandes et résultats

Depuis la racine du dépôt :

```bash
node node_modules/vitest/vitest.mjs run server/role-boundaries-ap.test.ts
node node_modules/vitest/vitest.mjs run server/droits-roles.test.ts
node node_modules/vitest/vitest.mjs run server/routers.test.ts
node node_modules/vitest/vitest.mjs run client/src/pages/admin/admin-role-menu.test.tsx
node node_modules/vitest/vitest.mjs run client/src/pages/admin/admin-shell-controls.test.tsx
node node_modules/vitest/vitest.mjs run client/src/pages/admin/AdminSessionGate.test.tsx
node node_modules/typescript/bin/tsc --noEmit
```

Résultats du lot AP (branche `qa/30-ap-acces-roles`) :

- `server/role-boundaries-ap.test.ts` : **32 tests verts**.
- `server/droits-roles.test.ts` : 20 tests verts.
- `server/routers.test.ts` : 73 tests verts.
- `client/src/pages/admin/admin-role-menu.test.tsx` : **6 tests verts**.
- `client/src/pages/admin/admin-shell-controls.test.tsx` : 15 tests verts.
- `client/src/pages/admin/AdminSessionGate.test.tsx` : 4 tests verts.
- `client/src/pages/admin/AdminAccountSecurity.test.tsx`,
  `AdminInboundRequests.test.tsx` : verts (9 tests).
- `tsc --noEmit` : aucune erreur.

## 12. Limites et blocages

- Aucun blocage de test.
- Constat laissé à un lot serveur : la révocation de session absente (§ 8) et
  l'absence de rôle `viewer` dans la navigation d'administration (tous les
  rôles magasin voient la même interface ; seule l'API restreint).
- Aucune modification du serveur dans ce lot : le présent dossier, le fichier
  de test serveur, le test d'interface et la coquille d'administration avec
  son bandeau de lecture seule (libellés ajoutés dans les six langues).
