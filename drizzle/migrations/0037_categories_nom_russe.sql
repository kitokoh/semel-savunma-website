-- ── Nom russe des rameaux de plateforme ─────────────────────────────────────
--
-- `product_categories` porte le nom en turc, français, anglais et arabe ; la
-- colonne `name_ru` manquait, si bien que la liste des plateformes (accueil,
-- catalogue, fiche produit) restait turque en russe.
--
-- Les noms sont ceux du site (désignations de plateformes : M113, HMMWV…) ou
-- leur forme russe usuelle ; « Diğer Ürünler » → « Прочие изделия ».
-- Rejouable : `ADD COLUMN IF NOT EXISTS` et une mise à jour par slug.

ALTER TABLE "product_categories" ADD COLUMN IF NOT EXISTS "name_ru" text;
--> statement-breakpoint
UPDATE "product_categories" AS c SET "name_ru" = v.name
FROM (VALUES
  ('m-1117-serisi', 'Серия M-1117'),
  ('m48a5-m60-molf', 'M48A5 / M60 / MOLF'),
  ('5-ton', '5-TON'),
  ('abrams-m1a2', 'ABRAMS M1A2'),
  ('bradly-m2a2', 'BRADLEY M2A2'),
  ('hummer', 'Hummer'),
  ('hmmve', 'HMMWV'),
  ('kurtarma-araci-m51-m74-m88', 'Машина эвакуации, M51/M74/M88'),
  ('leo1a5', 'LEOPARD 1A5'),
  ('m-911-serisi', 'Серия M 911'),
  ('m-s-240gd', 'M/S 240GD'),
  ('m-s-290gdt', 'M/S 290GDT'),
  ('m-serisi-kamyonlar', 'Грузовики серии M'),
  ('m109-a1-a2-m110-a1-a2', 'M109 A1, A2 / M110 A1, A2'),
  ('m113-a1-a2-a3-m577-a2-m901', 'M113 A1, A2, A3 / M577 A2 / M901'),
  ('m198', 'M198'),
  ('m88a1-a2', 'M88A1, A2'),
  ('mrap-matv-ksa', 'MRAP (MATV KSA)'),
  ('diger-urunler', 'Прочие изделия'),
  ('excel-varsayilan-kategori', 'Общий каталог')
) AS v(slug, name) WHERE c."slug" = v.slug;
--> statement-breakpoint
-- Filet de sécurité : une catégorie créée depuis l'admin sans nom russe
-- reprend son nom anglais plutôt que de rester vide.
UPDATE "product_categories" SET "name_ru" = "name_en" WHERE "name_ru" IS NULL;
