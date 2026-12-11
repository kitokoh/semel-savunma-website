-- Langue du client : les e-mails de suivi de commande partent désormais dans la
-- langue qu'il a choisie sur le site, au lieu du turc ou du français par défaut.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "locale" text NOT NULL DEFAULT 'tr';
