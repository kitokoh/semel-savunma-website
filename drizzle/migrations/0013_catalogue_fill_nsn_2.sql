-- Deux fiches dont le code stock d'origine n'est pas le NSN : on les rattache
-- par leur code stock réel, relevé sur la fiche d'origine.
UPDATE products SET nsn = '4730-00-678-3303' WHERE code = '4730-00-678-3303' AND nsn IS NULL;
UPDATE products SET nsn = '5365-00-800-9928' WHERE code = '4GVJH8N796' AND nsn IS NULL;
