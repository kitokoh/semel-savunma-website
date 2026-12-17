-- Ajout d'un identifiant code-barres facultatif, unique et indexé pour chaque référence.
-- La colonne est nullable afin de conserver toutes les références existantes sans
-- inventer de codes physiques qui ne seraient pas encore imprimés sur les pièces.
ALTER TABLE products ADD COLUMN IF NOT EXISTS barcode text;
CREATE UNIQUE INDEX IF NOT EXISTS products_barcode_uq ON products (barcode);
