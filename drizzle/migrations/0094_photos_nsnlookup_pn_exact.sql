-- DATA-SAFETY-REVIEWED: NSN et photo retenus seulement quand un P/N exact donne un NSN unique et une image source disponible.
-- Chaque UPDATE exige la fiche active, le code exact, le P/N exact, un NSN vide et une image vide.
-- Les photos source sont conservees avec leur watermark; aucune photo existante ni fiche produit n est supprimee.
-- Source images: NSN Lookup; only generated assets already present in client/public/images/products/nsnlookup.
UPDATE products
   SET nsn = '4330-01-189-1007', image_key = '/images/products/nsnlookup/nsnlookup-STK-0CCE64EF.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-0CCE64EF' AND part_number = '12339198, 11891007'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2590-01-460-8316', image_key = '/images/products/nsnlookup/nsnlookup-STK-0CRZT455.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-0CRZT455' AND part_number = '24200347, 14608316'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '6140-01-390-1969', image_key = '/images/products/nsnlookup/nsnlookup-STK-0QIQPPGX.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-0QIQPPGX' AND part_number = 'MS35000-2, 13901969'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4910-01-365-9304', image_key = '/images/products/nsnlookup/nsnlookup-STK-10SZ0VPM.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-10SZ0VPM' AND part_number = '7551383, 13659304'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '3030-01-466-9476', image_key = '/images/products/nsnlookup/nsnlookup-STK-19B1JABN.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-19B1JABN' AND part_number = '12469149-1, 14669476'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2520-01-478-0306', image_key = '/images/products/nsnlookup/nsnlookup-STK-2072JGS2.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2072JGS2' AND part_number = 'EX4855-1, 14780306'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2520-01-338-2703', image_key = '/images/products/nsnlookup/nsnlookup-STK-2KZHIBXL.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2KZHIBXL' AND part_number = '57K0709, 13382703'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4720-01-187-3386', image_key = '/images/products/nsnlookup/nsnlookup-STK-2OOFC2I1.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2OOFC2I1' AND part_number = '12339162, 11873386'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '3130-01-203-9870', image_key = '/images/products/nsnlookup/nsnlookup-STK-2WCLCIC7.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2WCLCIC7' AND part_number = '211415X, 12039870'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5310-01-123-6782', image_key = '/images/products/nsnlookup/nsnlookup-STK-32FPMN9K.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-32FPMN9K' AND part_number = '11672360, 11236782'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5365-01-271-1852', image_key = '/images/products/nsnlookup/nsnlookup-STK-3NTUYMKK.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-3NTUYMKK' AND part_number = '3901685, 12711852'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-00-434-6593', image_key = '/images/products/nsnlookup/nsnlookup-STK-3PZIYRKO.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-3PZIYRKO' AND part_number = '11683943-2, 4346593'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2520-01-474-5707', image_key = '/images/products/nsnlookup/nsnlookup-STK-3XPGDP2W.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-3XPGDP2W' AND part_number = '3449560, 14745707'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2920-01-180-8666', image_key = '/images/products/nsnlookup/nsnlookup-STK-44JTNLII.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-44JTNLII' AND part_number = 'AMA2004AS, 11808666'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '6680-01-185-3202', image_key = '/images/products/nsnlookup/nsnlookup-STK-48US2MNB.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-48US2MNB' AND part_number = '12339846, 11853202'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4720-01-188-1370', image_key = '/images/products/nsnlookup/nsnlookup-STK-4EAAFV7L.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-4EAAFV7L' AND part_number = '12339159, 11881370'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2520-01-115-2285', image_key = '/images/products/nsnlookup/nsnlookup-STK-4HNW2PSM.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-4HNW2PSM' AND part_number = '11669643, 11152285'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-00-410-1203', image_key = '/images/products/nsnlookup/nsnlookup-STK-4RLSHWPY.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-4RLSHWPY' AND part_number = '5704474, 4101203'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2520-01-112-2156', image_key = '/images/products/nsnlookup/nsnlookup-STK-4SJ909E4.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-4SJ909E4' AND part_number = '963-92-48-253, 11122156'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5330-01-525-7057', image_key = '/images/products/nsnlookup/nsnlookup-STK-51HC1RMB.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-51HC1RMB' AND part_number = '12339409, 11846500'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4730-01-568-0733', image_key = '/images/products/nsnlookup/nsnlookup-STK-54ZU8L2B.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-54ZU8L2B' AND part_number = '3536422, 15680733'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2520-01-204-7699', image_key = '/images/products/nsnlookup/nsnlookup-STK-59HNE3DK.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-59HNE3DK' AND part_number = '12338440-2, 12047699'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-374-7539', image_key = '/images/products/nsnlookup/nsnlookup-STK-5LXAVUZX.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-5LXAVUZX' AND part_number = '57K3194, 13747539'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2520-01-409-2512', image_key = '/images/products/nsnlookup/nsnlookup-STK-5SJNA3CS.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-5SJNA3CS' AND part_number = '12447125, 14092512'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-01-197-2160', image_key = '/images/products/nsnlookup/nsnlookup-STK-61VYXJRK.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-61VYXJRK' AND part_number = 'L-18-SV-5150-C-1, 11972160'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-268-8753', image_key = '/images/products/nsnlookup/nsnlookup-STK-66DG7PWR.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-66DG7PWR' AND part_number = '3802278, 12688753'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5310-01-457-9105', image_key = '/images/products/nsnlookup/nsnlookup-STK-6HDXAEOW.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6HDXAEOW' AND part_number = '1132TR, 14579105'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4820-00-332-0072', image_key = '/images/products/nsnlookup/nsnlookup-STK-6ONVV5MS.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6ONVV5MS' AND part_number = '7973512, 3320072'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5330-01-192-2037', image_key = '/images/products/nsnlookup/nsnlookup-STK-6QLVNCVB.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6QLVNCVB' AND part_number = '3909410, 11922037'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2910-01-168-7905', image_key = '/images/products/nsnlookup/nsnlookup-STK-7JHGS9K9.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-7JHGS9K9' AND part_number = '12342893, 11687905'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '6110-01-395-9585', image_key = '/images/products/nsnlookup/nsnlookup-STK-7NRWR97E.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-7NRWR97E' AND part_number = '12446779, 13959585'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '6105-01-014-4669', image_key = '/images/products/nsnlookup/nsnlookup-STK-8BEA8QMU.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8BEA8QMU' AND part_number = '11668642, 10144669'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-00-288-6169', image_key = '/images/products/nsnlookup/nsnlookup-STK-8ITQLC7N.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8ITQLC7N' AND part_number = '8758255, 2886169'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-271-9838', image_key = '/images/products/nsnlookup/nsnlookup-STK-8MLHMCBH.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8MLHMCBH' AND part_number = '2DR676, 12719838'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-271-5119', image_key = '/images/products/nsnlookup/nsnlookup-STK-8NXKKBS2.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8NXKKBS2' AND part_number = '3901383, 12715119'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4710-01-186-1016', image_key = '/images/products/nsnlookup/nsnlookup-STK-8QSM1AX1.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8QSM1AX1' AND part_number = '12338297, 11861016'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4720-00-577-7271', image_key = '/images/products/nsnlookup/nsnlookup-STK-984H5MO7.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-984H5MO7' AND part_number = 'C5-19-1893-20, 5777271'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2910-01-384-5304', image_key = '/images/products/nsnlookup/nsnlookup-STK-9AHZ3GFP.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9AHZ3GFP' AND part_number = '3074599, 13845304'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-290-1290', image_key = '/images/products/nsnlookup/nsnlookup-STK-9EASPYQB.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9EASPYQB' AND part_number = '57K0394, 12901290'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-01-346-9233', image_key = '/images/products/nsnlookup/nsnlookup-STK-9JC62I6J.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9JC62I6J' AND part_number = '12268550-1, 13469233'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '6110-00-467-4000', image_key = '/images/products/nsnlookup/nsnlookup-STK-9LZRJ3GI.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9LZRJ3GI' AND part_number = '11668583, 4674000'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5935-00-567-0128', image_key = '/images/products/nsnlookup/nsnlookup-STK-9QNZ3HYO.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9QNZ3HYO' AND part_number = '11682338, 5670128'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2920-00-000-0183', image_key = '/images/products/nsnlookup/nsnlookup-STK-9UD0ZRSA.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9UD0ZRSA' AND part_number = '12342944, 183'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '1240-00-443-1020', image_key = '/images/products/nsnlookup/nsnlookup-STK-A3P3WOF7.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-A3P3WOF7' AND part_number = '10559435, 4431020'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-01-554-8307', image_key = '/images/products/nsnlookup/nsnlookup-STK-A449DK4S.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-A449DK4S' AND part_number = '6030616, 15548307'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-00-978-2068', image_key = '/images/products/nsnlookup/nsnlookup-STK-AHONTOW0.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-AHONTOW0' AND part_number = '10916089, 9782068'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2940-01-110-2489', image_key = '/images/products/nsnlookup/nsnlookup-STK-AOC7CH7A.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-AOC7CH7A' AND part_number = 'PH3519, 11102489'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-01-124-6530', image_key = '/images/products/nsnlookup/nsnlookup-STK-ATM69SW2.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ATM69SW2' AND part_number = 'A-3211-K-2871, 11246530'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2930-00-134-4709', image_key = '/images/products/nsnlookup/nsnlookup-STK-CKU52B3Y.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-CKU52B3Y' AND part_number = '11664460, 1344709'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2920-00-830-6660', image_key = '/images/products/nsnlookup/nsnlookup-STK-CM4QIZJZ.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-CM4QIZJZ' AND part_number = '10889713, 8306660'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4730-01-572-1023', image_key = '/images/products/nsnlookup/nsnlookup-STK-CMYBRP66.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-CMYBRP66' AND part_number = '3536394, 15721023'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5930-00-903-0783', image_key = '/images/products/nsnlookup/nsnlookup-STK-CN8VONFP.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-CN8VONFP' AND part_number = '11590942, 9030783'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-00-701-3976', image_key = '/images/products/nsnlookup/nsnlookup-STK-D6EAFMCV.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-D6EAFMCV' AND part_number = '7013976, 7013976'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-058-0924', image_key = '/images/products/nsnlookup/nsnlookup-STK-DS13ZLLQ.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-DS13ZLLQ' AND part_number = '8923342, 10580924'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2540-00-788-5637', image_key = '/images/products/nsnlookup/nsnlookup-STK-EF3VPA5U.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EF3VPA5U' AND part_number = 'MS53015-2, 7885637'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-00-150-5897', image_key = '/images/products/nsnlookup/nsnlookup-STK-EKZNOH2T.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EKZNOH2T' AND part_number = '11645125, 1505897'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2540-00-933-8645', image_key = '/images/products/nsnlookup/nsnlookup-STK-ER4SYZRK.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ER4SYZRK' AND part_number = '11608799, 9338645'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '3940-01-204-2698', image_key = '/images/products/nsnlookup/nsnlookup-STK-ERA95SGF.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ERA95SGF' AND part_number = '12304897, 12042698'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4710-01-358-6397', image_key = '/images/products/nsnlookup/nsnlookup-STK-EX8KZDKA.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EX8KZDKA' AND part_number = '12342747, 13586397'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2990-01-446-5359', image_key = '/images/products/nsnlookup/nsnlookup-STK-F3ZLRRKI.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-F3ZLRRKI' AND part_number = '3802127, 14465359'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-01-333-6068', image_key = '/images/products/nsnlookup/nsnlookup-STK-GHKH6USQ.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-GHKH6USQ' AND part_number = '12173602-02, 13336068'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2510-01-205-6089', image_key = '/images/products/nsnlookup/nsnlookup-STK-GK0GV6P7.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-GK0GV6P7' AND part_number = '12338312, 12056089'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2540-01-108-9114', image_key = '/images/products/nsnlookup/nsnlookup-STK-GL17A2EJ.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-GL17A2EJ' AND part_number = '11663385-1, 11089114'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5945-01-268-3371', image_key = '/images/products/nsnlookup/nsnlookup-STK-GP8FX5GP.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-GP8FX5GP' AND part_number = '9380065, 12683371'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5330-01-434-8611', image_key = '/images/products/nsnlookup/nsnlookup-STK-GPZABY4X.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-GPZABY4X' AND part_number = '14028916, 11487497'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-01-417-4908', image_key = '/images/products/nsnlookup/nsnlookup-STK-GQT2RDFL.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-GQT2RDFL' AND part_number = '12460177, 14174908'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5935-00-368-4857', image_key = '/images/products/nsnlookup/nsnlookup-STK-HBGFSUL3.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-HBGFSUL3' AND part_number = '7720490, 3684857'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2520-01-292-2992', image_key = '/images/products/nsnlookup/nsnlookup-STK-HXFWSDWQ.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-HXFWSDWQ' AND part_number = '3066146, 12922992'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-435-5474', image_key = '/images/products/nsnlookup/nsnlookup-STK-I0DQYR90.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-I0DQYR90' AND part_number = '3802404, 14355474'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '6685-01-444-9478', image_key = '/images/products/nsnlookup/nsnlookup-STK-IDEKRZ0F.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-IDEKRZ0F' AND part_number = '12551497, 14449478'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '6130-01-059-8344', image_key = '/images/products/nsnlookup/nsnlookup-STK-IKDR3GWO.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-IKDR3GWO' AND part_number = '11746916, 10598344'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2540-00-693-0602', image_key = '/images/products/nsnlookup/nsnlookup-STK-IRQTO5F5.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-IRQTO5F5' AND part_number = '7373289, 6930602'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4820-01-107-9695', image_key = '/images/products/nsnlookup/nsnlookup-STK-ISH8CGD1.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ISH8CGD1' AND part_number = '11669105, 11079695'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2910-01-399-1848', image_key = '/images/products/nsnlookup/nsnlookup-STK-ISN8DC1N.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ISN8DC1N' AND part_number = '10233973, 13991848'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4820-00-535-6483', image_key = '/images/products/nsnlookup/nsnlookup-STK-JT8SW8N7.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-JT8SW8N7' AND part_number = 'M6164-2, 5356483'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5930-00-307-8856', image_key = '/images/products/nsnlookup/nsnlookup-STK-KXHGHMLA.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-KXHGHMLA' AND part_number = 'MS51113-1, 3078856'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4910-01-086-1681', image_key = '/images/products/nsnlookup/nsnlookup-STK-L0F6UKY7.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-L0F6UKY7' AND part_number = '12268037, 10861681'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-314-7940', image_key = '/images/products/nsnlookup/nsnlookup-STK-L18EVLK8.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-L18EVLK8' AND part_number = '5705628, 13147940'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-00-741-1070', image_key = '/images/products/nsnlookup/nsnlookup-STK-LL7Q3GCF.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-LL7Q3GCF' AND part_number = '12356931, 7411070'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5330-01-331-7179', image_key = '/images/products/nsnlookup/nsnlookup-STK-LOZAAUHW.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-LOZAAUHW' AND part_number = '3802360, 13317179'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-01-201-4816', image_key = '/images/products/nsnlookup/nsnlookup-STK-LVOPP1VS.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-LVOPP1VS' AND part_number = '12324548, 12014816'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '1090-01-174-9272', image_key = '/images/products/nsnlookup/nsnlookup-STK-MDYUW23J.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-MDYUW23J' AND part_number = '11674117, 11749272'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '6105-01-443-8388', image_key = '/images/products/nsnlookup/nsnlookup-STK-MFA1A5GW.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-MFA1A5GW' AND part_number = '12524409, 14438388'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '1025-01-312-1014', image_key = '/images/products/nsnlookup/nsnlookup-STK-N45AQQ43.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-N45AQQ43' AND part_number = '12576115, 13121014'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5342-01-358-5476', image_key = '/images/products/nsnlookup/nsnlookup-STK-NM93WU7M.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-NM93WU7M' AND part_number = '12294934-1, 13585476'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5930-01-593-1045', image_key = '/images/products/nsnlookup/nsnlookup-STK-NO5FJY2X.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-NO5FJY2X' AND part_number = '12506826, 15931045'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2530-01-411-2735', image_key = '/images/products/nsnlookup/nsnlookup-STK-NQL3AK1V.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-NQL3AK1V' AND part_number = '12446802, 14112735'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5130-01-400-0196', image_key = '/images/products/nsnlookup/nsnlookup-STK-NWBCRNOF.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-NWBCRNOF' AND part_number = '3819333, 14000196'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2640-01-210-8821', image_key = '/images/products/nsnlookup/nsnlookup-STK-ODN5ZNZ4.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ODN5ZNZ4' AND part_number = 'VS-1072, 12108821'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '4710-01-102-8299', image_key = '/images/products/nsnlookup/nsnlookup-STK-OQ44AFA9.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-OQ44AFA9' AND part_number = '65191-C-U, 11028299'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-01-260-0212', image_key = '/images/products/nsnlookup/nsnlookup-STK-P5FBV9O9.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-P5FBV9O9' AND part_number = '5705713, 12600212'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '3030-00-569-9376', image_key = '/images/products/nsnlookup/nsnlookup-STK-PHGUTIEY.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-PHGUTIEY' AND part_number = '8735576, 5699376'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '5310-01-457-3171', image_key = '/images/products/nsnlookup/nsnlookup-STK-PLDYKUQ2.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-PLDYKUQ2' AND part_number = '9417028, 14573171'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint

UPDATE products
   SET nsn = '2815-00-134-4845', image_key = '/images/products/nsnlookup/nsnlookup-STK-PO0QTTDC.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-PO0QTTDC' AND part_number = '5702938, 1344845'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
