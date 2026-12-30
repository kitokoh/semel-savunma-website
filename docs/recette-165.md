# Recette #165 — Programme partenaire distributeur (lot P)

Branche : `qa/165-partner-territories` — dossier `D:/Codex-Semel/qa-165-partner-territories`.
Base de départ : `4188d1af` (merge PR #251).
Aucun push, aucun déploiement, aucun envoi réel, aucune donnée de production.

## 1. Périmètre du lot

- Deux acceptations concurrentes sur une même zone exclusive : une seule
  exclusivité accordée, l'autre refusée.
- Expiration, refus, révocation : états et historique.
- Absence de droits d'administration et d'accès stock pour le distributeur.
- Aucun point accordé par une demande de devis, une offre non acceptée, un
  dossier ou une commande annulée ; seule une commande **livrée** en donne.
- Migration additive, renumérotation laissée au responsable intégration.

## 2. Ce qui existe dans le dépôt

| Fichier | Rôle |
| --- | --- |
| `drizzle/migrations/0136_distributor_program.sql` | Tables additives, index unique partiel d'exclusivité, contraintes d'état |
| `drizzle/schema.ts` | Déclarations Drizzle des 3 tables (diff non commité) |
| `drizzle/migrations/meta/_journal.json` | Entrée 0134 (diff non commité) |
| `shared/distributor-program.ts` | Modèle métier pur (règles, sans base ni horloge) |
| `shared/distributor-program.test.ts` | 24 tests unitaires du modèle |
| `server/services/distributor-program.ts` | Service base : réglages, émission, acceptation, refus, expiration, révocation, progression |
| `server/distributor-program.test.ts` | Recette sur base PostgreSQL 17 jetable (Docker, tmpfs, port aléatoire) |

## 3. Garanties vérifiées

### 3.1 Une seule exclusivité par zone, même en concurrence

- Contrainte base : index unique partiel
  `distributor_proposals_zone_exclusive_uq` sur `(zone_code) WHERE exclusive AND state = 'accepted'`.
- Règle applicative : `reserveTerritory()` refuse une seconde réservation active
  (`ZONE_ALREADY_RESERVED`) avant l'écriture.
- Le service répond `ZONE_ALREADY_RESERVED` quand l'index unique refuse la
  seconde écriture (`isUniqueViolation`), sans jamais laisser deux lignes
  exclusives acceptées.
- **Preuve exécutée** : deux propositions pour `TR-KONYA` (exclusives, même
  version, même durée) émises pour deux clients distincts, puis
  `Promise.all` sur les deux acceptations → exactement une acceptée, une
  refusée `ZONE_ALREADY_RESERVED`, et `count(*) = 1` en base pour la zone.

### 3.2 Expiration, refus, révocation

- Expiration : `expireDistributorProposal()` passe `proposed → expired` si et
  seulement si `valid_until < now` ; une acceptation tardive répond `EXPIRED`.
- Refus : `declineDistributorProposal()` passe `proposed → declined`, aucune
  zone réservée, note conservée.
- Révocation : `revokeDistributorProposal()` exige un motif, passe
  `proposed|accepted → revoked`, conserve `revoked_at/by/reason` et l'historique
  (`distributor_proposal_events` : `issued`, `accepted`, `revoked`).
- Chaque transition est refusée par un `WHERE state = …` conditionnel : un
  rejeu concurrent ne peut pas écraser une décision.

### 3.3 Aucun droit stock, aucun droit admin

- Le service n'écrit jamais `users.role` ni `inventory_access` : seules des
  lectures y figurent (`distributorAccountBoundaries`).
- **Preuve exécutée** : après acceptation, `isAdmin = false`,
  `hasStockAccess = false`, `inventory_access` vide pour les deux clients,
  aucun `role = 'admin'`.
- `distributorCapabilities()` du modèle pur renvoie `isAdmin=false`,
  `hasStockAccess=false` pour un rôle client.

### 3.4 Aucun point avant achat validé

- `countVerifiedPurchases()` ne retient qu'une commande `delivered`, datée,
  non annulée, rattachée au client et dans la période ; dédoublonnage par
  `orderId`.
- Les sources `quote_request`, `offer`, `dossier`, `cancelled_order` donnent
  `counted = 0` et `eligible = false` (test unitaire dédié).
- **Preuve exécutée** : dossier de demande + brouillon d'offre non acceptée →
  `deliveredCount = 0`, `eligible = false` ; puis trois commandes réellement
  livrées (offre validée → publiée → acceptée → sortie de stock → expédition →
  preuve de livraison) → `deliveredCount = 3`, `remaining = 0`,
  `eligible = true`, `activeBenefits = []`, `exclusiveTerritory = null`.

## 4. Base jetable

`server/distributor-program.test.ts` démarre son propre conteneur
`postgres:17-alpine` (`--tmpfs /var/lib/postgresql/data`, port `127.0.0.1::5432`
aléatoire, mot de passe aléatoire par exécution), applique toutes les migrations
du journal dans un dossier temporaire, puis supprime le conteneur en `finally`.

- Aucune connexion à `messavunma-db` (5433) ni à une base de production.
- Aucun compte réel : utilisateurs `admin@example.invalid`,
  `client-a@example.invalid`, `client-b@example.invalid`.
- SMTP désactivé (`VDS_MAIL_ENABLED=false`), push mocké (`vi.mock("./services/fcm")`).
- Le test est sauté proprement (`describe.skipIf`) si Docker est indisponible.

## 5. Commandes exécutées et résultats

```bash
node node_modules/vitest/vitest.mjs run shared/distributor-program.test.ts
node node_modules/vitest/vitest.mjs run server/distributor-program.test.ts
node node_modules/vitest/vitest.mjs run shared/distributor-program.test.ts server/distributor-program.test.ts
```

Résultat final : **2 fichiers, 25 tests, 25 passés** (24 unitaires + 1 recette
base isolée ; rejoué après la fusion sur `origin/main` et la renumérotation en
0136 : 24 + 1 passés).

### Corrections apportées pour obtenir ce résultat

1. Le parcours de livraison exige une sortie de stock réelle
   (`allocateStockForLine` → `apply_inventory_operation`) : la base jetable
   reçoit un solde `inventory_balances` de 10 unités pour le produit de QA
   (`QA-165-P1`). Sans cela : `STOCK_INSUFFICIENT`.
2. `markShipmentDelivered` horodate la livraison avec l'horloge réelle de la
   base, alors que l'évaluation utilisait `now = 2026-12-29T12:00:00.000Z`
   (antérieur aux livraisons) : les points tombaient hors période et
   `deliveredCount` valait 0. L'évaluation finale utilise désormais
   `new Date(Date.now() + 1000).toISOString()` ; les assertions sur l'état
   (`3`, `remaining = 0`, `eligible = true`) sont inchangées.

## 6. Migration renumérotée 0136 (après fusion sur `origin/main`)

- Le journal porte `idx: 139`, `tag: 0136_distributor_program`, fichier
  `drizzle/migrations/0136_distributor_program.sql`, `when: 1815401070000`.
- La fusion sur `origin/main` a révélé que 0134 (`0134_product_price_min_qty`)
  et 0135 (`0135_label_custom_size`) y étaient déjà consommées : le lot P a été
  renommé en 0136 (contenu inchangé, sha256 `c45739e6…4a8bf`, 3 893 octets).
- La migration est **strictement additive** (`CREATE TABLE IF NOT EXISTS`,
  `CREATE INDEX IF NOT EXISTS`, un `INSERT … ON CONFLICT DO NOTHING`) : aucune
  table, colonne ou ligne existante n'est modifiée.
- `checkMigrationOrder` renvoie `[]` sur le journal fusionné ; le détail de la
  collision et le piège `drizzle.__drizzle_migrations` sont dans
  `docs/integration-renumerotation-0134.md`.
- Point de vigilance : l'index unique partiel est la seule garantie
  d'exclusivité au niveau base ; il doit survivre intact à la renumérotation.

## 7. Limites et blocages

- La migration n'est **pas commitée** (fichier non suivi + entrée de journal) :
  elle attend l'arbitrage de numérotation par le responsable intégration.
- La recette prouve la concurrence par `Promise.all` sur deux appels de
  service, avec la garantie d'index unique en filet ; elle ne remplace pas un
  test de charge multi-processus.
- Le test d'intégration dépend de Docker (sauté sinon) et dure ~1 à 2 minutes.
- `valid_until` est comparé en UTC ; les fuseaux d'affichage restent à la
  charge de l'interface.
- Aucun parcours UI n'est couvert par ce lot : seuls le modèle pur et le
  service base le sont.
