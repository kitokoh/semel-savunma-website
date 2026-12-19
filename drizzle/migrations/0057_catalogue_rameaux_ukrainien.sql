-- DATA-SAFETY-REVIEWED: product_categories, name_uk vide pour 21 slugs. Sauvegarde pg_dump predeploy avant migration. En cas de retour arrière, restaurer la sauvegarde dans une base séparée, puis rétablir uniquement la colonne concernée par slug si elle contient encore la valeur de cette migration.
-- Noms de rameaux en ukrainien.
--
-- La colonne `product_categories.name_uk` existe depuis 0054 mais n'a jamais été
-- remplie : sur une page ukrainienne, les 21 rameaux du catalogue s'affichaient
-- en anglais (repli de `categoryName`). Les désignations de véhicule sont des
-- noms propres (M-1117, ABRAMS M1A2, HMMWV…) et restent identiques ; les six
-- libellés génériques sont traduits.
--
-- `WHERE name_uk IS NULL OR name_uk = ''` : une valeur déjà saisie en
-- administration n'est jamais écrasée.

UPDATE product_categories SET name_uk = 'Серія M-1117' WHERE slug = 'm-1117-serisi' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'M48A5 / M60 / MOLF' WHERE slug = 'm48a5-m60-molf' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = '5-TON' WHERE slug = '5-ton' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'ABRAMS M1A2' WHERE slug = 'abrams-m1a2' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'BRADLEY M2A2' WHERE slug = 'bradly-m2a2' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'Hummer' WHERE slug = 'hummer' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'HMMWV' WHERE slug = 'hmmve' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'Машина евакуації, M51/M74/M88' WHERE slug = 'kurtarma-araci-m51-m74-m88' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'LEOPARD 1A5' WHERE slug = 'leo1a5' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'Серія M 911' WHERE slug = 'm-911-serisi' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'M/S 240GD' WHERE slug = 'm-s-240gd' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'M/S 290GDT' WHERE slug = 'm-s-290gdt' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'Вантажівки серії M' WHERE slug = 'm-serisi-kamyonlar' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'M109 A1, A2 / M110 A1, A2' WHERE slug = 'm109-a1-a2-m110-a1-a2' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'M113 A1, A2, A3 / M577 A2 / M901' WHERE slug = 'm113-a1-a2-a3-m577-a2-m901' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'M198' WHERE slug = 'm198' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'M88A1, A2' WHERE slug = 'm88a1-a2' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'MRAP (MATV KSA)' WHERE slug = 'mrap-matv-ksa' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'Інші вироби' WHERE slug = 'diger-urunler' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'Загальний каталог' WHERE slug = 'excel-varsayilan-kategori' AND coalesce(name_uk, '') = '';
UPDATE product_categories SET name_uk = 'Програмні рішення' WHERE slug = 'yazilim-cozumleri' AND coalesce(name_uk, '') = '';
