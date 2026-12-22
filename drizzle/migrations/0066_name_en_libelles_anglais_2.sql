-- DATA-SAFETY-REVIEWED: Only unchanged 0061 rows with an empty English name.
-- Use the pre-deploy dump in a separate database to compare IDs and values
-- before any rollback. Never clear names with a catalogue-wide UPDATE.
-- Frozen list of 11 original (code, sort_order, name_tr) tuples from 0061.
-- No guesses based on ASCII, language fragments or a customer-entered name.
UPDATE products AS p
SET name_en = replace(replace(replace(p.name_tr, '&#8221;', '”'), '&#8211;', '–'), '&#8243;', '″')
FROM (VALUES
  ('1005006072402', 3485, 'CABLE ASSEMBLY,SPECIAL PURPOSE,E'),
  ('2590009711556', 3958, 'CABLEASSEMBLY,SPEC'),
  ('4730009374264', 4829, 'ELBOW,AIR VENTILATOR'),
  ('5935011836492', 5202, 'CLAMP,CABLE,ELECTRICAL CONNECTOR'),
  ('5995010249296', 5246, 'CABLE ASSEMBLY,SPECIAL PURPOSE,E'),
  ('5995010934307', 5247, 'CABLE ASSEMBLY,POWER'),
  ('6145231125328', 5276, 'CABLE.'),
  ('6150011117786', 5283, 'CABLE ASSEMBLY-SWITCH,ELECTRICAL'),
  ('6150121782211', 5289, 'CABLE ASSEMBLY,POWER,ELECTRICAL'),
  ('6150123377703', 5293, 'CABLE'),
  ('6760012577297', 5368, 'CABLE ASSY,CAMERA')
) AS imported(code, original_order, source_label)
WHERE p.name_en IS NULL
  AND p.code = imported.code
  AND p.stock_code = imported.code
  AND p.sort_order = imported.original_order
  AND p.name_tr = imported.source_label
  AND p.updated_at = p.created_at;
