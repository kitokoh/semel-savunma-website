-- DATA-SAFETY-REVIEWED: Fill blank NSNs only for 13 active code and P/N pairs. Verify backup before release. Restore previous values by ID only if unchanged, after checking dependent references.
LOCK TABLE products IN SHARE ROW EXCLUSIVE MODE;
UPDATE products AS p SET nsn = v.nsn
FROM (VALUES
  ('STK-07D1PKYY', '12360840-1, 12841925', '6240-01-284-1925'),
  ('STK-3CV6R0F9', '20510266-1, 12873180', '2930-01-287-3180'),
  ('STK-4XVIPOV8', '65105-04, 10894891', '4320-01-089-4891'),
  ('STK-503NIU4G', '12277069-1, 11307943', '2510-01-130-7943'),
  ('STK-AOAXOUG9', 'SC5180-90-CL-N26, 1777033', '5180-00-177-7033'),
  ('STK-BQYVDGQA', 'MS39181-3, 3509761', '4730-00-350-9761'),
  ('STK-CTHJXI9V', '12277069-2, 11307944', '2510-01-130-7944'),
  ('STK-FGDNIQGQ', '11664388-4, 14438097', '2590-01-443-8097'),
  ('STK-FU991Y2M', '9376467-1, 13081858', '4820-01-308-1858'),
  ('STK-H5CDYBPN', '12469073-2, 14582609', '2590-01-458-2609'),
  ('STK-HA14SN3P', '12386631-1, 15626264', '6115-01-562-6264'),
  ('STK-L7B0ULLL', '12B470000-1, 14830249', '5180-01-483-0249'),
  ('STK-L8NE8AKN', '12339359-18, 13214482', '3030-01-321-4482')
) AS v(code, part_number, nsn)
WHERE p.active AND p.code=v.code AND p.part_number=v.part_number
  AND nullif(btrim(p.nsn),'') IS NULL
  AND NOT EXISTS (SELECT 1 FROM products other
    WHERE regexp_replace(other.nsn,'[^0-9]','','g')=replace(v.nsn,'-',''));
