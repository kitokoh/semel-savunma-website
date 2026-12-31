-- DATA-SAFETY-REVIEWED: Preserve legacy rows and the original index. Stop on conflicting commitments.
DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM distributor_proposals
    WHERE "exclusive" AND state = 'accepted'
    GROUP BY upper(btrim(zone_code)) HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Review overlapping exclusive distributor zones before migration 0138';
  END IF;
END
$guard$;
--> statement-breakpoint
CREATE UNIQUE INDEX "distributor_proposals_zone_exclusive_norm_uq"
  ON "distributor_proposals" (upper(btrim("zone_code")))
  WHERE "exclusive" AND "state" = 'accepted';
