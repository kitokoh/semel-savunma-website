-- DATA-SAFETY-REVIEWED: index unique normalisé sur la zone du programme distributeur (#165). Aucune ligne n'est supprimée ni réécrite : seules les valeurs de zone_code qui ne sont pas déjà canoniques (casse, espaces de bord) sont mises à leur forme `upper(btrim(zone_code))`, ce qui ne change aucune exclusivité accordée. Sauvegarde pg_dump avant déploiement. Retour arrière : DROP INDEX "distributor_proposals_zone_exclusive_norm_uq", DROP CONSTRAINT "distributor_proposals_zone_code_canonical_ck", recréer l'index "distributor_proposals_zone_exclusive_uq" sur ("zone_code") WHERE "exclusive" AND "state" = 'accepted'.
-- Un seul titulaire exclusif actif par zone, quelle que soit la graphie saisie :
-- l'index de 0136 portait sur la chaîne brute, donc « tr-konya » et « TR-KONYA »
-- étaient deux zones distinctes pour la base. La forme canonique est désormais
-- garantie par la base elle-même, et une valeur non canonique est refusée.
-- Prérequis : aucune zone ne doit porter deux exclusivités actives une fois
-- normalisée. Le DO ci-dessous le vérifie et interrompt la migration sinon,
-- sans rien modifier (la transaction de Drizzle annule tout).
DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "distributor_proposals"
     WHERE "exclusive" AND "state" = 'accepted'
     GROUP BY upper(btrim("zone_code"))
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Deux exclusivités actives sur une même zone normalisée : dédoublonner avant 0137';
  END IF;
END
$guard$;
--> statement-breakpoint
UPDATE "distributor_proposals"
   SET "zone_code" = upper(btrim("zone_code"))
 WHERE "zone_code" <> upper(btrim("zone_code"));
--> statement-breakpoint
DROP INDEX IF EXISTS "distributor_proposals_zone_exclusive_uq";
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "distributor_proposals_zone_exclusive_norm_uq"
  ON "distributor_proposals" (upper(btrim("zone_code")))
  WHERE "exclusive" AND "state" = 'accepted';
--> statement-breakpoint
ALTER TABLE "distributor_proposals"
  DROP CONSTRAINT IF EXISTS "distributor_proposals_zone_code_canonical_ck";
--> statement-breakpoint
ALTER TABLE "distributor_proposals"
  ADD CONSTRAINT "distributor_proposals_zone_code_canonical_ck"
  CHECK ("zone_code" = upper(btrim("zone_code")));
