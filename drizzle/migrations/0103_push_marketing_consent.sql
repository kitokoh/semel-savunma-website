-- Consentement commercial explicite et révocable pour les notifications client (#141).
-- Migration additive : les abonnements existants restent sans consentement commercial.
ALTER TABLE "push_subscriptions" ADD COLUMN IF NOT EXISTS "marketing_consent" boolean NOT NULL DEFAULT false;
ALTER TABLE "push_subscriptions" ADD COLUMN IF NOT EXISTS "marketing_consent_at" timestamp with time zone;
