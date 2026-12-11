-- Configurations Meta/Resend chiffrées et préférences de consentement client.
CREATE TABLE IF NOT EXISTS "integration_settings" (
  "provider" text PRIMARY KEY,
  "settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "secret_ciphertext" text,
  "secret_iv" text,
  "secret_tag" text,
  "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "user_notification_preferences" (
  "user_id" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "email_enabled" boolean NOT NULL DEFAULT true,
  "whatsapp_enabled" boolean NOT NULL DEFAULT false,
  "whatsapp_phone" text,
  "whatsapp_consent_at" timestamptz,
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT "whatsapp_enabled" OR ("whatsapp_phone" IS NOT NULL AND "whatsapp_consent_at" IS NOT NULL))
);
