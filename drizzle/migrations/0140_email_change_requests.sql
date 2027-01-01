-- Changement de sa propre adresse e-mail : demandes en attente, jeton haché,
-- usage unique et expiration. Aucune colonne de users n'est modifiée ; le rôle
-- et les liens fournisseur restent hors de ce flux.
CREATE TABLE "email_change_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "target_email" text NOT NULL,
  "token_hash" text NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "used_at" timestamptz,
  "cancelled_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "email_change_requests_token_uq" ON "email_change_requests" ("token_hash");
--> statement-breakpoint
CREATE UNIQUE INDEX "email_change_requests_target_uq" ON "email_change_requests" ("target_email");
--> statement-breakpoint
CREATE INDEX "email_change_requests_user_idx" ON "email_change_requests" ("user_id", "created_at" DESC);
