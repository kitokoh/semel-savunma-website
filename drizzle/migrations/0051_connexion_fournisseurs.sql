-- Connexion via fournisseur d'identité (Google, Facebook, Microsoft, Apple…).
--
-- Les identifiants (client id / secret) ne vivent PAS ici : ils sont saisis
-- depuis l'espace d'administration et chiffrés dans integration_settings
-- (provider = 'oauth.<fournisseur>'). Cette table ne garde que le lien entre
-- un compte du site et le compte chez le fournisseur.
CREATE TABLE IF NOT EXISTS "user_identities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "provider" text NOT NULL,
  "provider_user_id" text NOT NULL,
  "email" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

-- Un compte du fournisseur ne peut être lié qu'à un seul compte du site.
CREATE UNIQUE INDEX IF NOT EXISTS "user_identities_provider_subject_uq"
  ON "user_identities" ("provider", "provider_user_id");

CREATE INDEX IF NOT EXISTS "user_identities_user_idx"
  ON "user_identities" ("user_id");

-- Jetons à usage unique du flux OAuth : état (anti-CSRF), vérificateur PKCE et
-- adresse de retour. Une ligne ne sert qu'une fois, puis est supprimée.
CREATE TABLE IF NOT EXISTS "oauth_states" (
  "state" text PRIMARY KEY,
  "provider" text NOT NULL,
  "code_verifier" text,
  "redirect_to" text,
  "expires_at" timestamptz NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
