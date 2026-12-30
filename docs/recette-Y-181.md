# Recette Y — Consentement et journal des connexions (#181, P1)

Branche : `qa/30-y-confidentialite` — dossier `D:/Codex-Semel/30-y-confidentialite`.
Base de départ : `1e369054` (revue #271).
Livrables de ce lot : `server/privacy-consent-y.test.ts` et ce document, rien d'autre.
Aucun push, aucune fusion, aucun déploiement, aucun envoi réel, aucune lecture
de journal réel, aucun secret. Toutes les identités (UUID, adresses e-mail,
IP `198.51.100.7` / `203.0.113.9` / `192.0.2.2` / `192.0.2.3`) sont fictives
(plages de documentation RFC 5737) et la base est simulée.

## 1. Périmètre vérifié

| Exigence | Où c'est prouvé |
| --- | --- |
| Refus du consentement : preuve valide, aucun choix facultatif accordé | `privacy-consent-y.test.ts` §1 |
| Retrait du consentement : la dernière valeur l'emporte, le choix précédent est écrasé | §1 |
| Preuve expirée (> 180 jours), version antérieure, valeurs malformées : plus de consentement | §1 |
| Mesure d'audience externe coupée sans consentement comme avec consentement ; aucun script, aucun cookie de session effacé | §1 |
| Consentement marketing push : explicite, lié au compte connecté, révocable | §2 |
| Après retrait : la file d'envoi réinterroge l'audience, n'envoie à aucun appareil, marque `ineligible` | §2 |
| Journal de sécurité `login_security_events` : séparé du journal d'audit générique | §2, §3 |
| Journal de sécurité réservé au super-admin relu à chaque appel (révocation immédiate) | §3 |
| Journal de sécurité : colonnes autorisées uniquement, un compte, fenêtre 30 jours bornée, pagination 50 | §3 |
| Aucun jeton, aucune famille de navigateur libre, aucune chaîne d'IP forgée dans l'écriture | §3 |
| Journal d'activité `audit_log` (entité `auth`) : rôles autorisés, portée par compte, aucun champ inconnu | §4 |

## 2. Ce qui existe dans le dépôt (état statique)

| Fichier | Rôle |
| --- | --- |
| `client/src/lib/cookieConsent.ts` | Preuve de consentement v3 : version, deux choix, date ; 180 jours max. |
| `client/src/components/CookieConsent.tsx` | Bandeau, « Tout refuser sauf nécessaire », réouverture, `updateAudienceMeasurement`. |
| `client/src/components/audienceMeasurement.ts` | Mesure externe désactivée en dur ; seuls les cookies `_ga*` hérités sont effacés. |
| `server/client-push.ts` / `server/client-push-storage.ts` | Consentement commercial #141 (`marketing_consent`), audience super-admin, file d'envoi. |
| `server/login-security-audit.ts` | Écriture et lecture de `login_security_events` (super-admin seulement). |
| `server/login-security-retention.ts` | Purge des événements > 30 jours par la fonction migrée 0125. |
| `server/user-activity.ts` + `server/db.ts` | Journal d'activité `audit_log` entité `auth` (admin : soi ; super-admin : tous). |
| `server/routers.ts` | Câblage : `admin.loginSecurityAudit`, `userActivity`, `clientPush`. |
| `drizzle/migrations/0125_login_security_events.sql` | Table, index, trigger d'immuabilité, fonction d'expiration. |
| `docs/security/login-audit.md` | Périmètre documenté du journal de sécurité (lot partiel #181). |

## 3. Refus et retrait du consentement

- **Refus** (`save(false, false)`) : `createConsent` produit `{ version: 3,
  analytics: false, marketing: false, savedAt }`. C'est une preuve valide, mais
  `analytics` et `marketing` valent `false` : `parseConsent` la relit telle
  quelle et `updateAudienceMeasurement(false, …)` ne déclenche rien.
- **Retrait** : le cookie est réécrit sur le même nom `semel_cookie_consent`
  avec une date plus récente ; `readConsentFromCookie` ne garde que la dernière
  valeur. Une acceptation antérieure ne survit donc pas au retrait.
- **Expiration / ancienne version** : `savedAt + 180 j` dépassé ou
  `version !== 3` → `parseConsent` renvoie `null`, ce qui équivaut à l'absence
  de consentement (la notice réapparaît).
- **Aucun événement facultatif ne part** : le seul point d'entrée de mesure
  externe (`updateAudienceMeasurement`) force `ga-disable-…` et ne crée ni
  script, ni `dataLayer`, ni appel réseau. Les cookies de session et de
  préférence ne sont jamais effacés ; seuls `_ga` et `_ga_*` le sont.
- **Push marketing** : `clientPush.setMarketingConsent` écrit toujours pour
  `ctx.user.id` (le compte connecté), jamais pour un identifiant fourni par le
  client. `audience()` filtre sur `enabled`, `marketing_consent` et
  `app = 'client'`. Après retrait, la file (`runPushQueue` → `deliver`)
  retrouve une audience vide → `ineligible`, `sendPushToUser` non appelé.

## 4. Séparation des journaux

Deux journaux distincts, deux tables, deux finalités :

| Journal | Table | Écrit par | Lu par |
| --- | --- | --- | --- |
| Sécurité des connexions | `login_security_events` | `recordPasswordLogin` (mot de passe uniquement) | `admin.loginSecurityAudit.list` — super-admin seul |
| Activité de compte | `audit_log` (`entity = 'auth'`) | `recordUserActivity` (login, logout, mot de passe, rôle) | `userActivity.journal` — admin (soi) / super-admin (tous) |

- `listAudit()` (journal d'audit générique) exclut explicitement l'entité
  `auth` : les événements d'authentification ne remontent pas dans l'écran
  d'audit général.
- `login_security_events` n'est jamais lue par `listAudit` ni écrite par
  `recordUserActivity` : les deux tables ne se croisent pas.
- La migration 0125 ne touche pas `audit_log` ; elle pose une table dédiée, un
  trigger d'immuabilité (UPDATE interdit, DELETE seulement au-delà de 30 jours)
  et `expire_login_security_events()`.

## 5. Rôles autorisés et portée

- **`login_security_events`** : `superAdminProcedure` (rôle `admin` **et**
  `ctx.user.id === SUPER_ADMIN_ID`). Vérifié à chaque appel : une session
  rétrogradée en `user`, ou un `SUPER_ADMIN_ID` changé, entraîne `FORBIDDEN`
  sans aucune lecture (`db.select` non appelé). Anonyme → `UNAUTHORIZED` ;
  client ou admin ordinaire → `FORBIDDEN`.
- **`audit_log` entité `auth`** : `adminProcedure`. L'admin ordinaire ne lit
  que ses propres événements (`scope: "self"`, filtre `actor_id = son id`,
  jamais l'identifiant d'un autre compte) ; le super-admin lit tous les comptes
  et peut filtrer par utilisateur et par événement. Les entrées d'entrée
  (`z.strictObject`) refusent tout champ inconnu : un chemin de page ou un jeton
  (`path`, `token`) est rejeté avant toute requête.

## 6. Minimisation : ni jeton ni contenu de message

- **Écriture du journal de sécurité** : les clés écrites sont exactement
  `userId`, `method`, `agentFamily`, `trustedIp`. `agentFamily` est ramené à un
  vocabulaire fermé (`Firefox`, `Edge`, `Chrome`, `Safari`, `Other`) ; un
  User-Agent long ou porteur d'un jeton synthétique (`Bearer eyJ…`) tombe en
  `Other`. `trustedIp` n'est rempli que si le pair socket est exactement le
  proxy configuré (`SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER`) et que l'en-tête
  `x-forwarded-for` contient une seule IP valide ; sinon `null`. Aucun
  User-Agent brut, aucun jeton, aucun mot de passe, aucun contenu libre.
- **Échec d'écriture** : `recordPasswordLogin` avale l'erreur et n'émet que
  l'avertissement fixe `login.security.audit unavailable`, sans valeur liée ni
  détail SQL.
- **Lecture** : la sélection est limitée aux cinq colonnes (`id`, `occurredAt`,
  `method`, `agentFamily`, `trustedIp`) ; pas de colonne libre, pas de
  `before/after`, pas de contenu de message.
- **Journal d'activité** : `after` ne contient que `{ ip }`, et l'IP est
  normalisée (`normalizeActivityIp`) — une valeur non-IP comme un jeton est
  rejetée (`null`).
- **Contenu de message** : aucun des deux journaux ne reçoit le corps d'un
  message ou d'une notification ; le contenu push vit dans `push_dispatches`,
  hors journal, et `devices()` n'expose que des compteurs agrégés.

## 7. Commandes exécutées et résultats

```bash
npx vitest run server/privacy-consent-y.test.ts
# Test Files  1 passed (1)
#      Tests  17 passed (17)   (≈ 1,4 s)

npx vitest run server/privacy-consent-y.test.ts \
  server/login-security-audit.test.ts server/login-security-http.test.ts \
  server/user-activity.test.ts server/client-push.test.ts \
  shared/userActivity.test.ts client/src/lib/cookieConsent.test.ts \
  client/src/components/audienceMeasurement.test.ts
# Test Files  8 passed (8)
#      Tests  64 passed (64)   (≈ 19,8 s)

npx tsc --noEmit
# aucune sortie (0 erreur), y compris server/privacy-consent-y.test.ts
```

Note d'outillage : `node_modules` était absent au départ ; `npm install
--no-audit --no-fund` a été lancé pour pouvoir exécuter vitest et tsc. Aucun
fichier suivi n'a été modifié par l'installation.

## 8. Limites et blocages

- **Revue statique et fixtures uniquement.** Aucune base PostgreSQL réelle,
  aucun navigateur réel, aucun journal de production n'a été lu ou écrit.
  Les preuves portent sur le code et sur des doubles de la couche base.
- **OAuth non journalisé** (déjà documenté dans `docs/security/login-audit.md`) :
  `recordPasswordLogin` n'est appelé que sur `auth.login` mot de passe. Le
  callback OAuth reste hors périmètre et exigerait un hook `_core` interdit
  ici. #181 ne peut donc pas être déclaré clos sur la seule base de cette recette.
- **Non vérifié sur cet environnement** : les quatre profils réels, l'identité
  du titulaire super-admin, les en-têtes au niveau du proxy de production, le
  worker de purge, le rendu réel du bandeau et du focus clavier (RTL inclus).
- **Portée du consentement** : le consentement cookie (site) et le consentement
  marketing push (#141, compte) sont deux mécanismes distincts ; aucun ne
  couvre l'autre, et le lot n'introduit pas de lien entre eux.
- **Frontière proxy** : la résolution d'IP n'est retenue que si le pair socket
  correspond exactement au proxy configuré ; par défaut `trustedIp` reste `null`.
  Ce comportement est prouvé par double, pas sur un proxy réel.
- Aucun outil ne manquait pour cette revue ; les tests ont pu être exécutés en
  local après installation des dépendances.
