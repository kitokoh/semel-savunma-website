-- Colonnes ukrainiennes des fiches produit.
--
-- Le catalogue turc est la langue de référence ; l'ukrainien n'existait que
-- pour le lexique de terminologie et l'interface. La sixième langue du site
-- retombait donc sur l'anglais pour la désignation et la description d'une
-- fiche. Ces deux colonnes comblent ce manque.
--
-- Les valeurs existantes ne sont pas touchées : les colonnes naissent vides et
-- sont remplies par `scripts/localiser-catalogue.ts`, qui ne devine rien.

ALTER TABLE products ADD COLUMN IF NOT EXISTS name_uk text;
ALTER TABLE products ADD COLUMN IF NOT EXISTS spec_uk text;

-- Le nom du rameau (catégorie de plateforme) retombait aussi sur l'anglais.
ALTER TABLE product_categories ADD COLUMN IF NOT EXISTS name_uk text;
