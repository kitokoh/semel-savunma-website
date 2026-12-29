-- Idempotence du formulaire de contact (#193) : un double clic ou un rejeu
-- réseau réutilise le même identifiant d'envoi et ne crée qu'une demande.
-- Migration strictement additive : colonne nullable, les lignes existantes
-- gardent NULL et ne sont ni modifiées ni supprimées. Un index unique sur une
-- colonne nullable autorise plusieurs NULL (PostgreSQL).
ALTER TABLE "quote_requests" ADD COLUMN IF NOT EXISTS "submission_id" uuid;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "quote_requests_submission_id_uq" ON "quote_requests" ("submission_id");
