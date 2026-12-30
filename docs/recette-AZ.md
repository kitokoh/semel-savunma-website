# Recette AZ — Journal des accès (#181, P1)

Branche : `qa/30-az-acces-journal` — dossier `D:/Codex-Semel/30-az-acces-journal`.
Base de départ : `cfa5231e` (Route client decisions through the displayed offer revision…).
Périmètre de ce lot : `server/user-activity.ts`, `server/user-activity.test.ts`,
`server/user-activity-db.test.ts`, `server/routers.test.ts` (garde d'IP) et ce document.
Aucune migration, aucun changement du SDK, aucune dépendance réinstallée, aucun push,
aucune fusion, aucun déploiement, aucun envoi réel, aucun secret, aucun accès à la
production. Toutes les identités (UUID, e-mails `*.invalid`) et toutes les adresses
(`198.51.100.7`, `203.0.113.8`, `203.0.113.9`, `192.0.2.2`, `192.0.2.99`, `2001:db8::1/2`)
sont fictives (plages de documentation RFC 5737 / RFC 3849) et la base est simulée.

## 1. Exigences vérifiées

| Exigence | Preuve | Statut |
| --- | --- | --- |
| Pagination sur dates identiques : ordre `(created_at desc, id desc)`, curseur `(date, id)`, aucun saut ni doublon | `user-activity-db.test.ts` (curseur comparé au couple, ancre liée une seule fois, sous-requête bornée à `limit 1`), `user-activity.test.ts` (trois événements à la même seconde parcourus page par page) | Prouvé par double SQL |
| Usurpation d'IP par en-tête ignorée : `x-forwarded-for` n'est retenu que si le pair socket est exactement le proxy configuré | `routers.test.ts` (table de 11 cas + IPv6), `user-activity.test.ts`/`privacy-consent-y.test.ts` (`normalizeActivityIp`) | Prouvé par double |
| Rôles non admin refusés : anonyme `UNAUTHORIZED`, `user`, `super_admin`, admin ordinaire sur un autre compte `FORBIDDEN`, aucune lecture | `user-activity.test.ts`, `privacy-consent-y.test.ts` §4 | Prouvé |
| Consentement retiré : la dernière valeur l'emporte, preuve expirée ou ancienne version = plus de consentement, audience push vide → `ineligible`, aucun envoi | `privacy-consent-y.test.ts` §1 et §2 (17 tests) | Prouvé par fixtures |
| Purge limitée aux entrées expirées : `delete` sur `entity = 'auth'` et `created_at < seuil` (90 j), aucune autre condition, aucune autre entité | `user-activity-db.test.ts` (deux conditions jointes par `and`, pas de `or`, pas de `in (`), `login-security-retention.test.ts` | Prouvé par double SQL |
| Rétention : aucune lecture au-delà de 90 jours, seuil lié à la page et au curseur | `user-activity-db.test.ts` (seuil lié deux fois, entité `auth` deux fois) | Prouvé par double SQL |

## 2. Écarts constatés et corrections

| # | Écart | Décision |
| --- | --- | --- |
| 1 | `server/user-activity.ts` : rien à corriger. Le plafond `limit ≤ 200` est cohérent avec la marge `limit + 1` et le `Math.min(…, 201)` de `listUserActivity` ; le curseur est un UUID validé avant toute lecture. | Aucune modification du code de production. |
| 2 | `server/routers.test.ts` : la garde d'IP n'était testée que sur 4 cas, sans le pair loopback, le pair non configuré, la valeur configurée inutilisable ni le cas où le client forge `x-forwarded-for` depuis une autre adresse. | 2 tests ajoutés : table de 11 cas + IPv6, et écriture réelle de `auth.login` (IP `null` depuis un pair non fiable, IP retenue depuis le proxy configuré). |
| 3 | `server/user-activity.test.ts` : pas de test de pagination sur dates identiques, pas de test du rôle `super_admin` (non admin) ni du client avec son propre identifiant en filtre, pas de test du curseur invalide après une page valide. | 2 tests ajoutés + 4 assertions de refus dans le test existant. |
| 4 | `server/user-activity-db.test.ts` : un seul test, qui ne vérifiait ni le couple `(date, id)` du curseur avec des dates identiques, ni la purge (entité et seuil), ni la borne 201, ni le filtrage des événements inconnus. | 6 tests ajoutés (7 au total) sur SQL et paramètres liés capturés par le pilote simulé. |

## 3. Fichiers modifiés

- `server/routers.test.ts` — garde d'IP (usurpation par en-tête), compte fictif unique renvoyé par le fournisseur d'authentification simulé.
- `server/user-activity.test.ts` — refus des rôles non admin, pagination sur dates identiques, curseur borné à la période.
- `server/user-activity-db.test.ts` — curseur `(date, id)`, portée du curseur, borne 201, mappage des événements, purge et rétention.
- `docs/recette-AZ.md` — ce document.

Aucun fichier de production modifié : `server/user-activity.ts` et `server/db.ts` sont restés tels quels après vérification.

## 4. Commandes exécutées et résultats

```bash
# depuis D:/Codex-Semel/30-az-acces-journal, dépendances partagées (non réinstallées)
./node_modules/.bin/vitest run server/user-activity.test.ts \
  server/user-activity-db.test.ts server/privacy-consent-y.test.ts \
  server/routers.test.ts shared/userActivity.test.ts \
  server/login-security-audit.test.ts server/login-security-retention.test.ts
# Test Files  7 passed (7)
#      Tests  119 passed (119)

./node_modules/.bin/vitest run server/user-activity.test.ts
# Tests  8 passed (8)
./node_modules/.bin/vitest run server/user-activity-db.test.ts
# Tests  7 passed (7)
./node_modules/.bin/vitest run server/privacy-consent-y.test.ts
# Tests  17 passed (17)
./node_modules/.bin/vitest run server/routers.test.ts
# Tests  77 passed (77)
./node_modules/.bin/vitest run shared/userActivity.test.ts
# Tests  3 passed (3)

./node_modules/.bin/tsc --noEmit
# aucune sortie (0 erreur)
```

## 5. Rejeu sur la base PostgreSQL locale (complément)

Après le commit `68225220`, la suite #181 a été rejouée contre la base PostgreSQL 17.12
locale du poste (`messavunma-db`, `127.0.0.1:5433`, schéma déjà migré), via le module
`server/_core/db` réel (`DB_DRIVER=tcp`) et des lignes fictives `@fixture.invalid`,
supprimées après chaque essai. Aucune donnée de production n'a été lue ni écrite, aucune
migration n'a été appliquée.

| Vérification réelle | Résultat |
| --- | --- |
| Curseur `(created_at, id)` sur trois événements à la même seconde | page 1 : `…3333`, `…2222` ; curseur `…2222` ; page 2 : `…1111` ; `nextCursor: null` — aucun saut, aucun doublon |
| Ancre d'un autre compte, ou hors période demandée | page vide (0 ligne), la sous-requête ne trouve pas l'ancre |
| Rétention 90 jours | l'entrée `auth` de 2026-01-01 est invisible à la lecture |
| Purge `recordUserActivity` | l'entrée `auth` expirée est supprimée ; l'entrée `auth` récente et l'entrée `product` ancienne restent |
| Rôles refusés | anonyme `UNAUTHORIZED`, client, `super_admin` en rôle `user`, admin ordinaire sur un autre compte `FORBIDDEN` |
| `login_security_events` | écriture (`password`, `Chrome`, `trustedIp: null`), lecture super-admin, refus des autres rôles |
| Expiration migrée 0125 | un événement inséré à `now() - 31 jours` est supprimé par le trigger `AFTER INSERT`, l'événement récent reste |

Résidu laissé dans la base locale de développement : une ligne fictive dans
`login_security_events` (`user_id = cccccccc-cccc-4ccc-8ccc-cccccccccccc`, créée le
2026-12-30). Elle est immuable pendant 30 jours (trigger 0125) et sera purgée par
`expire_login_security_events()` à l'échéance ; aucune suppression n'a été forcée.

## 6. Rejeu sur une base de test dédiée (`az_181_test`)

Pour ne pas toucher la base de développement partagée, une base dédiée
`az_181_test` a été créée sur le même serveur local (`127.0.0.1:5433`), son
schéma monté par les **139 migrations** du dépôt (`readMigrationFiles` +
`client.query`), puis la suite #181 y a été rejouée par `server/_core/db` réel.

| Vérification réelle (base dédiée) | Résultat |
| --- | --- |
| Schéma | 139 migrations appliquées, 0 échec ; 79 tables ; `audit_log` avec ses 9 colonnes ; `login_security_events` et `expire_login_security_events()` présentes |
| Curseur sur trois événements à la même seconde | page 1 `…3333`, `…2222` ; curseur `…2222` ; page 2 `…1111` ; `nextCursor: null` |
| Ancre d'un autre compte | page vide |
| Rétention 90 jours | l'entrée `auth` du 2026-01-01 reste invisible à la lecture |
| Purge `recordUserActivity` | l'entrée `auth` expirée est supprimée ; l'entrée `auth` récente et l'entrée `product` ancienne restent |
| Journal de sécurité | écriture (`password`, `Chrome`, `trustedIp: null`), lecture super-admin, refus des autres rôles |
| Expiration migrée 0125 | l'événement inséré à `now() - 31 jours` est supprimé par le trigger, l'événement récent reste ; la suppression directe d'un événement récent est refusée (`Security events are immutable during retention`) |

La base `az_181_test` a été supprimée après le rejeu (`dropdb`) ; la base de
développement partagée n'a pas été modifiée par ce second passage.

## 7. Limites et blocages

- **Preuves par doubles pour l'essentiel**, complétées par le rejeu réel ci-dessus : pas de
  proxy réel, pas de journal de production. Les preuves par double portent sur le SQL rendu
  par Drizzle et sur des fixtures.
- **Pagination sur dates identiques** : le tri et le curseur sont prouvés côté SQL, et le
  parcours page par page a été rejoué sur PostgreSQL réel avec trois événements de même
  horodatage.
- **Purge** : la borne temporelle vient de l'horloge de l'application (`Date.now()` moins
  90 jours), pas de l'horloge PostgreSQL ; la purge des événements de sécurité
  (`login_security_events`) passe par la fonction migrée 0125, vérifiée par son trigger.
- **En-tête `x-forwarded-for`** : la garde suppose `SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER`
  configuré sur le pair exact du proxy ; par défaut l'IP reste `null`. Comportement prouvé
  par double, pas sur un proxy réel.
- **Hors périmètre** : consentement cookie (site) et consentement marketing push (#141) sont
  deux mécanismes distincts ; aucune lecture réelle, aucun envoi réel, aucune modification
  de migration ou de SDK.
- Aucun outil ne manquait ; les dépendances partagées (`node_modules`) étaient déjà
  présentes et n'ont pas été réinstallées.
