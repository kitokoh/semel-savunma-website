# Recette finale — SEMEL · AZ · Droits et journal des accès (#128, #181) + volet #84 / #196

- Dépôt : `D:/Codex-Semel/reprise-181-journal`
- Branche locale : `qa/30-review-181-db`
- Base vérifiée : `0c1a62c29f0784fd88a6a1a71e3933fb5114dc86` (aucune réinitialisation, aucun push)
- Commit ajouté par cette passe : `5f1d8b60` — `test(activity): profils, proxy de confiance et rétention du journal (#128, #181)`
- Aucun changement de rôle en production, aucune donnée réelle, aucun envoi, aucun déploiement.

Toutes les identités, adresses et IP du présent document sont **fictives** (plages de
documentation RFC 5737 / RFC 3849 et adresses `.invalid`).

## 1. Matrice autorisé / refusé (écrans et API)

Profils testés : `superAdmin` (`users.role = admin` + identifiant titulaire
`SUPER_ADMIN_ID`), `admin` (`users.role = admin`), `client` (`users.role = user`),
`operator` (`users.role = user` + rôle magasin `operator`). Le rôle `super_admin`
n'existe pas en base : un compte qui le porterait est refusé comme un client.

| Procédure / écran | superAdmin | admin | client | operator | anonyme |
|---|---|---|---|---|---|
| `userActivity.journal` sans filtre | autorisé (tous comptes) | autorisé, **portée = son propre compte** | refusé `FORBIDDEN` | refusé `FORBIDDEN` | `UNAUTHORIZED` |
| `userActivity.journal({ userId: autre })` | autorisé | refusé `FORBIDDEN` | refusé | refusé | `UNAUTHORIZED` |
| `userActivity.journal({ viewerId: autre })` | refusé `FORBIDDEN` | refusé `FORBIDDEN` | refusé | refusé | `UNAUTHORIZED` |
| `loginSecurityAudit.list` (journal de sécurité) | autorisé | refusé `FORBIDDEN` | refusé | refusé | `UNAUTHORIZED` |
| Écran `AdminUserActivity.tsx` (onglet « Activité ») | affiché | affiché, limité à son compte | non monté | non monté | non monté |
| Écran « Connexions » (journal de sécurité) | affiché | masqué | masqué | masqué | masqué |
| `inventory.*` (écriture) | autorisé | autorisé | refusé | autorisé | `UNAUTHORIZED` |
| `inventory.access` | autorisé | autorisé | refusé | refusé | `UNAUTHORIZED` |

Preuves : `server/user-activity-profiles.test.ts` (10 tests), `server/droits-roles.test.ts`,
`server/role-boundaries-ap.test.ts`, `client/src/pages/admin/AdminUserActivity.test.tsx`.

### Titulaire, révocation, changement de compte

| Scénario | Attendu | Résultat |
|---|---|---|
| Configuration du titulaire lue à chaque appel, sans cache | `SUPER_ADMIN_ID` modifié → l'ancien titulaire perd l'accès sans changement de rôle, le nouveau l'obtient | conforme (`user-activity-profiles.test.ts`, « holder loses the security journal as soon as the configured id changes ») |
| `SUPER_ADMIN_ID` absent ou non-UUID | aucun titulaire, journal de sécurité inaccessible | conforme |
| Changement de compte (nouvelle session) | la réponse porte la sélection demandée (`viewerId`, `userId`, `event`, `limit`) ; une page lue sous un autre compte ne peut pas être réservie | conforme |
| Rôle retiré en cours de session | le rôle est relu à chaque appel (`inventoryRoleForUser`) : l'accès est coupé immédiatement | conforme (`droits-roles.test.ts`, « relit le rôle à chaque appel ») |
| Pagination par curseur | `afterId` doit être un UUID ; un identifiant étranger est refusé avant toute lecture ; le curseur reste dans la portée du compte | conforme |
| Période | `from` / `before` ISO validés ; période inversée ou date nue → `BAD_REQUEST` avant lecture ; la borne de rétention (90 j) reste appliquée en plus de la période demandée | conforme (`activity-proxy-retention-az.test.ts`) |
| Rétention | purge des événements `auth` de plus de 90 jours à l'écriture, lecture bornée à 90 jours, seuil exact vérifié (J-90) | conforme |

## 2. Origine de l'IP et informations de connexion demandées

| Contrôle | Attendu | Résultat |
|---|---|---|
| En-tête `x-forwarded-for` d'un pair non configuré | ignoré, `ip = null` | conforme |
| Pair = proxy configuré (`SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER`) | adresse unique retenue | conforme |
| Liste de proxys (`a, b`) | refusée (une seule adresse) | conforme |
| Pair loopback (`127.0.0.1`, `::1`) | jamais accepté comme proxy | conforme |
| Configuration invalide (`not-an-ip`, vide) | aucun enregistrement d'IP | conforme |
| Adresse malformée (`1.2.3`, `999.1.1.1`, `2001:db8:::1`, `%eth0`) | `null`, jamais écrite | conforme |
| Journal de sécurité (`login_security_events`) | plus strict encore : ni liste, ni zone IPv6 | conforme |
| Mot de passe / message d'erreur libre dans `loginFailed` | jamais enregistrés (seuls l'adresse tentée normalisée et l'IP de confiance) | conforme |
| Champs de connexion demandés | adresse + mot de passe uniquement ; méthode de connexion, famille de navigateur et IP de confiance sont **assignées par le serveur** | conforme |

Aucune saisie libre n'est enregistrée dans le journal : les événements sont une liste
fermée (`login`, `loginFailed`, `logout`, `passwordChanged`, `passwordReset`,
`roleChanged`) et la charge utile stockée se limite à `{ ip }` quand l'IP est retenue.

## 3. Sécurité vs actions publiques consenties

`AdminUserActivity.tsx` et `server/user-activity.ts` distinguent :

- **Événements de sécurité** (journal `audit_log`, entité `auth`, rétention 90 j) :
  connexion, échec de connexion, déconnexion, changement de mot de passe,
  réinitialisation, changement de rôle. Visibles par le titulaire et, pour son propre
  compte, par un administrateur.
- **Journal de sécurité séparé** (`login_security_events`, rétention 30 j, fonction
  `expire_login_security_events()`) : méthode, famille de navigateur, IP de confiance
  facultative. Titulaire uniquement, un compte à la fois, 50 lignes max.
- **Mesure d'audience** : facultative et **désactivée avant accord** — le module
  `client/src/components/audienceMeasurement.ts` force `ga-disable-G-CW04C11105 = true`
  et n'écrit rien avant consentement ; après retrait du consentement, la mesure est
  de nouveau désactivée et seuls les cookies `_ga*` sont supprimés (les cookies de
  session ne sont pas touchés). Preuve : `server/privacy-consent-y.test.ts`,
  `server/activity-proxy-retention-az.test.ts`.

## 4. Volet #84 · partage CRM, dédoublonnage, rattachement humain, désinscription

Données civiles **fictives** uniquement (`*.invalid`), base nulle, transport en espion
qui échouerait s'il était appelé.

| Contrôle | Résultat |
|---|---|
| Dédoublonnage à l'import : adresses normalisées (casse, accents turcs), doublons regroupés | conforme (`server/prospect-import-z.test.ts`, 27 tests) |
| Opt-out contradictoire prioritaire (`do_not_contact`) | conforme |
| Rattachement sur décision humaine : `approve` porte `approvedBy = ctx.user.id` ; aucune approbation automatique | conforme |
| Désinscription sans envoi : `unsubscribe` ajoute l'adresse à `prospect_suppressions` ; `qualifyContact` bloque ensuite (`blocked: true`, `reason: unsubscribed`) et `sendApproved` n'envoie rien | conforme (`server/prospection.test.ts`, `server/prospection-qualification.test.ts`) |
| Rôles : toutes les procédures de prospection sont `adminProcedure` ; un client, un opérateur ou une session nulle sont refusés avant toute écriture | conforme |
| **Partage CRM entre deux personnes** | **écart de périmètre** : `server/prospection.ts` n'expose aucune notion de partage, de propriétaire de fiche ni de transfert entre deux comptes. Le « CRM partagé » de #84 se limite aujourd'hui à une base unique consultée par les administrateurs. Ce point reste à arbitrer (fonctionnalité absente, non corrigée dans cette passe : elle demande une décision produit et une migration). |

## 5. Volet #196 · Novatech, contrôle GitHub 52479307664

Contrôle **déjà réussi sur le code intégré**, réutilisé comme preuve :

- Run : `Novatech AI - recette civile effective`, branche `fix/novatech-civil-target-language`,
  head `c5d3ce09663a7fad27377de3f354ffcebb66f59e`, conclusion **success**.
- Jobs : `ollama-real` (3 min 7 s) et `browser-restore` (56 s).
- Modèle : `qwen3:4b`, fournisseur `ollama`.
- Temps : 9 cas traités, `max_seconds_per_case: 120`, médiane **14,23 s** par cas.
- Mémoire : `min_free_mb: 4096` ; mémoire disponible de l'hôte relevée avant/après
  (~10 4xx–10 5xx Mo), **ce n'est pas le RSS du modèle** — la mesure du RSS reste à faire.
- Navigateur : job `browser-restore` vert.
- Restauration PostgreSQL : `pg_dump` / `pg_restore` — rôles, clé révoquée, tâche,
  événements, isolation et idempotence restaurés.
- Revue qualitative : `automated_checks_passed: true`, **`quality_validated: false`**,
  `human_review_required: true`. Les **neuf sorties n'ont pas été relues par un humain** :
  l'exécution automatique réussie ne vaut pas revue qualitative. Reste à faire.

Logs complets du run conservés hors dépôt : `D:/DevData-hp/Temp/run52479307664.log`
(1 444 lignes).

## 6. Commandes et résultats

```
./node_modules/.bin/vitest run server/user-activity-profiles.test.ts \
  server/activity-proxy-retention-az.test.ts server/user-activity.test.ts \
  server/user-activity-db.test.ts server/login-security-audit.test.ts \
  server/login-security-retention.test.ts server/login-security-http.test.ts \
  server/session-revocation-128.test.ts server/droits-roles.test.ts \
  server/role-boundaries-ap.test.ts server/privacy-consent-y.test.ts \
  server/routers.test.ts shared/userActivity.test.ts
```
`Test Files 13 passed (13)` — `Tests 208 passed (208)`.

```
./node_modules/.bin/vitest run server/prospect-import-z.test.ts \
  server/prospection-safety.test.ts server/prospection.test.ts \
  server/prospection-qualification.test.ts server/prospection-learning.test.ts \
  server/prospection-veille.test.ts
```
`Test Files 6 passed (6)` — `Tests 60 passed (60)`.

```
./node_modules/.bin/tsc --noEmit -p tsconfig.json
```
aucune erreur.

## 7. Scénarios non exécutés (accès privé ou appareil absent)

| Scénario | Ce qui manque précisément |
|---|---|
| Configuration du titulaire sur l'environnement réel | accès privé au serveur et à la variable `SUPER_ADMIN_ID` de production ; vérifié ici sur configuration simulée uniquement |
| Journal sur PostgreSQL réel (isolation, index, purge) | instance isolée non démarrée dans cette passe ; `server/user-activity-db.test.ts` couvre le SQL avec un pilote simulé. La base partagée du port 3110 n'a pas été utilisée |
| Écrans des 4 profils dans un vrai navigateur (clics, onglets, pagination) | appareil et session authentifiée absents ; couvert par les tests de composant |
| Revue qualitative des 9 sorties Novatech | relecture humaine des sorties, non réalisable ici (`quality_validated: false`) |
| RSS du modèle `qwen3:4b` pendant la recette | seule la mémoire disponible de l'hôte a été relevée par la CI |
| Partage CRM entre deux personnes (#84) | fonctionnalité absente du code : décision produit puis implémentation |

## 8. Risques résiduels

1. **#84 — partage CRM inexistant** : la base de prospection est commune mais sans
   propriétaire de fiche ni transfert. Un administrateur voit et modifie toutes les
   fiches ; la « validation humaine » est tracée (`approvedBy`) mais il n'y a pas de
   cloisonnement entre deux personnes.
2. **Revue qualitative Novatech non faite** : 9 sorties générées et vérifiées
   automatiquement, jamais relues. Un contrôle automatique vert ne dit rien de la
   qualité rédactionnelle ou de la justesse commerciale.
3. **Mémoire du modèle non mesurée** : `min_free_mb` porte sur l'hôte, pas sur le
   processus Ollama ; un modèle plus lourd pourrait passer le seuil sans marge réelle.
4. **Titulaire unique** : `SUPER_ADMIN_ID` est une seule valeur de configuration ; en
   cas d'absence, le journal de sécurité n'est lisible par personne (comportement
   voulu, mais sans repli).
5. **Révocation de session** : `docs/recette-128.md` relève déjà l'absence de
   révocation de session immédiate et l'absence de rôle « viewer » dans la navigation
   admin — constats antérieurs, non modifiés ici.
6. **Tests SQL simulés** : la rétention et le curseur sont vérifiés sur le texte SQL et
   les paramètres liés, pas sur une base vivante.
