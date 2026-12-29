-- Contact (#193). Clé par envoi et contenu, sans conserver le jeton du navigateur.
-- Les anciennes demandes et les clients sans jeton gardent NULL.
ALTER TABLE "quote_requests" ADD COLUMN IF NOT EXISTS "submission_key" text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "quote_requests_submission_key_uq" ON "quote_requests" ("submission_key");
