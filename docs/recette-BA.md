# Recette BA — Exclusivité distributeur (#165, lot P1)

Branche locale : `qa/30-ba-distributeur` — base `cfa5231e`.
Aucun push, aucune fusion, aucun déploiement, aucun envoi réel, aucune donnée
de production. Toutes les données de recette sont fictives
(`admin@example.invalid`, `client-a@example.invalid`, `client-b@example.invalid`).

La revue commune réutilise désormais la transition d’expiration existante, y compris ses notifications et son historique. Les anciennes zones sont comparées sans espaces aux extrémités et sans distinction de casse. À l’acceptation, le code normalisé est enregistré dans la même écriture que la décision. Les contournements par écriture SQL directe restent hors du périmètre de l’application.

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

## 3. Contrainte en base : cas reproductible, sans migration

L'index unique partiel `distributor_proposals_zone_exclusive_uq` porte sur
`(zone_code) WHERE exclusive AND state = 'accepted'`. Deux limites en
découlent, non corrigées ici (aucune migration dans cette mission) :

### 3.1 Zone écrite hors service (casse ou espaces)

Reproductible en SQL :

```sql
-- client A : TR-KONYA, client B : tr-konya
UPDATE distributor_proposals SET zone_code = 'tr-konya' WHERE id = '<proposition B>';
-- Les deux lignes sont acceptées : l'index ne voit pas la même chaîne.
SELECT zone_code, state FROM distributor_proposals
 WHERE exclusive AND state = 'accepted' AND upper(btrim(zone_code)) = 'TR-KONYA';
-- → 2 lignes
```

Le service normalise désormais, mais une écriture directe (import, script,
migration) peut encore produire deux exclusivités actives. Contrainte
souhaitable, à porter par une migration dédiée :
`CREATE UNIQUE INDEX ... ON distributor_proposals (upper(btrim(zone_code))) WHERE exclusive AND state = 'accepted';`
et un `CHECK (zone_code = upper(btrim(zone_code)))`.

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

## 4. Tests et résultats

```bash
node node_modules/vitest/vitest.mjs run server/distributor-program.test.ts
# → 1 fichier, 1 test passé (~208 s, conteneur postgres:17-alpine jetable)
node node_modules/vitest/vitest.mjs run shared/distributor-program.test.ts server/distributor-router.test.ts
# → 2 fichiers, 30 tests passés (24 modèle pur + 6 routeur)
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
# → aucune erreur
```

Le test d'intégration démarre son propre conteneur (`--tmpfs`, port local
aléatoire, mot de passe aléatoire), applique les migrations du journal dans un
dossier temporaire et le supprime en `finally`. Il est sauté proprement si
Docker est absent.

## 5. Limites et blocages

- La recette de concurrence reste un `Promise.all` sur deux appels de service
  dans un seul processus ; elle ne remplace pas un test de charge multi-processus.
- Le test d'intégration dépend de Docker et dure environ 3 minutes.
- Aucune migration n'a été ajoutée : les deux constats du §3 restent des
  recommandations à porter par le lot d'intégration.
- La vérification « aucune remise sur le catalogue » reste une vérification de
  code (le service n'écrit ni `products` ni `commercial_offers`) : aucun tarif
  n'est modifié par une acceptation.
