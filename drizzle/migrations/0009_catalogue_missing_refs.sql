-- ── Références manquantes du catalogue d'origine ────────────────────────────
-- 30 fiches publiées sur messavunma.com (/urun/…) absentes de la migration
-- 0006. Relevées le 2026-12-05 depuis le sitemap produit du site d'origine.
-- Le nom et le code stock viennent de la fiche ; lorsque la fiche d'origine
-- affiche une autre référence (incohérence du site), le nom est repris du slug.
-- Idempotent : ON CONFLICT DO NOTHING sur le code stock.

INSERT INTO products (code, nsn, part_number, stock_code, category, platform, category_slugs, name_tr, name_fr, name_ar, active, sort_order) VALUES
  ('1015001339581','1015-00-133-9581',NULL,'1015001339581','mecanique','Diğer Ürünler',ARRAY['m48a5-m60-molf']::text[],'VALF GOVDESI TERTIBATI','VALF GOVDESI TERTIBATI','VALF GOVDESI TERTIBATI',true,0),
  ('3TDHVRY1H4','2510-01-488-5554',NULL,'3TDHVRY1H4','mecanique','Diğer Ürünler',ARRAY['diger-urunler']::text[],'LEAF SPRING ASSEMBLY','LEAF SPRING ASSEMBLY','LEAF SPRING ASSEMBLY',true,0),
  ('2510231115036','2510-23-111-5036',NULL,'2510231115036','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'2510-23-111-5036','2510-23-111-5036','2510-23-111-5036',true,0),
  ('2510231131044','2510-23-113-1044',NULL,'2510231131044','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'SILECEK TUTUCU','SILECEK TUTUCU','SILECEK TUTUCU',true,0),
  ('2510231136913','2510-23-113-6913',NULL,'2510231136913','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'M APE Y KP HPEI','M APE Y KP HPEI','M APE Y KP HPEI',true,0),
  ('2520007359078','2520-00-735-9078',NULL,'2520007359078','mecanique','Diğer Ürünler',ARRAY['m109-a1-a2-m110-a1-a2']::text[],'DISLI MAHMUZ','DISLI MAHMUZ','DISLI MAHMUZ',true,0),
  ('2530011863740','2530-01-186-3740',NULL,'2530011863740','mecanique','Diğer Ürünler',ARRAY['hummer']::text[],'ROT BASI DIREKSIYON','ROT BASI DIREKSIYON','ROT BASI DIREKSIYON',true,0),
  ('2530231129899','2530-23-112-9899',NULL,'2530231129899','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'FREN SEVRO','FREN SEVRO','FREN SEVRO',true,0),
  ('2815123556070','2815-12-355-6070',NULL,'2815123556070','mecanique','Diğer Ürünler',ARRAY['m-s-290gdt']::text[],'2815-12-355-6070','2815-12-355-6070','2815-12-355-6070',true,0),
  ('2910231114142','2910-23-111-4142',NULL,'2910231114142','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'ANTIBAPA ANT IA','ANTIBAPA ANT IA','ANTIBAPA ANT IA',true,0),
  ('2910231114295','2910-23-111-4295',NULL,'2910231114295','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'2910-23-111-4295','2910-23-111-4295','2910-23-111-4295',true,0),
  ('2930231123971','2930-23-112-3971',NULL,'2930231123971','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'CEKIRDEK RADYATOR','CEKIRDEK RADYATOR','CEKIRDEK RADYATOR',true,0),
  ('2940231114409','2940-23-111-4409',NULL,'2940231114409','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'HAVA FILTRESI','HAVA FILTRESI','HAVA FILTRESI',true,0),
  ('3120015136934','3120-01-513-6934',NULL,'3120015136934','mecanique','Diğer Ürünler',ARRAY['m-1117-serisi']::text[],'RULMAN SETI KOVAN STD','RULMAN SETI KOVAN STD','RULMAN SETI KOVAN STD',true,0),
  ('MPNH9PV29U','4730-00-575-0398',NULL,'MPNH9PV29U','mecanique','Diğer Ürünler',ARRAY['diger-urunler']::text[],'DİRSEK,FLANŞTAN HORTUMA NSN: 4730-00-575-0398','DİRSEK,FLANŞTAN HORTUMA NSN: 4730-00-575-0398','DİRSEK,FLANŞTAN HORTUMA NSN: 4730-00-575-0398',true,0),
  ('4730007731253','4730-00-773-1253',NULL,'4730007731253','mecanique','Diğer Ürünler',ARRAY['m113-a1-a2-a3-m577-a2-m901']::text[],'DIRSEK HORTUM BORUSU','DIRSEK HORTUM BORUSU','DIRSEK HORTUM BORUSU',true,0),
  ('WLDA6FAJXC','5305-00-269-3237',NULL,'WLDA6FAJXC','mecanique','Diğer Ürünler',ARRAY['diger-urunler']::text[],'HEXAGON HEAD CAP SCREW','HEXAGON HEAD CAP SCREW','HEXAGON HEAD CAP SCREW',true,0),
  ('5310006559975','5310-00-655-9975',NULL,'5310006559975','mecanique','Diğer Ürünler',ARRAY['m48a5-m60-molf']::text[],'SOMUN KENDINDEN KILITLI PLAKA','SOMUN KENDINDEN KILITLI PLAKA','SOMUN KENDINDEN KILITLI PLAKA',true,0),
  ('S4PFXF3NH6','5310-00-854-6481',NULL,'S4PFXF3NH6','mecanique','Diğer Ürünler',ARRAY['diger-urunler']::text[],'DOUBLE HEXAGON SELF LOCKING','DOUBLE HEXAGON SELF LOCKING','DOUBLE HEXAGON SELF LOCKING',true,0),
  ('5330012984850','5330-01-298-4850',NULL,'5330012984850','mecanique','Diğer Ürünler',ARRAY['m48a5-m60-molf']::text[],'CONTA','CONTA','CONTA',true,0),
  ('5340004024435','5340-00-402-4435',NULL,'5340004024435','mecanique','Diğer Ürünler',ARRAY['m48a5-m60-molf']::text[],'KAYIS ISTINAT','KAYIS ISTINAT','KAYIS ISTINAT',true,0),
  ('5900000360043','5900-00-036-0043',NULL,'5900000360043','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'ANA SILINDIR FRENLER','ANA SILINDIR FRENLER','ANA SILINDIR FRENLER',true,0),
  ('C9P2R5QQGY','5945-00-463-2906',NULL,'C9P2R5QQGY','mecanique','Diğer Ürünler',ARRAY['roleler']::text[],'M5757 23 004 NSN 5945 00 463 2906 ROLE ELEKTROMANYETIK','M5757 23 004 NSN 5945 00 463 2906 ROLE ELEKTROMANYETIK','M5757 23 004 NSN 5945 00 463 2906 ROLE ELEKTROMANYETIK',true,0),
  ('GP1X591M8W','5945-01-478-2482',NULL,'GP1X591M8W','mecanique','Diğer Ürünler',ARRAY['roleler']::text[],'W7PCX 5 ELEKTROMANYETIK ROLE','W7PCX 5 ELEKTROMANYETIK ROLE','W7PCX 5 ELEKTROMANYETIK ROLE',true,0),
  ('QV87XHZ2ER','5945-14-364-1792',NULL,'QV87XHZ2ER','mecanique','Diğer Ürünler',ARRAY['roleler']::text[],'ES210 143B ROLE','ES210 143B ROLE','ES210 143B ROLE',true,0),
  ('7NXGN7GQED','5945-27-056-0241',NULL,'7NXGN7GQED','mecanique','Diğer Ürünler',ARRAY['roleler']::text[],'6JRXM 2 II28 ROLE ELEKTROMANYETIK','6JRXM 2 II28 ROLE ELEKTROMANYETIK','6JRXM 2 II28 ROLE ELEKTROMANYETIK',true,0),
  ('6220231109477','6220-23-110-9477',NULL,'6220231109477','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'LAMBA STOP FLASORU KUYRUK LAMBASI','LAMBA STOP FLASORU KUYRUK LAMBASI','LAMBA STOP FLASORU KUYRUK LAMBASI',true,0),
  ('6220231112268','6220-23-111-2268',NULL,'6220231112268','mecanique','Diğer Ürünler',ARRAY['steyr-680m']::text[],'ON ISIK','ON ISIK','ON ISIK',true,0),
  ('6YS2PWS58V','6615-01-010-3272',NULL,'6YS2PWS58V','mecanique','Diğer Ürünler',ARRAY['diger-urunler']::text[],'RATE GYROSCOPE','RATE GYROSCOPE','RATE GYROSCOPE',true,0),
  ('GN4SBESXKS','6615-01-072-8152',NULL,'GN4SBESXKS','mecanique','Diğer Ürünler',ARRAY['diger-urunler']::text[],'GYROSCOPE','GYROSCOPE','GYROSCOPE',true,0)
ON CONFLICT (code) DO NOTHING;
