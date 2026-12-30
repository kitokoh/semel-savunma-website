# Contre-revue indépendante — PR 274 · lot AA (#194, P0)

- **Dossier** : `D:\Codex-Semel\30-aa-revue-274`
- **Branche** : `qa/30-aa-revue-274` — base `1ae16474` (tête relue)
- **Delta relu** : `1e369054..1ae16474` (7 commits : `db561013`, `03ed04f2`, `85c692f5`, `44d5c23f`, `d1e90da3`, `df0da557`, `1ae16474`)
- **Date de la revue** : 30 décembre 2026 (heure locale Europe/Istanbul)
- **Objet** : relire le delta et formuler un verdict par bloc demandé (droits après révocation, association client/offre/ligne, choix de la boîte expéditrice, inscription push), distinguer simulation et appareil réel.
- **Nature de cette revue** : lecture seule sur la branche. Aucun fichier du code n'a été corrigé. Seuls deux fichiers suivis absents de cette copie partielle ont été ré-extraits **de l'index de la même révision** pour permettre les tests (voir § 0).

> **Avertissement de périmètre.** Tous les résultats de cette revue proviennent de tests **locaux ciblés, simulés** (doubles de base, de tRPC, de Firebase, relais SMTP mocké, aucun socket, aucun compte réel, aucune production). Aucun appareil Android, aucun appareil iOS, aucun relais SMTP réel, aucun fournisseur FCM réel n'a été utilisé. Tout ce qui concerne la réception réelle, les délais, le premier plan/arrière-plan sur appareil, l'expéditeur réel d'un courriel remis, ou un accès croisé réel en base reste **non démontré** et est listé au § 6.

---

## 0. Conditions d'exécution et honnêteté des preuves

1. Copie partielle (sparse-checkout) : `client/public/images/logo-semel-mark.png` et `mobile/assets/brand/mark.png` étaient absents de la copie de travail alors qu'ils sont suivis dans `1ae16474`. Ils ont été ré-extraits depuis l'index par `git checkout-index --ignore-skip-worktree-bits` (aucune autre modification, aucun autre fichier récupéré).
2. `mobile/.dart_tool/package_config.json` a été régénéré par `flutter pub get --offline` (cache pub local, aucun téléchargement réseau) ; `pubspec.lock` est resté inchangé (`git status` propre après coup).
3. Aucune réinstallation de dépendances Node, aucun Docker, aucun processus parallèle ; les tests ont été lancés **un par un**.
4. `flutter test` (script shell) ne s'exécute pas sous le shell busybox de cette session (`bad substitution` en ligne 1 de `bin/flutter`). Le même outil a été invoqué via le SDK local : `dart.exe --packages=<sdk>/.dart_tool/package_config.json flutter_tools.snapshot test --no-pub <fichier>`.
5. Un test jetable temporaire (`server/__aa_scratch__/`) a servi à exécuter deux scénarios non couverts (retrait du droit magasin puis inscription push ; changement d'app). Il a été supprimé ; il n'est pas commité. Ses résultats sont cités ci-dessous comme « essai jetable », pas comme livrable.

### Commandes et résultats (tous exécutés dans ce dossier)

| # | Commande | Résultat |
|---|---|---|
| 1 | `node_modules/.bin/vitest run server/droits-roles.test.ts` | **20/20 passés** (1 fichier) |
| 2 | `node_modules/.bin/vitest run server/session-revocation-128.test.ts` | **10/10 passés** (1 fichier) |
| 3 | `node_modules/.bin/vitest run server/services/commercial-line-decisions.test.ts` | **18/18 passés** |
| 4 | `node_modules/.bin/vitest run server/services/quote-pdf-81.test.ts` | **12/12 passés** |
| 5 | `node_modules/.bin/vitest run server/commercial-flow-router.test.ts server/services/commercial-flow.test.ts` | **32/32 passés** (2 fichiers) |
| 6 | `node_modules/.bin/vitest run server/mail-identites.test.ts server/client-push.test.ts server/client-notifications.test.ts` | **33/33 passés** (3 fichiers) |
| 7 | `python -B -m unittest discover -s scripts -p test_mail_identity_switch.py` | **1 test, OK** (relais SMTP mocké, 10,7 s) |
| 8 | `flutter_tools.snapshot test --no-pub test/fcm_session_75_test.dart` (mobile) | **6/6 passés** |
| 9 | idem + `--dart-define=SEMEL_APP_FLAVOR=client` | **6/6 passés** |
| 10 | essai jetable `scratch-droits.test.ts` (vitest) | **18 passés, 3 ignorés (matrice admin), 1 scénario ajouté passé** — fichiers supprimés après coup |

Total exécuté : 125 assertions de tests ciblés passées (hors essai jetable), plus le test Dart 6/6 ×2 et la recette K. **Aucun test n'a échoué.** Aucun test global du dépôt n'a été lancé (hors périmètre, et des suites demandent une base réelle).

---

## 1. Bloc A — Droits après révocation (session, rôle, droit magasin)

### Ce que le delta change
- `docs/recette-128.md` (l. 80-95) : ajout d'un tableau de preuve de révocation ; suppression du « constat » sur l'ordre des gardes `setUserRole`.
- `server/droits-roles.test.ts` : `superAdminUser` et `SUPER_ADMIN_ID` passent à un UUID valide (`11111111-1111-4111-8111-111111111111`), et le cas « dernier admin » est réécrit en trois contrôles distincts (l. 226-250).
- Aucun changement de code serveur dans ce bloc (le delta ne touche `server/routers.ts` ni `server/permissions.ts` ni `server/db.ts`).

### Vérifications faites sur le code relu (hors delta mais appelé par les preuves)
- `server/_core/auth.ts` l. 43-55 : `getSession` relit la ligne `users` à chaque requête (`db.select().from(users).where(eq(users.id, userId)).limit(1)`), le JWT ne porte que `sub`. Donc un changement de `users.role` est vu à la requête suivante. **Conforme** à la description du tableau.
- `server/permissions.ts` l. 4-9 : `isSuperAdmin(id)` compare `process.env.SUPER_ADMIN_ID === id` ; `superAdminProcedure` renvoie `FORBIDDEN`. **Conforme.**
- `server/routers.ts` l. 1607-1624 : `setUserRole` est `superAdminProcedure` ; l'ordre réel est : (1) validation zod `z.uuid()` (BAD_REQUEST avant toute lecture), (2) `isSuperAdmin(input.id)` → FORBIDDEN sans compter, (3) si `role === "user"` : `countAdmins()` puis lecture de la cible, refus BAD_REQUEST si dernier admin. Le tableau `docs/recette-128.md` l. 104-112 décrit exactement cet ordre. **Conforme.**
- `server/routers.ts` l. 146-153 : un appareil `stock` exige `admin` ou `inventoryRoleForUser` ∈ {operator, manager} ; un appareil `client` est refusé à un `admin`. **Conforme.**

### Verdicts

**A1 — Révocation du rôle admin (preuve `session-revocation-128.test.ts`, l. 151-170)**
- **Fichier/ligne** : `server/session-revocation-128.test.ts` l. 151-170 ; code visé `server/routers.ts` (garde `adminProcedure`) et `server/_core/auth.ts` l. 43-55.
- **Scénario reproductible** : session A `role=admin` → `admin.users()` lit `listUsersAdmin` (1 appel) ; puis `getSession` renvoie `{...sessionA, role:"user"}` → `admin.users/privileges/analytics/audit` renvoient `FORBIDDEN` et aucune lecture n'est appelée.
- **Gravité** : **Aucune (vérifié, simulé)**. La preuve est cohérente avec le code : `getSession` relit bien `users.role`.
- **Simulation/appareil** : simulation (le fournisseur de session est un mock `vi.fn()` ; aucune base réelle). La relecture de `users.role` en base réelle n'est **pas** exercée ici.

**A2 — Révocation du droit magasin (l. 204-232)**
- **Fichier/ligne** : `server/session-revocation-128.test.ts` l. 204-232 ; code `inventoryRoleForUser` (`server/db.ts` l. 172-175) relu à chaque appel.
- **Scénario reproductible** : B `operator` → `inventory.me()` répond `operator`, puis `inventoryRole` renvoie `null` → `inventory.balances` → `FORBIDDEN` sans lecture. A `admin` puis rôle retiré → `balances/movements/access/grantAccess/revokeAccess/record` → `FORBIDDEN`, `applyInventoryOperation` non appelé.
- **Gravité** : **Aucune (vérifié, simulé)**.
- **Réserve** : dans ce test, la « révocation » est simulée par la valeur de retour du mock `inventoryRole` ; la suppression réelle de la ligne `inventory_access` (`revokeInventoryAccess`, `server/db.ts` l. 191-194) n'est pas exercée en base. Le mécanisme (relecture à chaque appel) est correct par lecture.

**A3 — Jeton de session non reconnu (l. 262-275)**
- **Fichier/ligne** : `server/session-revocation-128.test.ts` l. 262-275 ; `server/_core/auth.ts` l. 52-54 (`catch → null`).
- **Scénario reproductible** : `getSession` renvoie `null` → `orders.mine`, `admin.users`, `inventory.balances` → `UNAUTHORIZED`, aucune lecture.
- **Gravité** : **Aucune (vérifié, simulé)**.

**A4 — Ordre des gardes de `admin.setUserRole` (delta `db561013`, `droits-roles.test.ts` l. 226-250, `docs/recette-128.md` l. 104-112)**
- **Fichier/ligne** : `server/droits-roles.test.ts` l. 226-250 ; code `server/routers.ts` l. 1607-1624.
- **Scénario reproductible** : avec `SUPER_ADMIN_ID` = UUID `1111…` : (a) `setUserRole({id:"root-1", role:"user"})` → BAD_REQUEST, `countAdmins` non appelé ; (b) `setUserRole({id:"1111…", role:"user"})` → FORBIDDEN, `countAdmins` non appelé ; (c) `setUserRole({id:"2222…", role:"user"})` avec `countAdmins=1` → BAD_REQUEST, `countAdmins` appelé 1 fois, `setUserRole` jamais appelé.
- **Gravité** : **Aucune (vérifié, simulé)**. Le test exécuté passe (20/20). La réécriture du cas est conforme au code.
- **Point de forme** : `docs/recette-128.md` supprime l'ancien constat « BAD_REQUEST au lieu de FORBIDDEN pour le super-administrateur ». C'est correct désormais car l'UUID du super-admin est valide dans le test ; avec un `SUPER_ADMIN_ID` de production mal formé (non UUID), le premier contrôle resterait BAD_REQUEST. Non bloquant, mais `SUPER_ADMIN_ID` doit être un UUID en production (non vérifié ici, aucun accès à la configuration réelle).

**A5 — Retrait du droit magasin puis inscription push (essai jetable, non livré)**
- **Fichier/ligne** : `server/routers.ts` l. 146-150 ; scénario exécuté dans le test jetable supprimé.
- **Scénario reproductible** : compte `user-9` avec `inventoryRoleForUser` = `operator` → `auth.registerPushDevice({token:"fid-partage-0001", app:"stock"})` → `{ok:true}` ; puis rôle retiré (`null`) → même appel `stock` → `FORBIDDEN` ; le même FID en `app:"client"` → `{ok:true}`.
- **Gravité** : **Aucune (vérifié, simulé)**. Confirme le cloisonnement par rôle au moment de l'inscription.
- **Réserve liée au bloc D** : l'inscription `client` est acceptée pour un compte qui n'est pas admin ; l'ancienne ligne `stock` du même FID est alors réécrite (voir D2). L'inscription ne refuse pas un compte dont le rôle a été rétrogradé entre-temps, car le contrôle est refait à chaque appel — conforme.

**Verdict du bloc A : conforme (simulé), aucun défaut de gravité.** Non démontré : la relecture réelle de `users.role` et la suppression réelle de `inventory_access` en base PostgreSQL (aucun accès base autorisé).

---

## 2. Bloc B — Association client / offre / ligne (jeton, offre, dossier, lignes)

### Ce que le delta change
- `server/services/commercial-flow.ts` l. 847-861 (`getOfferByToken`) : ajout de `expectedHash` (l. 849), contrôle `offer.tokenHash !== expectedHash` (l. 852), expiration `<=` au lieu de `<` (l. 853), contrôle `dossier.id !== offer.dossierId` (l. 856), contrôle `lines.some(line => line.offerId !== offer.id)` (l. 859).
- `server/services/quote-pdf-81.test.ts` : nouveaux cas proforma, jeton, `byToken` (l. 441-628), mock `trade-profile` partiel (`importOriginal`), mock db avec `lookup` par table et `innerJoin`/`leftJoin` factices.
- `server/services/commercial-line-decisions.test.ts` l. 93 : `tokenHash` fictif `"h"` remplacé par le SHA-256 réel du jeton de test (commit `1ae16474`).

### Analyse du code (lecture)
- `hashToken` (`commercial-flow.ts` l. 118-120) = SHA-256 hex ; `newToken` (l. 122-124) = `randomBytes(32).toString("hex")` (64 caractères `[a-f0-9]`). Le format du jeton et l'empreinte stockée à la publication (l. 787, 796) et au renvoi (l. 2122-2124) sont cohérents avec `getOfferByToken`. **Conforme.**
- `getOfferByToken` est le point d'entrée unique de `byToken`, `decideOfferLineByToken`, `acceptOfferByToken`, `declineOfferByToken`, `requestOfferRevisionByToken` (l. 876, 966, 1140, 1160) et du routeur `commercial-flow-router.ts` l. 454, 488, 495, 502, 507. Les gardes ajoutées s'appliquent donc à tous ces chemins. **Conforme.**
- La garde `dossier.id !== offer.dossierId` (l. 856) ne peut être vraie en base réelle que si la requête `where(eq(commercialDossiers.id, offer.dossierId))` renvoie une autre ligne ; en base PostgreSQL avec `commercial_offers.dossier_id` référençant `commercial_dossiers.id` (`drizzle/schema.ts` l. 1422-1424), c'est une défense en profondeur. Même remarque pour `line.offerId !== offer.id` (l. 859) au regard de la clé étrangère `commercial_offer_lines.offer_id` (`drizzle/schema.ts` l. 1472-1474). Ces contrôles sont **inoffensifs** ; ils refusent un résultat incohérent plutôt que de le servir.
- **Point à signaler (B1, gravité faible, hors delta)** : `getOfferByToken` n'exclut que le statut `draft` (l. 852). Une offre `superseded`, `declined`, `expired` ou `accepted` reste retournée par `byToken` (lecture), tant que le jeton n'est pas expiré. Les mutations (`decideOfferLineByToken` l. 878-880, `acceptOfferByToken` l. 984-989, `declineOfferByToken` l. 1143-1145) vérifient ensuite le statut et refusent. La lecture expose donc le contenu d'une offre remplacée/refusée à qui détient le lien ; ce n'est pas une fuite vers un autre client, mais un comportement de lecture à confirmer (aucun test du delta ne le couvre). **Non modifié dans le delta.**
- **Point à signaler (B2, gravité faible, hors delta)** : une offre publiée dont l'envoi a échoué reste `status = "published"` avec un jeton en base (`publishOffer` l. 796 puis l. 821-824) mais le lien n'est renvoyé qu'à l'envoi réussi (l. 840-842). Le jeton est aléatoire sur 256 bits et n'est jamais exposé en cas d'échec ; pas de défaut démontré. La réécriture du jeton lors d'un `resendOffer` (l. 2122) invalide l'ancien lien, ce qui est le comportement attendu.
- **Point à signaler (B3, gravité faible, hors delta)** : `ownedOfferForCustomer` (l. 1059-1065, utilisé par `getOfferPdfForCustomer` et `acceptOfferForCustomer`) ne vérifie pas `dossier.id === offer.dossierId` après sa sélection. Il ne dispose que du résultat de la requête filtrée par id ; même remarque que B0 : défense en profondeur absente côté « compte », présente côté « jeton ». Non bloquant.

### Verdicts

**B1 — Jeton inconnu, format invalide, expiré, autre offre (`quote-pdf-81.test.ts` l. 528-576)**
- **Fichier/ligne** : `server/services/quote-pdf-81.test.ts` l. 528-576 ; `commercial-flow.ts` l. 847-861.
- **Scénario reproductible** : `getOfferByToken("not-a-token")` → null (avant lecture) ; `"a".repeat(63)` → null ; jeton inconnu (hash absent) → null ; jeton d'Alpha avec dossier de Bravo ou lignes de Bravo → null ; jeton expiré (`expiresAt = maintenant - 1000 ms`) → null. Test exécuté : passe (12/12 sur le fichier).
- **Gravité** : **Aucune (vérifié, simulé)**.
- **Réserve honnête** : dans ce test, la sélection simulée ne filtre pas par id ; les cas « jeton d'Alpha avec dossier de Bravo » et « lignes de Bravo » sont obtenus en forçant le `lookup` du mock. Ils démontrent la garde ajoutée (`dossier.id !== offer.dossierId`, `line.offerId !== offer.id`) et non un filtrage SQL réel. Le cas « jeton d'Alpha avec l'offre de Bravo en retour » est bien simulé (l. 556-558).
- **Simulation/appareil** : simulation (dépôt en mémoire). Aucune requête SQL réelle.

**B2 — Acceptation/refus par jeton invalide (`quote-pdf-81.test.ts` l. 578-594)**
- **Fichier/ligne** : `quote-pdf-81.test.ts` l. 578-594 ; `commercial-flow.ts` l. 965-967, 1139-1141.
- **Scénario reproductible** : `acceptOfferByToken({token:"e"*64, name:"Tiers Fictif"})` et `declineOfferByToken({token:"e"*64})` avec `lookup` vide → `{ok:false}` ; aucune commande créée ; l'offre reste `published`.
- **Gravité** : **Aucune (vérifié, simulé)**.

**B3 — `byToken` ne divulgue ni note interne ni données d'un autre client (`quote-pdf-81.test.ts` l. 596-618)**
- **Fichier/ligne** : `quote-pdf-81.test.ts` l. 596-618 ; routeur `commercial-flow-router.ts` l. 454-478 (champs exposés).
- **Scénario reproductible** : `caller.byToken({token: tokenA})` avec `lookup` de l'offre Alpha → la vue sérialisée ne contient ni l'e-mail de Bravo, ni `internalNote`, ni « note interne », ni le coût privé.
- **Gravité** : **Aucune (vérifié, simulé)**. Le routeur ne sélectionne que des champs publics (`offer`, `dossier`, `lines`), sans `internalNote` ni `pdfBase64`. Conforme par lecture.
- **Réserve** : le test sérialise la réponse du routeur ; il vérifie des chaînes interdites, pas la totalité du schéma. Un champ privé ajouté plus tard au routeur ne serait détecté que s'il contient l'une de ces chaînes.

**B4 — Le jeton d'un client n'ouvre jamais le dossier de l'autre (`quote-pdf-81.test.ts` l. 621-632)**
- **Fichier/ligne** : `quote-pdf-81.test.ts` l. 621-632 ; `commercial-flow.ts` l. 854-856.
- **Scénario reproductible** : `lookup = {offer:[alpha.offer], dossier:[bravo.dossier], offerLine: alpha.lines}` → `caller.byToken({token: tokenA})` rejette `NOT_FOUND`.
- **Gravité** : **Aucune (vérifié, simulé)**.

**B5 — Proformas : accès croisé et PDF réel (`quote-pdf-81.test.ts` l. 476-524)**
- **Fichier/ligne** : `quote-pdf-81.test.ts` l. 476-524 ; `commercial-flow.ts` l. 1128-1137 (`getProformaPdfForCustomer`).
- **Scénario reproductible** : `issueProforma` pour la commande d'Alpha produit `PF-2026-AAAAAA`, PDF sans note privée, contenant l'e-mail d'Alpha et pas celui de Bravo ; `getProformaPdfForCustomer` avec l'e-mail de Bravo → null ; avec l'e-mail d'Alpha → `{pdf, fileName:"PF-2026-AAAAAA.pdf"}` ; commande ou dossier absent → null.
- **Gravité** : **Aucune (vérifié, simulé)**.
- **Réserve** : la comparaison d'e-mail est une égalité après `trim().toLowerCase()` (l. 1135) ; un compte dont l'adresse diffère par la casse accède au document, ce qui est attendu. Le chemin « compte » passe par `customerEmail(ctx)` (`commercial-flow-router.ts` l. 509-512) ; une session sans e-mail obtient BAD_REQUEST.

**B6 — Alignement du jeton fictif dans `commercial-line-decisions.test.ts` (commit `1ae16474`)**
- **Fichier/ligne** : `server/services/commercial-line-decisions.test.ts` l. 93 ; `commercial-flow.ts` l. 852.
- **Scénario reproductible** : le fixture `offer.tokenHash` vaut désormais le SHA-256 de `token` (`"a".repeat(64)`), donc `getOfferByToken(token)` n'est plus refusé par la nouvelle garde `offer.tokenHash !== expectedHash`. Avant ce commit, la garde ajoutée en `d1e90da3` aurait fait échouer ces tests (`tokenHash: "h"`).
- **Gravité** : **Aucune (vérifié)** — correction de test cohérente ; test exécuté : 18/18.
- **Point d'attention** : ce test est le seul, avec `quote-pdf-81`, à couvrir `getOfferByToken` ; `commercial-flow-router.test.ts` mocke entièrement `getOfferByToken` (l. 15, 164, 184), il ne couvre pas les gardes ajoutées.

**B7 — Statuts non `draft` retournés par `getOfferByToken` (hors delta)**
- **Fichier/ligne** : `server/services/commercial-flow.ts` l. 852.
- **Scénario reproductible** : offre `status = "superseded"` (ou `declined`, `expired`, `accepted`) avec `tokenHash` valide et `tokenExpiresAt` futur → `getOfferByToken` renvoie `{offer, dossier, lines}` ; `byToken` répond 200 avec les montants de la ligne (`customerOfferAmounts`). Seule la mutation est refusée.
- **Gravité** : **Faible (constat, non modifié)** — pas de fuite vers un tiers, mais lecture possible d'une offre remplacée ou refusée par qui détient le lien. À décider hors lot AA.
- **Statut** : non introduit par le delta ; le delta resserre au contraire les contrôles.

**Verdict du bloc B : conforme sur le delta (simulé).** Les gardes ajoutées sont justes et couvertes par des tests qui passent. Trois réserves mineures hors delta (B1 statuts, B3 `ownedOfferForCustomer`, B6 couverture routeur) sont consignées sans être corrigées.

---

## 3. Bloc C — Choix de la boîte expéditrice (recette #83, lot K)

### Ce que le delta change
- `docs/recette-83.md` l. 64-87 : ajout de la section « Bascule après reconnexion (lot K) » décrivant `scripts/test_mail_identity_switch.py` et sa commande.
- Aucun changement de code dans `scripts/mail_bridge.py` ni dans `server/services/vds-mail.ts` dans ce delta (le script de test `scripts/test_mail_identity_switch.py` est antérieur, commit `f03aace6`).

### Analyse du code (lecture)
- `scripts/mail_bridge.py` : `ACCOUNTS = ("info", "contact")`, `DOMAIN = "@semelsavunma.com.tr"` (l. 31-32). `handle` refuse tout compte hors `ACCOUNTS` (l. 870-872). `submit` (l. 793-838) construit `From: SEMEL Savunma <account+DOMAIN>` (l. 810), `Message-ID` dérivé du nonce (l. 811), `In-Reply-To`/`References` si `thread` (l. 812-813), enveloppe `from_addr=account + DOMAIN` (l. 832) ; **aucun `Reply-To`** n'est posé. Le dossier Envoyés est lu par compte (`rows(db, account, "sent")`, l. 744-765) et les événements de log sont filtrés par `event[0] != account + DOMAIN` (l. 753).
- Le choix de la boîte est donc **entièrement porté par le paramètre `account` de la requête**, validé contre la liste fermée `ACCOUNTS`, et non par une session authentifiée dans le pont. En pratique, le pont est un service local (socket Unix privé, `scripts/mail_bridge.py` l. 862-880) appelé par un serveur authentifié ; l'isolation repose sur l'appelant. **Ce point n'est pas modifié par le delta et n'est pas testé ici.**

### Verdicts

**C1 — Bascule d'identité sur deux boîtes fictives (`scripts/test_mail_identity_switch.py` l. 87-165)**
- **Fichier/ligne** : `scripts/test_mail_identity_switch.py` l. 43-166 ; `scripts/mail_bridge.py` l. 793-838, 744-765.
- **Scénario reproductible** (exécuté : 1 test, OK, 10,7 s) :
  1. message reçu écrit à `contact@…` (fichier `.eml` local) ; `read` renvoie `from`, `reply_to`, `message_id` ;
  2. réponse depuis `contact` : `From` et `from_addr` = `contact@semelsavunma.com.tr`, `In-Reply-To` = Message-ID reçu, pas de `Reply-To` ;
  3. réponse depuis `info` : `From` et `from_addr` = `info@…`, `In-Reply-To` conservé, pas de `Reply-To`, `from` différent de l'ancien ;
  4. transfert depuis `info` vers un tiers fictif avec pièce PDF fictive : `from_addr` = `info@…`, pièce présente dans ce message et absente de l'ancien ;
  5. fermeture/réouverture de la base SQLite du pont ; Envoyés de `contact` = sa seule ligne (`to` = client), Envoyés de `info` = deux lignes (`to` = client et tiers), aucun identifiant commun ;
  6. pièce jointe retrouvée par `read` et `downloadAttachment` sur `info` (nom, taille, mime, octets) ; `downloadAttachment` depuis `contact` sur la ligne d'`info` → `FileNotFoundError` ;
  7. le message reçu reste dans la seule boîte `contact` (`inbox` de `info` vide).
- **Gravité** : **Aucune (vérifié, simulé)**. Le test passe.
- **Ce que ce test ne prouve pas** :
  - Il ne couvre **pas** le serveur (`server/services/vds-mail.ts`) ni le routeur de messagerie web. Le serveur n'a qu'une adresse d'expédition commerciale `contact@semelsavunma.com.tr` (`vds-mail.ts` l. 8, `commercial = "contact@…"`) et une automatique `no-reply@…` (l. 7) ; `prepareMail` force `From` à `commercial` si `m.sales`, sinon `automatic` (l. 23-25). Il n'existe donc, dans le code relu, **aucun chemin serveur qui expédie depuis `info@…`** ; la bascule « vers `info` » n'est démontrée que dans le pont simulé, pas dans les envois automatiques de l'application.
  - Le relais SMTP est un mock (`patch("mail_bridge.Relay")`, l. 59) : aucune enveloppe réelle, aucun en-tête `Received`, aucune remise réelle n'est observée.
  - Le « changement de compte » est une succession de deux appels avec `account` différent ; il n'existe pas de session ou de jeton par boîte dans le pont (voir ci-dessus). Un appelant qui enverrait `account="info"` agirait au nom d'`info` ; la garde est la liste fermée `ACCOUNTS` + l'accès au socket local, non testés ici.
- **Simulation/appareil** : simulation intégrale (SQLite local temporaire, relais mocké, boîtes fictives). **Aucun courriel réel n'a été envoyé** (conforme à la consigne).

**Verdict du bloc C : conforme (simulé) pour le pont.** Non démontré : l'expéditeur réel tel qu'il apparaît chez un destinataire, la remise SMTP réelle, l'absence de `Reply-To` au niveau du relais réel, et l'existence d'un chemin serveur vers `info@…`.

---

## 4. Bloc D — Inscription push (mobile Dart, #75)

### Ce que le delta change
- `mobile/lib/push_notifications.dart` :
  - l. 53-56 : `bind` garde la plateforme (`if (!Platform.isAndroid) return;`) puis délègue à `_bindAndroid` ;
  - l. 58-59 : nouveau `bindAndroidForTest` annoté `@visibleForTesting`, appelle `_bindAndroid` **sans** garde de plateforme ;
  - l. 61 : `_bindAndroid` contient le corps de l'ancien `bind` ;
  - l. 82, 86-87 : variable locale `registeredInSession` ; `onRegistered` ignore un FID déjà inscrit dans la session (`next == registeredInSession`), ce qui évite la double inscription ;
  - l. 118-120 : à la reconnexion, la réinscription du FID mémorisé n'a lieu que si `registeredInSession == null`.
- `mobile/test/fcm_session_75_test.dart` : nouveau fichier de 272 lignes (6 tests) avec doubles `_FakeCore`, `_FakeMessaging`, `_FakeApi`.
- `docs/recette-75.md` l. 69-72 : ajout de la commande du test et de la variante `SEMEL_APP_FLAVOR=client`.
- `docs/recette-75-fiche-releve.md` : fiche de relevé terrain vierge (148 lignes) — **aucun résultat d'appareil** (l. 9-11 : « fiche vierge… aucun résultat n'est déclaré »).

### Analyse du code (lecture)
- `_bindAndroid` : `_session = ++_session` (l. 62) ; garde `session != _session` après chaque `await` (l. 66, 74, 81, 113, 122). `unbind` incrémente `_session` (l. 225), vide `_api`, annule `_tokenSubscription`, remet `latestMessage` à null (l. 231), appelle `auth.unregisterPushDevice` avec le jeton courant (l. 233-240). **Conforme au cloisonnement décrit.**
- `_register` (l. 198-210) envoie `{'token': token, 'app': appAudience == 'client' ? 'client' : 'stock'}`. Le serveur (`routers.ts` l. 140-155) valide `app` et le rôle. **Conforme.**
- **Point D1 (moyen, défaut réel, non couvert par le test)** : `bindAndroidForTest` (l. 58-59) n'est pas seulement un crochet de test : il est **public** (annotation `@visibleForTesting` = avertissement d'analyse, pas d'accès) et court-circuite la garde `Platform.isAndroid`. En production, aucun code n'appelle `bindAndroidForTest` (vérifié : seuls `main.dart` l. 142, 176, 195 appellent `bind`, et l. 233 `unbind`), donc pas d'effet de bord actuel. Mais un appel accidentel sur iOS ferait tourner le parcours Firebase Android. **Gravité faible à moyenne (hygiène d'API)** ; le test « hors Android, bind n'inscrit rien » (l. 197-207) ne couvre que `bind`, pas `bindAndroidForTest`.
- **Point D2 (faible, hors delta, à connaître)** : `registerPushDevice` fait un `onConflictDoUpdate` sur `push_devices.token` (`server/db.ts` l. 2068-2080, index unique `push_devices_token_uq` `drizzle/schema.ts` l. 161). Un même FID inscrit par le compte A (`app:"stock"`) puis par le compte B (`app:"client"`) est **réaffecté à B** (ligne unique réécrite). C'est le comportement voulu pour un changement de compte sur le même appareil ; en contrepartie, un compte client non administrateur peut, en appelant `auth.registerPushDevice` avec un FID qu'il connaît, retirer l'appareil Stock d'un autre compte. Le FID n'est pas secret pour qui a l'appareil, mais cela n'est couvert par aucun test du delta. L'essai jetable A5 a confirmé que l'appel `client` est accepté après retrait du droit `stock` (mock). **Non démontré en base réelle.**
- **Point D3 (faible, hors delta)** : `_unregisteredSubscription ??=` (l. 92) n'est créé qu'une fois ; au changement de compte, il utilise `_api` courant (l. 93-102). Si un événement `onUnregistered` arrive après `unbind` et avant le nouveau `bind`, `_api` est null : l'appel serveur est sauté, `_token` est vidé et `push_fid` effacé si `_api` non nul (non fait ici). Comportement acceptable (pas de désinscription sous un autre compte), mais non testé par le fichier Dart (le double ne déclenche jamais `onUnregistered`).
- **Point D4 (constat de test)** : le double `_FakeApi.call` renvoie toujours `{'ok': true}` (l. 170) et n'implémente pas les règles serveur ; `clientPush.acknowledge` n'est jamais appelé dans les 6 tests (`_acks(api)` est toujours vide, vérifié par assertion). Le test « changement de compte : le second compte n'acquitte rien » (l. 244-259) vérifie donc une absence d'appel, pas un refus serveur.

### Verdicts

**D1 — Hors Android, `bind` n'inscrit rien (`fcm_session_75_test.dart` l. 197-207)**
- **Fichier/ligne** : `mobile/test/fcm_session_75_test.dart` l. 197-207 ; `mobile/lib/push_notifications.dart` l. 53-56.
- **Scénario reproductible** : sur le poste de test (Windows, `Platform.isAndroid == false`), `PushNotifications.bind(api)` → 0 demande de permission, 0 `register()`, aucune inscription ni acquittement, `latestMessage` null.
- **Gravité** : **Aucune (vérifié, simulé)**.
- **Simulation/appareil** : test exécuté sur le poste Windows (pas Android) ; la garde de plateforme est réelle, le reste est simulé.

**D2 — Permission refusée : aucun jeton ni FID mémorisé (l. 209-218)**
- **Fichier/ligne** : `fcm_session_75_test.dart` l. 209-218 ; `push_notifications.dart` l. 74-79.
- **Scénario reproductible** : `status = denied` → `bindAndroidForTest` → 1 demande de permission, 0 `register()`, aucune inscription, `push_fid` non écrit.
- **Gravité** : **Aucune (vérifié, simulé)**.

**D3 — FID mémorisé réinscrit quand Firebase ne le réémet pas (l. 220-231)**
- **Fichier/ligne** : `fcm_session_75_test.dart` l. 220-231 ; `push_notifications.dart` l. 116-121.
- **Scénario reproductible** : `emitOnRegister = false`, `push_fid = fid-appareil-test-0001` → `bindAndroidForTest` → 1 `register()`, 1 inscription `auth.registerPushDevice` avec `{'token': fid, 'app': 'stock'}` (ou `'client'` en saveur client), `push_fid` conservé.
- **Gravité** : **Aucune (vérifié, simulé)**. Test exécuté dans les deux saveurs : passe.
- **Réserve** : c'est ce cas qui garantit la reconnexion ; il est simulé, la réception réelle après reconnexion n'est pas mesurée (fiche de relevé vierge).

**D4 — `unbind` vide le message courant (l. 233-242)**
- **Fichier/ligne** : `fcm_session_75_test.dart` l. 233-242 ; `push_notifications.dart` l. 224-231.
- **Scénario reproductible** : message initial `message-1` → `bindAndroidForTest` → `latestMessage.messageId == "message-1"` ; `unbind` → `latestMessage == null`.
- **Gravité** : **Aucune (vérifié, simulé)**.

**D5 — Changement de compte : le second compte n'acquitte rien (l. 244-259)**
- **Fichier/ligne** : `fcm_session_75_test.dart` l. 244-259 ; `push_notifications.dart` l. 224-248.
- **Scénario reproductible** : compte 1 lié (1 inscription) → `unbind` → compte 2 lié (1 inscription sur le second, 1 désinscription sur le premier, aucune nouvelle inscription sur le premier, aucun acquittement sur le second, message courant null).
- **Gravité** : **Aucune (vérifié, simulé)**.
- **Réserve** : le double `_FakeMessaging.onRegistered` n'émet qu'à `register()` ; le cas « même FID réémis à la seconde session » n'est pas testé (voir D3, le chemin `remembered` est testé séparément).

**D6 — `unbind` après inscription retire le FID côté serveur (l. 261-271)**
- **Fichier/ligne** : `fcm_session_75_test.dart` l. 261-271 ; `push_notifications.dart` l. 233-240.
- **Scénario reproductible** : 1 inscription → `unbind` → `auth.unregisterPushDevice` avec `{'token': fid}`, `FirebaseMessaging.unregister()` non appelé (0), aucun acquittement.
- **Gravité** : **Aucune (vérifié, simulé)**.

**D7 — Double inscription évitée (delta `df0da557`)**
- **Fichier/ligne** : `push_notifications.dart` l. 82, 86-87, 118-120.
- **Scénario reproductible** : `register()` déclenche `onRegistered(fid)` → `registeredInSession = fid`, une inscription ; puis le FID mémorisé est relu → `registeredInSession != null`, donc pas de seconde inscription. Vérifié par le test D3 (une seule inscription) et le commentaire du commit.
- **Gravité** : **Aucune**. Le test exécuté passe.

**D8 — `bindAndroidForTest` public et sans garde de plateforme**
- **Fichier/ligne** : `mobile/lib/push_notifications.dart` l. 58-59.
- **Scénario reproductible** : sur iOS, un appel `PushNotifications.bindAndroidForTest(api)` exécuterait `_bindAndroid` (Firebase, permission, inscription `auth.registerPushDevice`) sans la garde `Platform.isAndroid`. Aucun appelant en production aujourd'hui.
- **Gravité** : **Faible** (surface d'API de test non cloisonnée). Aucun test ne vérifie que `bindAndroidForTest` reste réservé au test.
- **Statut** : introduit par le delta `df0da557`.

**Verdict du bloc D : conforme (simulé) pour le cloisonnement Dart ; un point d'hygiène D8.** **Tout ce qui touche l'appareil réel est non démontré** : réception réelle FCM, premier plan, arrière-plan, application fermée, délais, comportement iOS. La fiche `docs/recette-75-fiche-releve.md` est vierge et le dit.

---

## 5. Synthèse des verdicts

| Bloc | Verdict | Gravité | Simulation / appareil |
|---|---|---|---|
| A — Droits après révocation | Conforme (simulé) | Aucune | Simulation (session mockée, aucune base réelle) |
| B — Association client/offre/ligne | Conforme sur le delta (simulé) | Aucune sur le delta ; réserves faibles hors delta (B7 statuts, B6 couverture routeur) | Simulation (dépôt en mémoire) |
| C — Boîte expéditrice | Conforme pour le pont (simulé) | Aucune ; périmètre limité au pont, aucun chemin serveur vers `info@…` | Simulation (SQLite local, relais mocké) |
| D — Inscription push | Conforme (simulé), point D8 | Faible (D8, D2 hors delta) | Simulation Dart (poste Windows) ; appareil réel non démontré |

Aucun défaut **bloquant (P0)** n'a été trouvé dans le delta relu. Les points signalés (D8, D2, B7, B1/B3/B6) sont hors périmètre du delta ou d'hygiène ; ils ne sont **pas corrigés** sur cette branche, conformément à la consigne.

---

## 6. Points non démontrés (à ne pas présenter comme acquis)

1. **Base réelle** : aucune requête PostgreSQL réelle (relecture de `users.role` après révocation, suppression effective de `inventory_access`, unicité de `push_devices.token` lors d'une réaffectation de FID). Tous les tests de droits et de devis utilisent des doubles.
2. **Appareil Android réel** : aucune mesure de réception FCM, aucun essai premier plan/arrière-plan/fermé, aucun relevé d'horodatage sur deux appareils. La fiche `docs/recette-75-fiche-releve.md` est vierge.
3. **iOS** : la garde `Platform.isAndroid` n'est vérifiée que sur le poste Windows (où elle est fausse) ; le comportement iOS réel n'est pas exercé.
4. **SMTP réel / destinataire** : l'expéditeur `contact@…` vs `info@…` n'est observé que dans un en-tête construit par le pont et remis à un relais **mocké** ; aucun courriel n'a été remis, aucun en-tête `Received`/SPF/DKIM n'a été observé.
5. **Chemin serveur vers `info@…`** : le code relu (`server/services/vds-mail.ts` l. 7-8, 23-25) n'expédie qu'en `contact@…` (commercial) ou `no-reply@…` (automatique). La bascule d'identité n'est démontrée que dans le pont simulé ; l'usage réel de la boîte `info` par le serveur n'est pas démontré.
6. **Authentification du pont** : le pont choisit la boîte sur le paramètre `account` validé par `ACCOUNTS` ; l'isolation réelle dépend de l'appelant (socket Unix privé). Non exercé ici.
7. **Routeur tRPC par jeton** : `commercial-flow-router.test.ts` mocke `getOfferByToken` ; les gardes ajoutées ne sont couvertes que par `quote-pdf-81.test.ts` et `commercial-line-decisions.test.ts` (dépôt en mémoire, filtrage simulé).
8. **Suite complète** : aucun `vitest run` global ni `tsc --noEmit` n'a été lancé (hors périmètre ciblé, et certaines suites demandent une base réelle). Seuls les 8 fichiers de test ciblés et le test Dart ont été exécutés.

---

## 7. Livrable et commit

- **Fichier écrit** : `docs/revue-AA-274.md` (ce rapport), seul fichier ajouté.
- **Aucun autre fichier suivi n'a été modifié** : `git status` après les tests montre uniquement ce rapport (les deux fichiers ré-extraits depuis l'index de `1ae16474` sont inchangés par rapport à la révision et n'apparaissent pas).
- **Commit local** : voir le hash rapporté dans la réponse finale (commit limité à `docs/revue-AA-274.md`), branche `qa/30-aa-revue-274`, sans fusion ni déploiement.
- **Tests et résultats** : voir le tableau du § 0 (125 assertions Node ciblées passées, 1 test Python OK, 6/6 Dart passés deux fois).

---

## 8. Rejeu demandé — état au 30 décembre 2026

Rejeu du lot AA demandé après le commit `8be7bc10` du rapport. Contrôles effectués **sans réseau, sans fusion, sans nouveau test** :

| Contrôle | Résultat |
|---|---|
| `git rev-parse HEAD` sur `qa/30-aa-revue-274` | `8be7bc10` (rapport AA), parent `1ae16474` |
| `git ls-remote origin refs/pull/274/head` | `1ae16474b77b8155e94ca09461b991b36c9f1121` — **identique** à la tête déjà relue |
| `git ls-remote origin refs/pull/274/merge` | `e287815e1c572e74e162ac096a8ca7411b0b0e27` (commit de fusion synthétique GitHub de la PR 274, pas un contenu nouveau) |
| `git ls-remote origin refs/heads/qa/30-aa-revue-274` | `1ae16474b77b8155e94ca09461b991b36c9f1121` — **aucun nouveau commit** sur la branche de revue |
| `origin/main` | `2e3e1258` (PR #275) ; `1ae16474` **n'est pas** ancêtre de `origin/main` (`git merge-base --is-ancestor` échoue) — la PR 274 n'est pas fusionnée |
| `git status --short` | propre ; aucun fichier modifié depuis le commit du rapport |
| Autres refs | aucune ref ne porte la PR 274 au-delà de `1ae16474` (`git ls-remote origin` filtré sur `274`) |

**Conclusion du rejeu : il n'y a pas de nouveau delta à relire.** Le delta `1e369054..1ae16474` reste l'objet de cette revue ; les verdicts des § 1 à § 4 et les réserves du § 6 sont inchangés. Le prochain delta sera identifiable quand `refs/pull/274/head` (ou `qa/30-aa-revue-274`) passera à un hash autre que `1ae16474` ; commandes de contrôle :

~~~sh
git ls-remote origin refs/pull/274/head
git log --oneline 1ae16474..<nouveau-hash> | cat
~~~

Aucun test n'a été relancé lors de ce rejeu (aucun fichier n'a changé ; les résultats du § 0 restent ceux de la tête `1ae16474`).
