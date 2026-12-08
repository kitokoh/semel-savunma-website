-- Ancienne marque retirée du contenu servi.
--
-- Les migrations déjà appliquées ne se réécrivent pas : le seed `0004` a été
-- corrigé pour une installation neuve, et cette migration fait la même chose sur
-- les bases existantes. Elle ne touche que les textes qui portent encore
-- l'ancien nom de marque (« MES Savunma ») ou l'ancienne adresse e-mail
-- (`info@messavunma.com`), et laisse intacts les textes déjà corrigés.
--
-- La raison sociale (« MES ARGE SAVUNMA YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ »)
-- n'est pas touchée : c'est la dénomination au registre du commerce, reprise du
-- site d'origine et citée comme telle dans les mentions légales.

-- 1. Réglage « nom de l'entreprise ».
UPDATE site_settings
   SET value = 'Semel Savunma', updated_at = now()
 WHERE key = 'company.name' AND value LIKE '%MES Savunma%';
--> statement-breakpoint

-- 2. Ancienne adresse e-mail.
UPDATE site_settings
   SET value = 'info@semelsavunma.com', updated_at = now()
 WHERE key = 'contact.email' AND value LIKE '%messavunma.com%';
--> statement-breakpoint

-- 3. Contenu éditorial (accroches, textes, messages du compte client).
UPDATE content_entries
   SET value = replace(value, 'MES Savunma', 'Semel Savunma'), updated_at = now()
 WHERE value LIKE '%MES Savunma%';
--> statement-breakpoint

UPDATE content_entries
   SET value = replace(value, 'info@messavunma.com', 'info@semelsavunma.com'), updated_at = now()
 WHERE value LIKE '%info@messavunma.com%';
