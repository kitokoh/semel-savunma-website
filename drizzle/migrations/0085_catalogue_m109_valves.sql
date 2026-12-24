-- DATA-SAFETY-REVIEWED: limite toute mise à jour aux deux NSN fournis et insère uniquement les NSN absents. Sauvegarde pg_dump production avant déploiement. Retour arrière après contrôle des ID et chemins actuels : supprimer uniquement les deux lignes créées par les NSN ci-dessous ou restaurer les valeurs précédentes par ID si une fiche existait avant migration.
-- Deux composants de l'ensemble by-pass M109, séparés visuellement dans le visuel partagé.
-- Sources de désignation et P/N : docs/catalogue-deux-nsn-m109.md
-- Idempotent : met à jour les fiches NSN déjà présentes ou insère uniquement si absentes.
WITH source AS (
  SELECT * FROM (VALUES
    ('4810001778345', '4810-00-177-8345', '10921563', 'SOLENOID VALVE', 'Électrovanne', 'Válvula solenoide', 'صمام لولبي', 'Электромагнитный клапан', 'Електромагнітний клапан', 'mecanique', 'Electrovanne à solénoïde. Références associées : 10921563 et 61451. Composant de l’ensemble de soupape de dérivation M109.', 'Solenoid-operated valve. Associated part numbers: 10921563 and 61451. Component of the M109 bypass-valve assembly.', 'Selenoid kumandalı valf. İlişkili parça numaraları: 10921563 ve 61451. M109 by-pass valf grubunun bileşenidir.', 'صمام يعمل بملف لولبي. أرقام القطع المرتبطة: 10921563 و61451. مكوّن من مجموعة صمام التجاوز M109.', 'Клапан с электромагнитным управлением. Связанные номера деталей: 10921563 и 61451. Компонент узла перепускного клапана M109.', 'Клапан з електромагнітним керуванням. Пов’язані номери деталей: 10921563 і 61451. Компонент вузла перепускного клапана M109.'),
    ('2520004751278', '2520-00-475-1278', '10921565', 'BODY, VALVE, BYPASS', 'Corps de soupape de dérivation', 'By-pass valf gövdesi', 'جسم صمام التجاوز', 'Корпус перепускного клапана', 'Корпус перепускного клапана', 'mecanique', 'Corps de soupape de dérivation. Références associées : 10921565 et 61958. Composant de l’ensemble de soupape de dérivation M109.', 'Bypass valve body. Associated part numbers: 10921565 and 61958. Component of the M109 bypass-valve assembly.', 'By-pass valf gövdesi. İlişkili parça numaraları: 10921565 ve 61958. M109 by-pass valf grubunun bileşenidir.', 'جسم صمام التجاوز. أرقام القطع المرتبطة: 10921565 و61958. مكوّن من مجموعة صمام التجاوز M109.', 'Корпус перепускного клапана. Связанные номера деталей: 10921565 и 61958. Компонент узла перепускного клапана M109.', 'Корпус перепускного клапана. Пов’язані номери деталей: 10921565 і 61958. Компонент вузла перепускного клапана M109.')
  ) AS v(code, nsn, part_number, name_en, name_fr, name_tr, name_ar, name_ru, name_uk, category, spec_fr, spec_en, spec_tr, spec_ar, spec_ru, spec_uk)
), updated AS (
  UPDATE products p SET
    part_number=s.part_number, category=s.category, platform='M109',
    name_en=s.name_en, name_fr=s.name_fr, name_tr=s.name_tr, name_ar=s.name_ar, name_ru=s.name_ru, name_uk=s.name_uk,
    spec_fr=s.spec_fr, spec_en=s.spec_en, spec_tr=s.spec_tr, spec_ar=s.spec_ar, spec_ru=s.spec_ru, spec_uk=s.spec_uk,
    image_key='/images/products/nsn-assembly-4810-00-177-8345-2520-00-475-1278.png', active=true, updated_at=now()
  FROM source s
  WHERE regexp_replace(coalesce(p.nsn,''), '[^0-9]', '', 'g')=s.code
  RETURNING p.code
)
INSERT INTO products (code, nsn, part_number, category, platform, name_tr, name_fr, name_ar, name_en, name_ru, name_uk, spec_tr, spec_fr, spec_ar, spec_en, spec_ru, spec_uk, image_key, active, sort_order)
SELECT s.code, s.nsn, s.part_number, s.category, 'M109', s.name_tr, s.name_fr, s.name_ar, s.name_en, s.name_ru, s.name_uk, s.spec_tr, s.spec_fr, s.spec_ar, s.spec_en, s.spec_ru, s.spec_uk, '/images/products/nsn-assembly-4810-00-177-8345-2520-00-475-1278.png', true, 0
FROM source s
WHERE NOT EXISTS (SELECT 1 FROM products p WHERE regexp_replace(coalesce(p.nsn,''), '[^0-9]', '', 'g')=s.code)
ON CONFLICT (code) DO NOTHING;
