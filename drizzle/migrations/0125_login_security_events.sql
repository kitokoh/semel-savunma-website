-- DATA-SAFETY-REVIEWED: Retention deletes only new, privacy-minimized login event rows older than the documented 30-day window; no existing product, order or customer records are touched. Take the normal pre-release database backup first. Rollback disables the retention trigger/function; rows already expired by policy are intentionally not restored.
CREATE TABLE "login_security_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL,
  "occurred_at" timestamptz NOT NULL DEFAULT now(),
  "method" text NOT NULL CHECK ("method" IN ('password','oauth')),
  "agent_family" text NOT NULL CHECK ("agent_family" IN ('Firefox','Edge','Chrome','Safari','Other')),
  -- NULL unless an explicitly trusted dedicated direct proxy supplies one valid address.
  "trusted_ip" text CHECK ("trusted_ip" IS NULL OR (length("trusted_ip") <= 45 AND position('/' in "trusted_ip") = 0 AND masklen("trusted_ip"::inet) = CASE family("trusted_ip"::inet) WHEN 4 THEN 32 ELSE 128 END))
);
--> statement-breakpoint
CREATE INDEX "login_security_events_user_time_idx" ON "login_security_events" ("user_id", "occurred_at" DESC, "id" DESC);
--> statement-breakpoint
CREATE INDEX "login_security_events_time_idx" ON "login_security_events" ("occurred_at");
--> statement-breakpoint
CREATE FUNCTION login_security_events_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' OR OLD.occurred_at >= statement_timestamp() - interval '30 days' THEN
    RAISE EXCEPTION 'Security events are immutable during retention';
  END IF;
  RETURN OLD;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER login_security_events_immutable BEFORE UPDATE OR DELETE ON login_security_events FOR EACH ROW EXECUTE FUNCTION login_security_events_immutable();
--> statement-breakpoint
CREATE FUNCTION expire_login_security_events() RETURNS bigint LANGUAGE sql AS $$
  WITH expired AS (
    DELETE FROM login_security_events WHERE occurred_at < statement_timestamp() - interval '30 days'
    RETURNING 1
  ) SELECT count(*) FROM expired;
$$;
--> statement-breakpoint
CREATE FUNCTION expire_login_security_events_on_insert() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM expire_login_security_events();
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER expire_login_security_events_on_insert AFTER INSERT ON login_security_events FOR EACH STATEMENT EXECUTE FUNCTION expire_login_security_events_on_insert();
