-- Nom anglais des rameaux de plateforme.
--
-- `product_categories` portait le nom en turc, en français et en arabe, mais
-- pas en anglais : le catalogue anglais et la liste de filtres retombaient sur
-- le nom turc (« Diğer Ürünler », « M 911 Serisi »). La colonne `name_en`
-- reprend les libellés déjà traduits dans `name_fr` (mêmes mots en anglais pour
-- ces rameaux), sauf « Diğer Ürünler » → « Other Products ».
--
-- Rejouable : `ADD COLUMN IF NOT EXISTS` et une mise à jour par slug.

ALTER TABLE "product_categories" ADD COLUMN IF NOT EXISTS "name_en" text;
--> statement-breakpoint
UPDATE "product_categories" SET "name_en" = "name_fr" WHERE "name_en" IS NULL;
--> statement-breakpoint
UPDATE "product_categories" AS c SET "name_en" = v.name
FROM (VALUES
  ('m-1117-serisi', 'M-1117 Series'),
  ('m48a5-m60-molf', 'M48A5 / M60 / MOLF'),
  ('5-ton', '5-TON'),
  ('abrams-m1a2', 'ABRAMS M1A2'),
  ('bradly-m2a2', 'BRADLEY M2A2'),
  ('hummer', 'Hummer'),
  ('hmmve', 'HMMWV'),
  ('kurtarma-araci-m51-m74-m88', 'Recovery Vehicle, M51/M74/M88'),
  ('leo1a5', 'LEOPARD 1A5'),
  ('m-911-serisi', 'M 911 Series'),
  ('m-s-240gd', 'M/S 240GD'),
  ('m-s-290gdt', 'M/S 290GDT'),
  ('m-serisi-kamyonlar', 'M Series Trucks'),
  ('m109-a1-a2-m110-a1-a2', 'M109 A1, A2 / M110 A1, A2'),
  ('m113-a1-a2-a3-m577-a2-m901', 'M113 A1, A2, A3 / M577 A2 / M901'),
  ('m198', 'M198'),
  ('m88a1-a2', 'M88A1, A2'),
  ('mrap-matv-ksa', 'MRAP (MATV KSA)'),
  ('diger-urunler', 'Other Products'),
  ('excel-varsayilan-kategori', 'General Catalogue')
) AS v(slug, name) WHERE c."slug" = v.slug;
--> statement-breakpoint
ALTER TABLE "product_categories" ALTER COLUMN "name_en" SET NOT NULL;
