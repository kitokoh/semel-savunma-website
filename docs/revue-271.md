# Revue indépendante — PR #271

- PR : https://github.com/kitokoh/semel-savunma-website/pull/271
- Titre : « Recette D, K, M, O, P, Q · droits, courriel, ukrainien, PDF, distributeurs et mises à jour »
- Auteur : kitokoh — branche `review/recette-equipe-20261230` → `main`
- Révision revue : `1e36905488f1bcfb35e643048fa29e701ad1597c`
- Base : `main` = `fa50870a` (18 fichiers, +4216 / −397)
- Travail de revue : `D:/Codex-Semel/30-u-review-271`, branche `qa/30-u-review-271`
- Aucun envoi réel, aucun secret, aucune production, aucun push.

## Verdict

**Demande de modifications.** Le lot de tests et de documentation (#128, #83, #132,
#81, #80) est vérifié et peut être fusionné. Le lot #165 (programme distributeur,
migration 0136) ne doit pas partir en production en l'état : service non
raccordé, exclusivité acceptée qui n'expire jamais, index unique absent du
schéma Drizzle.

## 1. Bloquants — lot #165 (distributeur)

### B1. Service non raccordé, aucun contrôle de droit (bloquant)

`server/services/distributor-program.ts` (582 lignes), `shared/distributor-program.ts`
(530 lignes), les 3 tables et la migration 0136 ne sont appelés par **aucun
routeur tRPC ni aucun écran**. Recherche sur tout le dépôt : les seules
références sont le service lui-même, ses tests, le schéma et la migration.
La PR le reconnaît (« Le raccordement des écrans distributeur reste à vérifier »)
et `docs/recette-165.md` §7 le confirme (« Aucun parcours UI n'est couvert »).

Conséquence : aucun contrôle n'existe dans le code pour les actions
d'administration. `saveDistributorSettings`, `issueDistributorProposal`,
`revokeDistributorProposal`, `listDistributorProposals` et
`listProposalHistory` ne vérifient pas que l'appelant est administrateur ; seule
l'acceptation/refus vérifie `row.customerId === actorId`. Ces fonctions seront
appelées un jour par un routeur ; si ce routeur est écrit sans garde, un client
ordinaire pourra émettre ou révoquer une proposition.

Attendu : soit raccorder le service avec des procédures `adminProcedure` /
client protégées et des écrans, soit sortir #165 de #271 et le livrer dans une
PR dédiée avec sa migration. Faire entrer 139 migrations et 3 tables mortes en
production n'apporte rien et fige le schéma.

### B2. Une exclusivité acceptée n'expire jamais en base (bloquant)

Contradiction entre règle pure et contrainte base :

- `shared/distributor-program.ts` `isReservationActive()` (l. 461) libère la
  zone quand `now > startsAt + durationDays` ; le test
  `shared/distributor-program.test.ts` l. 355 (« libère la zone après l'échéance
  de l'exclusivité ») valide ce comportement.
- L'index unique partiel `distributor_proposals_zone_exclusive_uq`
  (`drizzle/migrations/0136_distributor_program.sql` l. 56-58) porte sur
  `(zone_code) WHERE exclusive AND state = 'accepted'`, **sans borne de date**.
- `expireDistributorProposal()` (service l. 464) ne traite que `state = 'proposed'`.
  Une proposition acceptée reste donc `accepted` au-delà de sa durée.

Résultat : après la fin du terme, l'ancien titulaire reste dans l'index,
`reserveTerritory()` autorise la nouvelle acceptation, puis la base la refuse
(`ZONE_ALREADY_RESERVED`) jusqu'à révocation manuelle. Le test unitaire prouve
une règle que la base contredit.

Attendu : soit libérer l'index à l'échéance (tâche d'expiration des exclusivités
acceptées, ou index sur une période/état calculé), soit aligner la règle pure
sur la base et retirer/requalifier le test l. 355.

### B3. Index unique partiel absent de `drizzle/schema.ts` (bloquant)

`drizzle/schema.ts` l. 1799-1801 déclare les 3 index simples, mais pas
`distributor_proposals_zone_exclusive_uq`. Le dépôt déclare pourtant ses index
partiels dans le schéma (ex. `inventory_balances_serial_uq` avec `.where(...)`).
Sans déclaration, `drizzle-kit push` / une future génération ne préserve pas la
garantie d'unicité — c'est elle qui empêche deux exclusivités concurrentes.
Les contraintes `CHECK` d'état et de durée ne sont pas non plus dans le schéma
(le dépôt ne les modélise pas ailleurs : acceptable, mais à noter).

## 2. Points importants (même lot)

- **Émission non atomique** : `issueDistributorProposal` (service l. 266-292)
  insère la proposition, puis l'événement `issued`, puis l'audit, en trois
  requêtes séparées. Un échec intermédiaire laisse une proposition sans
  historique. L'acceptation utilise déjà une requête atomique : appliquer le
  même modèle (transaction ou CTE).
- **Date d'approbation de la règle réécrite** : `saveDistributorSettings`
  (l. 161 et 170) remet `approvedRuleAt = now` à chaque enregistrement dès que
  `benefitsApproved` est vrai, même si la règle et l'approbation n'ont pas
  changé. La date sert de preuve de règle datée : elle doit rester stable tant
  que `benefitsApproved` reste vrai (ou repasser à `null` seulement quand il
  passe à faux).
- **Nettoyage Docker du test** : `server/distributor-program.test.ts` l. 49
  fixe un délai de 180 s sur chaque commande `docker`. Si `docker run` expire
  (`spawnSync docker ETIMEDOUT`), `id` n'est jamais affecté et le conteneur
  `semel-165-…` reste en marche (constaté sur l'hôte). Prévoir un nom fixe et un
  `docker rm --force` par nom dans `finally`, ou un délai plus long.
- **Branche morte de validation** : `validateProposalTerms`
  (`shared/distributor-program.ts` l. 286) ne peut jamais renvoyer
  `EXCLUSIVITY_REQUIRES_ZONE_AND_DURATION` : la durée est déjà contrôlée avant
  (l. 275-278) et le code de zone aussi. Code mort à supprimer ou règle à
  clarifier.
- **Bord de validité** : à `now === validUntil`, la règle pure accepte
  (`acceptProposal`: `>`), la requête SQL de `acceptDistributorProposal` refuse
  (`valid_until > now`) et le service répond `ALREADY_DECIDED` au lieu
  d'`EXPIRED`. Aligner l'un des deux.
- **Textes de notification en français codé en dur** : `notifyBothSides`
  (service l. 96-121, appels l. 307, 412, 459, 492, 538) envoie des titres et
  corps français à des clients de six langues, sans clé de traduction.
- **Métadonnées incohérentes** :
  - message de commit de `1e369054` : « Migration 0134 laissée à renuméroter »
    alors que le fichier est `0136` et que le journal est à jour (idx 139) ;
  - PR : « 26 tests ciblés » ; `docs/recette-165.md` §5 : « 25 tests »
    (24 unitaires + 1 recette base) ;
  - `docs/recette-165.md` §5 : « solde de 10 unités » et
    `now = Date.now() + 1000`, alors que le test insère 3 unités (l. 339) et
    évalue avec `new Date().toISOString()` (l. 405).

## 3. Ce qui est vérifié et conforme

Exécuté dans `D:/Codex-Semel/30-u-review-271` à la révision `1e369054` :

| Contrôle | Résultat |
| --- | --- |
| `tsc --noEmit` | OK, 0 erreur |
| `node scripts/check-migrations.mjs` | OK, 139 migrations référencées exactement une fois ; 0136 en idx 139 après 0135 |
| `shared/distributor-program.test.ts` | 24/24 |
| `server/release-approval-isolated.test.ts` (#80) | 21/21 |
| `client/src/pages/admin/ReleaseControlPanel.test.tsx` (#80) | 8/8 |
| `client/src/content/inc-translations.test.ts` (#132) | 10/10 |
| `server/session-revocation-128.test.ts` (#128) | OK (avec `quote-pdf-81.test.ts` : 16/16 sur 2 fichiers) |
| `server/services/quote-pdf-81.test.ts` (#81) | OK (PDF réel généré et texte extrait) |
| `python3 -B scripts/test_mail_identity_switch.py` (#83) | OK (1 test) |
| CI GitHub `build-and-test` | pass (2 min 29 s) |
| CI GitHub `Compiler l'APK Android` | pass (8 min 20 s) |
| CI GitHub `Compiler iOS (sans signature)` | en cours au moment de la revue |

Points vérifiés dans le code :

- **#132 ukrainien** : 393 entrées, 338 codes distincts ; `uk` non optionnel ;
  `ProductDetail.tsx` et `server/seo.ts` utilisent `hit.uk?.trim() || hit.en || raw` ;
  aucun repli russe résiduel sur les 4 langues en dehors des 2 désignations
  communes déclarées (`03796`, `20827`).
- **#128 révocation** : la session est relue à chaque requête ; un ex-admin
  perd `admin.*`, le stock et l'inscription push ; un droit magasin retiré
  coupe l'accès sans changer `users.role`.
- **#81 PDF** : le texte réel du PDF contient les prix par ligne, le total, la
  devise et la révision ; il ne contient ni note interne ni coût privé ; l'accès
  croisé et l'acceptation croisée sont refusés ; SMTP simulé, un seul envoi.
- **#80 mises à jour** : tag, commit, `same_as_deployed`, `not_on_main`,
  `no_commit`, maintenance, double clic, retour arrière ; le panneau rend les
  six langues sans `undefined`.
- **#83 courriel** : deux boîtes fictives, relais simulé, aucun socket ; `From`
  et enveloppe portent la bonne identité avant et après reconnexion ; aucune
  pièce jointe accessible depuis l'autre compte.
- **Hygiène des données** : domaines `.test` / `.invalid`, conteneur PostgreSQL
  17 `--tmpfs` jetable, SMTP désactivé, push mocké, aucun secret ni accès
  production dans les tests.

### Recette base isolée #165 non reproduite dans cette revue

`server/distributor-program.test.ts` n'a pas pu aller au bout ici, pour des
raisons d'environnement de la machine de revue :

1. premier essai : `docker run` et les migrations ont démarré, puis le test a
   échoué à l'import de `commercial-flow` sur
   `client/public/images/logo-semel-mark.png` absent — ce worktree de revue est
   en `sparse-checkout` sans `client/public` ; l'asset est suivi par Git et
   présent dans les autres worktrees (artefact d'environnement, pas de la PR) ;
2. deuxième essai (après copie de l'asset) : `spawnSync docker ETIMEDOUT`
   pendant `docker run` (180 s), la machine exécutant en parallèle plusieurs
   suites Vitest/Docker d'autres lots.

Le résultat annoncé par l'auteur (1 test, 25/25 avec le test unitaire) reste
donc **non contredit** mais **non reproduit** de façon indépendante. À relancer
sur une machine Docker au calme après correction de B2/B3 (le test B2 devra
être ajouté : nouvelle exclusivité acceptée après la fin du terme).

## 4. Recommandation

1. Fusionner ou extraire la partie tests/docs (#128, #83, #132, #81, #80) : elle
   est prête.
2. Pour #165 : corriger B2 et B3, rendre l'émission atomique, ajouter le
   raccordement protégé (routeur `adminProcedure` + procédure client) ou
   différer #165 et sa migration 0136 dans une PR dédiée.
3. Corriger les métadonnées (docs, message de commit) et le nettoyage Docker du
   test, puis relancer la recette base isolée.
