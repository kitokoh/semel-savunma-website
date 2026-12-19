CREATE TABLE IF NOT EXISTS "push_devices" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "token" text NOT NULL,
  "app" text NOT NULL CHECK ("app" IN ('stock', 'client')),
  "platform" text NOT NULL DEFAULT 'android' CHECK ("platform" = 'android'),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "push_devices_token_uq" ON "push_devices" ("token");
CREATE INDEX IF NOT EXISTS "push_devices_user_idx" ON "push_devices" ("user_id");
CREATE INDEX IF NOT EXISTS "push_devices_app_idx" ON "push_devices" ("app");
