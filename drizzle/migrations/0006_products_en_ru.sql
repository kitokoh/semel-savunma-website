-- ── Catalogue : traductions EN / RU des 12 références ────────────────────────
-- Les colonnes name_en / name_ru / spec_en / spec_ru sont créées par 0005.
-- Ici on remplit le texte anglais et russe de chaque NSN publié. Les UPDATE
-- sont idempotents et ne touchent que les lignes encore vides, pour ne jamais
-- écraser une traduction corrigée depuis /admin/produits.
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "name_en" text;
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "name_ru" text;
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "spec_en" text;
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "spec_ru" text;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Electromagnetic relay',
  name_ru = 'Электромагнитное реле',
  spec_en = '24 V DC · sealed housing',
  spec_ru = '24 В пост. тока · герметичный корпус'
WHERE code = '5945007687083' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Electric starter motor',
  name_ru = 'Электрический стартер',
  spec_en = '24 V · motor group',
  spec_ru = '24 В · группа двигателя'
WHERE code = '2920011887438' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Turret rotation rate sensor',
  name_ru = 'Датчик скорости вращения башни',
  spec_en = 'Analog output · MIL-type connector',
  spec_ru = 'Аналоговый выход · разъём MIL'
WHERE code = '6110000688409' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Hour meter (totalizer)',
  name_ru = 'Счётчик моточасов (суммирующий)',
  spec_en = 'P/N 11640392',
  spec_ru = 'P/N 11640392'
WHERE code = '6645004205072' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Gunner selection control group',
  name_ru = 'Группа управления выбором наводчика',
  spec_en = 'P/N 11608361',
  spec_ru = 'P/N 11608361'
WHERE code = '6110000688498' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Electrical contact ring assembly',
  name_ru = 'Сборка электрического контактного кольца',
  spec_en = 'Mounting assembly',
  spec_ru = 'Монтажная сборка'
WHERE code = '5977004718632' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Relay group (10922694)',
  name_ru = 'Группа реле (10922694)',
  spec_en = 'P/N 10922694',
  spec_ru = 'P/N 10922694'
WHERE code = '5945000798667' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Rammer control group',
  name_ru = 'Группа управления досылателем',
  spec_en = 'Mechanical control group',
  spec_ru = 'Механическая группа управления'
WHERE code = '1025008329218' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Direct-acting shock absorber',
  name_ru = 'Амортизатор прямого действия',
  spec_en = 'Suspension group',
  spec_ru = 'Группа подвески'
WHERE code = '2510008016691' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Four-way control valve',
  name_ru = 'Четырёхходовой регулирующий клапан',
  spec_en = 'Hydraulic valve group',
  spec_ru = 'Группа гидравлического клапана'
WHERE code = '4820010206083' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Rotary pump',
  name_ru = 'Роторный насос',
  spec_en = 'Hydraulic pump group',
  spec_ru = 'Группа гидравлического насоса'
WHERE code = '4320006799159' AND name_en IS NULL;
--> statement-breakpoint

UPDATE products SET
  name_en = 'Amplifier demodulator assembly',
  name_ru = 'Сборка усилителя-демодулятора',
  spec_en = 'P/N 11608338',
  spec_ru = 'P/N 11608338'
WHERE code = '1015010103284' AND name_en IS NULL;
