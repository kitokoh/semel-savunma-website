# Parcours commercial B2B unifié — #81, #85, #158, #159, #160, #162

## Source de vérité

Le parcours unifié est porté par des tables **additives** (migration `0121` à
`0123`). Aucune table historique n'est supprimée ni réécrite :

| Table historique | Rôle conservé | Rattachement |
|---|---|---|
| `quote_requests`, `quote_mail_queue` | demandes publiques | `commercial_dossiers.legacy_quote_request_id` |
| `customer_orders`, `customer_order_documents` | second flux d'offres | `commercial_dossiers.legacy_customer_order_id` |
| `orders`, `order_items`, `order_events` | troisième flux de commande | `commercial_dossiers.legacy_order_id` |

Nouvelles tables :

- `commercial_dossiers` — dossier client multi-lignes (statut, devise, langue, message client, note interne).
- `commercial_dossier_lines` — lignes demandées, coût interne (jamais exposé), chemin d'approvisionnement.
- `commercial_offers` / `commercial_offer_lines` — offres **versionnées** (révision unique par dossier), PDF conservé, jeton haché, validation par rôle, acceptation horodatée.
- `commercial_orders` / `commercial_order_lines` — commande **unique** par offre acceptée (index unique `commercial_orders_offer_uq`), exécution par ligne.
- `commercial_order_events` — historique horodaté (statut, expédition, échéance, après-vente, proforma).
- `commercial_shipments` / `commercial_shipment_lines` — expéditions multi-colis, preuve de livraison.
- `commercial_date_changes` — ancienne/nouvelle date, raison interne, message client, notification.
- `commercial_notifications` — journal des envois (succès, échec, détail).
- `commercial_after_sales` — après-vente rattachée à la ligne de commande.
- `commercial_proformas` — proforma **distincte** de la facture fiscale.

## Règles métier garanties

1. Une demande de prix n'est jamais un achat ; l'acceptation crée **une seule** commande (idempotence par index unique + clé `offer:<id>`).
2. Une offre publiée est immuable : toute correction crée une révision ; les révisions antérieures passent `superseded` et ne peuvent plus être acceptées.
3. L'acceptation est horodatée sur la version exacte (nom, IP, date) et n'est possible que si l'offre est publiée, envoyée, non expirée et dernière révision.
4. Les prix internes (`internal_unit_cost`, `internal_note`) ne sortent jamais vers le client (vue `listDossiersForEmail`, `byToken`).
5. Un envoi n'est « envoyé » que si le transport SMTP le confirme ; un échec est consigné (`delivery_status = failed`, `delivery_detail`).
6. Une ligne en fabrication suit `pending → in_production → qc → ready → shipped → delivered`, une étape à la fois ; une ligne stock suit `pending → allocated → shipped → delivered`.
7. La sortie de stock passe par `apply_inventory_operation` (mouvement `issue`) avec un identifiant d'opération unique : pas de débit implicite ni doublé.
8. Une expédition n'est « livrée » que sur preuve explicite (`markShipmentDelivered`), jamais sur simple acceptation transporteur.
9. La proforma est un document commercial ; elle ne prétend pas être une facture fiscale.
10. Décision client par ligne (#158/#159/#160) : sur une offre publiée, le client peut accepter ou refuser chaque ligne (`commercial_offer_lines.decision`, `decided_at`, `decision_reason`, migration additive `0128`, renumérotée après la `0127_client_notification_reads` du portail client). Les lignes refusées n'entrent pas dans la commande ; le total de la commande ne compte que les lignes retenues, plus transport et taxes. Sans décision par ligne, toutes les lignes sont retenues (comportement antérieur conservé).

## Vérification

```bash
npx vitest run server/services/commercial-flow.test.ts
npx vitest run
node scripts/check-i18n.mjs
```

Tests couverts : montants en centimes, totaux d'offre, statut global de commande, transitions de ligne, acceptation (statut/envoyée/expirée/remplacée), prévisualisation, reliquat.

## Migration PostgreSQL

```bash
# application des migrations additives
npx drizzle-kit migrate
```

Les migrations `0121`, `0122`, `0123` sont idempotentes (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`).

## Rollback

Le rollback est **non destructif** : les tables historiques n'ont pas été modifiées.
Pour retirer le parcours unifié :

```sql
DROP TABLE IF EXISTS commercial_shipment_lines;
DROP TABLE IF EXISTS commercial_proformas;
DROP TABLE IF EXISTS commercial_after_sales;
DROP TABLE IF EXISTS commercial_notifications;
DROP TABLE IF EXISTS commercial_date_changes;
DROP TABLE IF EXISTS commercial_shipments;
DROP TABLE IF EXISTS commercial_order_events;
DROP TABLE IF EXISTS commercial_order_lines;
DROP TABLE IF EXISTS commercial_orders;
DROP TABLE IF EXISTS commercial_offer_lines;
DROP TABLE IF EXISTS commercial_offers;
DROP TABLE IF EXISTS commercial_dossier_lines;
DROP TABLE IF EXISTS commercial_dossiers;
ALTER TABLE commercial_offers DROP COLUMN IF EXISTS validated_by;
ALTER TABLE commercial_offers DROP COLUMN IF EXISTS validated_at;
ALTER TABLE commercial_offers DROP COLUMN IF EXISTS validation_note;
```

## Points restant à valider avec l'équipe

- Accord du responsable comptable sur le contenu exact de la proforma et de la facture fiscale.
- Tests manuels avec deux clients et deux rôles internes sur un environnement de recette.
- Cohérence de l'application mobile (elle consomme encore les flux historiques).
