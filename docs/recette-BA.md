# Recette BA — Exclusivité distributeur (#165, lot P1)

Branche locale : `qa/30-ba-distributeur` — base `cfa5231e`.
Aucun push, aucune fusion, aucun déploiement, aucun envoi réel, aucune donnée
de production. Toutes les données de recette sont fictives
(`admin@example.invalid`, `client-a@example.invalid`, `client-b@example.invalid`).

## 1. Périmètre vérifié

| Point | Où | Résultat |
| --- | --- | --- |
| Zone normalisée (`  tr-bursa  ` → `TR-BURSA`) | `issueDistributorProposal`, `acceptDistributorProposal`, `expireDistributorTerms` | La forme canonique est la seule écrite en base ; deux invitations saisies dans des casses différentes ne peuvent pas créer deux exclusivités actives. |
| Double acceptation concurrente | `acceptDistributorProposal` + index unique partiel | Une seule acceptation gagne, l'autre est refusée `ZONE_ALREADY_RESERVED`, un seul événement `accepted`. |
| Invitation expirée | `acceptDistributorProposal`, `expireDistributorProposal`, `expireDistributorTerms` | Acceptation tardive refusée `EXPIRED`, l'état est marqué `expired`. |
| Invitation retirée | `revokeDistributorProposal` | Acceptation et refus répondent `REVOKED`, l'historique reste. |
| Invitation d'un autre client | `acceptDistributorProposal`, `declineDistributorProposal` | Refus `FORBIDDEN` ; l'invitation reste `proposed`, aucun événement n'est écrit. |
| Révocation d'un accord accepté | `revokeDistributorProposal` | L'état retombe à `revoked`, l'index unique libère la zone, le motif et l'acteur sont conservés. |
| Statut et remise avant accord | `validateProposalTerms`, `distributorProgress` | Aucun avantage, aucun territoire exclusif avant acceptation ; une remise sans règle approuvée est refusée `BENEFIT_NOT_APPROVED`. |

## 2. Constats corrigés dans le périmètre autorisé

1. **Zone non normalisée côté service.** `issueDistributorProposal` écrivait
   `terms.zone.code` tel quel et `acceptDistributorProposal` comparait la zone
   brute. L'index unique partiel porte sur `zone_code` : `tr-konya` et
   `TR-KONYA` étaient deux zones distinctes pour la base, donc deux
   exclusivités actives possibles pour une même zone réelle. Le service
   normalise désormais (majuscules, sans espaces) à l'émission, à l'acceptation
   (garde SQL `upper(btrim(zone_code)) = $acceptée`) et dans le filtrage par
   zone de l'expiration.
2. **Exclusivité échue bloquant la zone.** L'index unique ignore la durée :
   une exclusivité acceptée puis échue restait `accepted` et faisait échouer
   indéfiniment l'acceptation suivante (`ZONE_ALREADY_RESERVED`). L'acceptation
   libère maintenant les exclusivités échues de la zone (transition
   `accepted → expired` + événement, en une seule écriture) avant de concourir.
3. **Cause réelle d'un refus concurrent.** Quand la garde SQL refuse
   l'écriture (révocation ou expiration entre la lecture et l'écriture), le
   service relit l'état et renvoie `REVOKED`, `EXPIRED` ou `ALREADY_DECIDED`
   au lieu d'un `ALREADY_DECIDED` générique.

## 3. Contrainte en base : ce que la migration 0137 a changé

L'index unique partiel de 0136 portait sur `(zone_code) WHERE exclusive AND
state = 'accepted'`. La migration `0137_distributor_zone_normalized.sql`
(`idx` 140, `when` 1815401080000) le remplace par
`distributor_proposals_zone_exclusive_norm_uq` sur
`(upper(btrim(zone_code))) WHERE exclusive AND state = 'accepted'`, et ajoute la
contrainte `distributor_proposals_zone_code_canonical_ck`
(`zone_code = upper(btrim(zone_code))`). Le service accepte les deux noms
d'index dans `isUniqueViolation`, pour qu'une base en cours de déploiement ne
perde jamais le refus `ZONE_ALREADY_RESERVED`.

### 3.1 Zone écrite hors service (casse ou espaces) — désormais refusée

```sql
-- écriture directe en minuscules : la contrainte CHECK refuse l'écriture
UPDATE distributor_proposals SET zone_code = 'tr-konya' WHERE id = '<proposition B>';
-- → ERROR: nouvelle ligne de la relation « distributor_proposals » viole la
--   contrainte de vérification « distributor_proposals_zone_code_canonical_ck »
```

Le service normalise à l'émission et à l'acceptation, et la base refuse
désormais une valeur non canonique. Le doublon d'exclusivité écrit directement
en base sur la même zone normalisée échoue aussi sur l'index (vérifié dans le
test d'intégration, section « Migration 0137 »).

### 3.2 Exclusivité échue toujours comptée par l'index

```sql
-- exclusivité acceptée, decided_at + duration_days écoulé, state toujours 'accepted'
SELECT id, zone_code, decided_at, duration_days FROM distributor_proposals
 WHERE exclusive AND state = 'accepted'
   AND decided_at + duration_days * interval '24 hours' <= now();
-- → 1 ligne encore 'accepted' : l'index bloque toute nouvelle exclusivité
```

Le service libère la zone au moment d'accepter, et le traitement périodique
(`expireDistributorTerms`, toutes les 15 min en production) marque l'état
`expired`. Il reste une fenêtre entre l'échéance et la libération : la règle
métier (`isReservationActive`) dit « libre », l'index dit « occupée ». Une
contrainte en base ne peut pas exprimer une échéance calculée dans un index
partiel ; la solution durable est de libérer la zone dans la même transaction
que l'acceptation (fait ici) et de garder le traitement périodique comme filet.

### 3.3 Reprise des données par 0137

La migration met d'abord `zone_code` en forme canonique
(`UPDATE ... SET zone_code = upper(btrim(zone_code))` pour les seules lignes
non canoniques), puis crée l'index et la contrainte. Un garde `DO` interrompt
la migration avant toute écriture si deux exclusivités actives partagent une
même zone normalisée : la transaction Drizzle annule alors tout, et la
migration est rejouable après dédoublonnage manuel. Le retour arrière est
décrit dans l'en-tête `-- DATA-SAFETY-REVIEWED:` du fichier.

## 4. Tests et résultats

```bash
node node_modules/vitest/vitest.mjs run server/distributor-program.test.ts
# → 1 fichier, 1 test passé (~45 s, conteneur postgres:17-alpine jetable)
node node_modules/vitest/vitest.mjs run shared/distributor-program.test.ts server/distributor-router.test.ts
# → 2 fichiers, 30 tests passés (24 modèle pur + 6 routeur)
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
# → aucune erreur
node scripts/check-migrations.mjs
# → Journal Drizzle cohérent : 140 migrations SQL référencées exactement une fois.
node --test scripts/migration-order.test.mjs scripts/rollback-compat.test.mjs
# → 14 passés
```

Le test d'intégration démarre son propre conteneur (`--tmpfs`, port local
aléatoire, mot de passe aléatoire), applique les migrations du journal dans un
dossier temporaire et le supprime en `finally`. Il est sauté proprement si
Docker est absent.

## 5. Limites et blocages

- La recette de concurrence reste un `Promise.all` sur deux appels de service
  dans un seul processus ; elle ne remplace pas un test de charge multi-processus.
- Le test d'intégration dépend de Docker et dure environ 45 secondes.
- Le garde de 0137 ne dédoublonne pas : il refuse d'appliquer la migration tant
  que deux exclusivités actives partagent une zone normalisée. Le dédoublonnage
  reste une décision d'exploitation (sauvegarde, choix du titulaire, révocation
  de l'autre ligne) documentée dans l'en-tête du fichier.
- L'échéance calculée (§3.2) ne peut toujours pas être exprimée par un index
  partiel : la libération reste portée par le service et le traitement
  périodique.
- La vérification « aucune remise sur le catalogue » reste une vérification de
  code (le service n'écrit ni `products` ni `commercial_offers`) : aucun tarif
  n'est modifié par une acceptation.
