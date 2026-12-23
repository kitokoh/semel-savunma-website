-- DATA-SAFETY-REVIEWED: Five active references only, matching exact imported labels or empty fields. Verify SQL backup before release. Restore by ID from a separate backup only when labels still match this patch.
UPDATE products p
SET name_en = CASE WHEN nullif(btrim(p.name_en),'') IS NULL OR p.name_en = v.truncated THEN v.ref ELSE p.name_en END,
    name_ru = CASE WHEN nullif(btrim(p.name_ru),'') IS NULL THEN v.ru ELSE p.name_ru END,
    name_uk = CASE WHEN nullif(btrim(p.name_uk),'') IS NULL THEN v.uk ELSE p.name_uk END
FROM (VALUES
  ('A11647','CPR-104420-3-17','CPR-00--7','CPR-104420-3-17','CPR-104420-3-17'),
  ('A11648','CPR-104420-3-20','CPR-00--0','CPR-104420-3-20','CPR-104420-3-20'),
  ('2465130940948','P/N:2465130948',NULL,'Номер детали 2465130948','Номер деталі 2465130948')
) AS v(code,ref,truncated,ru,uk)
WHERE p.active AND p.code=v.code AND p.name_tr=v.ref
  AND replace(p.part_number,' ','')=replace(v.ref,'P/N:','')
  AND (nullif(btrim(p.name_en),'') IS NULL OR p.name_en=v.truncated OR nullif(btrim(p.name_ru),'') IS NULL OR nullif(btrim(p.name_uk),'') IS NULL);

--> statement-breakpoint
UPDATE products p
SET name_tr = CASE WHEN p.name_tr IN (v.legacy,v.platform) THEN v.tr ELSE p.name_tr END,
    name_fr = CASE WHEN p.name_fr IN (v.legacy,v.platform) THEN v.fr ELSE p.name_fr END,
    name_ar = CASE WHEN p.name_ar=v.legacy THEN v.ar ELSE p.name_ar END,
    name_ru = CASE WHEN nullif(btrim(p.name_ru),'') IS NULL THEN v.ru ELSE p.name_ru END,
    name_uk = CASE WHEN nullif(btrim(p.name_uk),'') IS NULL THEN v.uk ELSE p.name_uk END
FROM (VALUES
  ('2815013076399','MS290GD','OΔHΓOΣ BAΛBIΔΩN MS290GD','VALVE GUIDE MS290GD',
   'Supap kılavuzu MS290GD','Guide de soupape MS290GD','دليل صمام MS290GD','Направляющая клапана MS290GD','Напрямна клапана MS290GD'),
  ('3040005728274','M113','AΞONAΣ KIBΩTIOY TAXYTHTΩN M113','TRANSMISSION GEARBOX SHAFT M113',
   'Şanzıman mili M113','Arbre de boîte de vitesses M113','عمود ناقل الحركة M113','Вал коробки передач M113','Вал коробки передач M113')
) AS v(code,platform,legacy,en,tr,fr,ar,ru,uk)
WHERE p.active AND p.code=v.code AND p.name_en=v.en
  AND (p.name_tr IN (v.legacy,v.platform) OR p.name_fr IN (v.legacy,v.platform) OR p.name_ar=v.legacy
    OR nullif(btrim(p.name_ru),'') IS NULL OR nullif(btrim(p.name_uk),'') IS NULL);
