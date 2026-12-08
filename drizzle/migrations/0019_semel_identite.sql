-- Identité Semel Savunma : coordonnées réelles et date de mise à jour des fiches.
-- `products.updated_at` alimente le `<lastmod>` du sitemap : la date vient de la
-- vraie modification, pas d'une constante de build.
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
UPDATE "products" SET "updated_at" = "created_at";
--> statement-breakpoint

-- Coordonnées publiées : téléphone, adresse et e-mail de semelsavunma.com.
UPDATE "site_settings" SET "value" = 'info@semelsavunma.com', "updated_at" = now()
  WHERE "key" = 'contact.email';
--> statement-breakpoint
UPDATE "site_settings" SET "value" = '+90 532 345 18 74', "updated_at" = now()
  WHERE "key" = 'contact.phone';
--> statement-breakpoint
UPDATE "site_settings" SET "value" = 'Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B
Karatay / Konya, Türkiye', "updated_at" = now()
  WHERE "key" = 'contact.address';
--> statement-breakpoint

-- Contenu éditorial déjà saisi en base : anciennes coordonnées remplacées.
UPDATE "content_entries"
  SET "value" = replace("value", 'Fevziçakmak Mahallesi, 10560 Sokak, No: 5', 'Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B'), "updated_at" = now()
  WHERE "value" LIKE '%Fevziçakmak Mahallesi%';
--> statement-breakpoint
UPDATE "content_entries"
  SET "value" = replace("value", '+90 516 167 23 10', '+90 532 345 18 74'), "updated_at" = now()
  WHERE "value" LIKE '%+90 516 167 23 10%';
--> statement-breakpoint
UPDATE "content_entries"
  SET "value" = replace("value", 'info@messavunma.com', 'info@semelsavunma.com'), "updated_at" = now()
  WHERE "value" LIKE '%info@messavunma.com%';
--> statement-breakpoint

-- L'en-tête et le pied de page (adresse, téléphone, logo) ont changé pour tout
-- le site : chaque page fixe a réellement été mise à jour maintenant.
UPDATE "site_pages" SET "updated_at" = now();
