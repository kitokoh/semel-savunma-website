-- Only replace the exact imported pair. Keep inactive and edited records intact.
UPDATE products AS p
SET name_fr = v.new_fr, name_tr = v.new_tr
FROM (VALUES
  ('2530123377841', 'MASTER CYLINDER (ΚΥΛΙΝΔΡΟΣ ΚΥΡΙΟΣ ΠΕΔΗΣ (ΚΑΦ))', 'MASTER CYLINDER (ΚΥΛΙΝΔΡΟΣ ΚΥΡΙΟΣ ΠΕΔΗΣ (ΚΑΦ))', 'Maître-cylindre de frein', 'Fren ana silindiri'),
  ('5340123233727', 'ΣΥΓΚΡΑΤΗΤΗΡΑΣ ΣΩΛΗΝΩΝ 1-5', 'ΣΥΓΚΡΑΤΗΤΗΡΑΣ ΣΩΛΗΝΩΝ 1-5', 'Collier de serrage pour tuyaux 1-5', 'Boru kelepçesi 1-5'),
  ('5340123235165', 'ΣΥΓΚΡΑΤΗΤΗΡΑΣ ΣΩΛΗΝΩΝ 1-3', 'ΣΥΓΚΡΑΤΗΤΗΡΑΣ ΣΩΛΗΝΩΝ 1-3', 'Collier de serrage pour tuyaux 1-3', 'Boru kelepçesi 1-3'),
  ('2520123230820', 'ΔΙΣΚΟΣ ΟΠΙΣΘΕΝ', 'ΔΙΣΚΟΣ ΟΠΙΣΘΕΝ', 'Disque arrière', 'Arka disk'),
  ('2815123355663', 'ΠPOΘAΛAMOΣ ANAΦΛEΞHΣ', 'ΠPOΘAΛAMOΣ ANAΦΛEΞHΣ', 'Chambre de combustion', 'Yanma odası'),
  ('5365121932361', 'ΣΩΛHNAΣ AΠOΣTAΣHΣ', 'ΣΩΛHNAΣ AΠOΣTAΣHΣ', 'Tube entretoise', 'Ara boru'),
  ('A10010', 'ΣET ΣYMΠΛEKTH (ΔIΣKOΣ-ΠΛATΩ)', 'ΣET ΣYMΠΛEKTH (ΔIΣKOΣ-ΠΛATΩ)', 'Kit d’embrayage (disque et plateau)', 'Debriyaj seti (disk ve baskı plakası)')
) AS v(code, old_fr, old_tr, new_fr, new_tr)
WHERE p.active AND p.code = v.code
  AND p.name_fr = v.old_fr AND p.name_tr = v.old_tr;
