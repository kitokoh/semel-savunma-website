-- Noms français des rameaux génériques du catalogue.
--
-- `product_categories.name_fr` était rempli avec l'anglais pour quatre rameaux
-- génériques : la page /fr/urunler affichait « Other Products », « General
-- Catalogue » et « M Series Trucks ». Seules les valeurs identiques à
-- l'anglais sont corrigées : une traduction déjà saisie n'est jamais touchée.

UPDATE product_categories SET name_fr = 'Autres produits' WHERE slug = 'diger-urunler' AND name_fr = name_en;
UPDATE product_categories SET name_fr = 'Catalogue général' WHERE slug = 'excel-varsayilan-kategori' AND name_fr = name_en;
UPDATE product_categories SET name_fr = 'Camions de la série M' WHERE slug = 'm-serisi-kamyonlar' AND name_fr = name_en;
