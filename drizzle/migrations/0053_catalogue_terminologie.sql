/**
 * Migration 0053 — Terminologie multilingue du catalogue.
 *
 * Trois tables :
 *   - `product_term_types`     : les familles de pièces (INC / FSG) du catalogue
 *                                d'origine, avec leur nom dans les six langues ;
 *   - `product_term_translations` : les libellés de pièces rencontrés tels quels
 *                                dans les noms (« HOSE ASSEMBLY », « DİŞLİ, DÜZ »…)
 *                                et leur traduction française / arabe / russe ;
 *   - `product_platforms`      : les plateformes (M113, LEOPARD 1A5…) avec leur
 *                                nom dans les six langues, pour remplacer les
 *                                libellés turcs restés dans la colonne
 *                                `products.platform`.
 *
 * Ces tables vivent en base, et non dans le code, pour que le service
 * traduction les lise à l'exécution et que l'administration puisse les
 * compléter : une fiche ajoutée plus tard profite de la terminologie déjà
 * validée.
 */

-- ── Familles de pièces ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "product_term_types" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "code" text NOT NULL,
  "name_tr" text NOT NULL,
  "name_fr" text,
  "name_en" text,
  "name_ar" text,
  "name_ru" text,
  "name_uk" text,
  "notes" text,
  "sort_order" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "product_term_types_code_uq" ON "product_term_types" ("code");

-- ── Libellés de pièces ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "product_term_translations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "source" text NOT NULL,
  "source_lang" text NOT NULL DEFAULT 'en',
  "type_code" text,
  "name_tr" text,
  "name_fr" text,
  "name_en" text,
  "name_ar" text,
  "name_ru" text,
  "name_uk" text,
  "notes" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "product_term_translations_source_uq" ON "product_term_translations" ("source");
CREATE INDEX IF NOT EXISTS "product_term_translations_type_idx" ON "product_term_translations" ("type_code");

-- ── Plateformes ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "product_platforms" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "source" text NOT NULL,
  "name_tr" text NOT NULL,
  "name_fr" text,
  "name_en" text,
  "name_ar" text,
  "name_ru" text,
  "name_uk" text,
  "sort_order" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "product_platforms_source_uq" ON "product_platforms" ("source");

-- ── Familles : base INC / FSG ──────────────────────────────────────────────
INSERT INTO "product_term_types" ("code", "name_tr", "name_fr", "name_en", "name_ar", "name_ru", "name_uk", "sort_order") VALUES
  ('mecanique',       'Mekanik',                  'Mécanique',                'Mechanical',                  'ميكانيكي',            'Механика',                 'Механіка',                    10),
  ('hydraulique',     'Hidrolik',                 'Hydraulique',              'Hydraulic',                   'هيدروليكي',           'Гидравлика',               'Гідравліка',                  20),
  ('electromecanique','Elektromekanik',           'Électromécanique',         'Electromechanical',           'كهروميكانيكي',        'Электромеханика',          'Електромеханіка',             30),
  ('moteur',          'Motor',                    'Moteur',                   'Engine',                      'محرك',                'Двигатель',                'Двигун',                      40),
  ('electronique',    'Elektronik',               'Électronique',             'Electronic',                  'إلكتروني',            'Электроника',              'Електроніка',                 50),
  ('structure',       'Yapı',                     'Structure',                'Structure',                   'هيكل',                'Конструкция',              'Конструкція',                 60),
  ('logiciel',        'Yazılım',                  'Logiciel',                 'Software',                    'برمجيات',             'Программное обеспечение',  'Програмне забезпечення',      70)
ON CONFLICT ("code") DO NOTHING;

-- ── Plateformes : libellés turcs du catalogue d'origine ────────────────────
INSERT INTO "product_platforms" ("source", "name_tr", "name_fr", "name_en", "name_ar", "name_ru", "name_uk", "sort_order") VALUES
  ('Diğer Ürünler',                'Diğer Ürünler',              'Autres produits',            'Other Products',             'منتجات أخرى',            'Прочие изделия',                'Інші вироби',                 10),
  ('M 911 Serisi',                 'M 911 Serisi',               'Série M 911',                'M 911 Series',               'سلسلة M 911',            'Серия M 911',                   'Серія M 911',                 20),
  ('M Serisi Kamyonlar',           'M Serisi Kamyonlar',         'Camions série M',            'M Series Trucks',            'شاحنات سلسلة M',         'Грузовики серии M',             'Вантажівки серії M',          30),
  ('Kurtarma Aracı, M51/M74/M88',  'Kurtarma Aracı, M51/M74/M88','Véhicule de récupération, M51/M74/M88', 'Recovery Vehicle, M51/M74/M88', 'مركبة استعادة، M51/M74/M88', 'Эвакуационная машина, M51/M74/M88', 'Евакуаційна машина, M51/M74/M88', 40),
  ('M-1117 Serisi',                'M-1117 Serisi',              'Série M-1117',               'M-1117 Series',              'سلسلة M-1117',           'Серия M-1117',                  'Серія M-1117',                50),
  ('M113 / M577',                  'M113 / M577',                'M113 / M577',                'M113 / M577',                'M113 / M577',            'M113 / M577',                   'M113 / M577',                 60),
  ('M60 / M48A5',                  'M60 / M48A5',                'M60 / M48A5',                'M60 / M48A5',                'M60 / M48A5',            'M60 / M48A5',                   'M60 / M48A5',                 70),
  ('M109 / M110',                  'M109 / M110',                'M109 / M110',                'M109 / M110',                'M109 / M110',            'M109 / M110',                   'M109 / M110',                 80),
  ('M939 / M923',                  'M939 / M923',                'M939 / M923',                'M939 / M923',                'M939 / M923',            'M939 / M923',                   'M939 / M923',                 90),
  ('M939 / HMMWV',                 'M939 / HMMWV',               'M939 / HMMWV',               'M939 / HMMWV',               'M939 / HMMWV',           'M939 / HMMWV',                  'M939 / HMMWV',               100),
  ('Software Solutions',           'Yazılım Çözümleri',          'Solutions logicielles',      'Software Solutions',         'حلول برمجية',            'Программные решения',           'Програмні рішення',          110)
ON CONFLICT ("source") DO NOTHING;
