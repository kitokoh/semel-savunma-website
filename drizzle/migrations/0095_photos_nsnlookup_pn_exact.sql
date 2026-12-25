-- DATA-SAFETY-REVIEWED: exact P/N matched to one NSN; only fills blank NSN and image on active exact-code rows.
-- Original source image watermarks are retained. No existing image or product row is removed.

UPDATE products
   SET nsn = '2910-01-292-5663', image_key = '/images/products/nsnlookup/nsnlookup-STK-004SHP0S.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-004SHP0S' AND part_number = '3802091, 12925663'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2920-01-186-9581', image_key = '/images/products/nsnlookup/nsnlookup-STK-1GSTDX1Z.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-1GSTDX1Z' AND part_number = '1315480, 11324961'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5330-01-078-7186', image_key = '/images/products/nsnlookup/nsnlookup-STK-1MFAGHDE.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-1MFAGHDE' AND part_number = '5104081, 10787186'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3120-00-034-7330', image_key = '/images/products/nsnlookup/nsnlookup-STK-1UTX0NFD.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-1UTX0NFD' AND part_number = '3801261, 11439547'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4730-00-277-8257', image_key = '/images/products/nsnlookup/nsnlookup-STK-212SKIF4.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-212SKIF4' AND part_number = '444056, 2313906'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2530-01-102-8298', image_key = '/images/products/nsnlookup/nsnlookup-STK-2BROWJFH.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2BROWJFH' AND part_number = '104356, 11028298'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3030-00-791-1357', image_key = '/images/products/nsnlookup/nsnlookup-STK-2FFW0RW7.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2FFW0RW7' AND part_number = '178634, 7911357'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5306-00-774-4720', image_key = '/images/products/nsnlookup/nsnlookup-STK-33W30KPJ.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-33W30KPJ' AND part_number = '7744720, 7744720'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2540-00-693-0603', image_key = '/images/products/nsnlookup/nsnlookup-STK-34PB7P2W.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-34PB7P2W' AND part_number = '7373290, 6930603'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4720-01-122-5138', image_key = '/images/products/nsnlookup/nsnlookup-STK-4M36JT41.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-4M36JT41' AND part_number = 'MS52103A100470R, 11225138'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '6220-01-627-7546', image_key = '/images/products/nsnlookup/nsnlookup-STK-5PXXLU7P.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-5PXXLU7P' AND part_number = '4080300, 16277546'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2520-00-740-4047', image_key = '/images/products/nsnlookup/nsnlookup-STK-6BR17DS4.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6BR17DS4' AND part_number = '2A-22612-1, 7404047'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5340-01-171-8267', image_key = '/images/products/nsnlookup/nsnlookup-STK-6PA61J7A.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6PA61J7A' AND part_number = '12302702, 11718267'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4910-01-417-1870', image_key = '/images/products/nsnlookup/nsnlookup-STK-6YXVEXXK.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6YXVEXXK' AND part_number = '04-1176, 14171870'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2940-01-110-2489', image_key = '/images/products/nsnlookup/nsnlookup-STK-76B9CMTC.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-76B9CMTC' AND part_number = '25011122, 11232649'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2520-01-189-2135', image_key = '/images/products/nsnlookup/nsnlookup-STK-7N3FQ08Z.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-7N3FQ08Z' AND part_number = '5-213X, 11892135'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5310-01-490-7461', image_key = '/images/products/nsnlookup/nsnlookup-STK-84B9MOMM.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-84B9MOMM' AND part_number = '600639, 14907461'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '8040-00-843-0802', image_key = '/images/products/nsnlookup/nsnlookup-STK-8CIK4FQK.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8CIK4FQK' AND part_number = 'RTV108, 8430802'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5306-00-930-5248', image_key = '/images/products/nsnlookup/nsnlookup-STK-8DAF9ETR.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8DAF9ETR' AND part_number = '10896726, 1829267'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2815-01-330-8069', image_key = '/images/products/nsnlookup/nsnlookup-STK-AXEI4RCW.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-AXEI4RCW' AND part_number = '3802265, 13308069'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2815-01-465-1960', image_key = '/images/products/nsnlookup/nsnlookup-STK-BZKRMDSG.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-BZKRMDSG' AND part_number = '3802150, 14651960'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '6240-00-019-3093', image_key = '/images/products/nsnlookup/nsnlookup-STK-C2R2647C.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-C2R2647C' AND part_number = '60529083-2, 193093'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3020-01-271-7114', image_key = '/images/products/nsnlookup/nsnlookup-STK-CIH9YM31.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-CIH9YM31' AND part_number = '3911260, 12717114'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2910-01-050-2520', image_key = '/images/products/nsnlookup/nsnlookup-STK-DOL56SDQ.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-DOL56SDQ' AND part_number = '5705051, 10502520'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '6110-01-540-7819', image_key = '/images/products/nsnlookup/nsnlookup-STK-E9EE5DCP.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-E9EE5DCP' AND part_number = '12489528, 15407819'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2920-01-407-0532', image_key = '/images/products/nsnlookup/nsnlookup-STK-EDF83ZXU.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EDF83ZXU' AND part_number = '12447110, 14070532'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3020-01-271-3832', image_key = '/images/products/nsnlookup/nsnlookup-STK-ELF802I0.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ELF802I0' AND part_number = '3919390, 12713832'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3120-01-273-4654', image_key = '/images/products/nsnlookup/nsnlookup-STK-ELXR8351.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ELXR8351' AND part_number = '3802211, 12734654'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3120-01-513-6934', image_key = '/images/products/nsnlookup/nsnlookup-STK-EX85EIJA.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EX85EIJA' AND part_number = '3945917, 15136934'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2530-01-420-7904', image_key = '/images/products/nsnlookup/nsnlookup-STK-F801NJMF.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-F801NJMF' AND part_number = '6002218, 14207904'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4330-01-309-6189', image_key = '/images/products/nsnlookup/nsnlookup-STK-FALRS27D.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-FALRS27D' AND part_number = '33270, 13096189'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2910-01-268-8736', image_key = '/images/products/nsnlookup/nsnlookup-STK-I0ND44BA.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-I0ND44BA' AND part_number = '3906795, 12688736'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4910-01-355-7815', image_key = '/images/products/nsnlookup/nsnlookup-STK-IECBS7S3.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-IECBS7S3' AND part_number = 'J6692, 13557815'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5331-14-310-2924', image_key = '/images/products/nsnlookup/nsnlookup-STK-IGZZRKS0.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-IGZZRKS0' AND part_number = '156641, 9944435'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3110-01-044-8355', image_key = '/images/products/nsnlookup/nsnlookup-STK-ITM2QLZI.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ITM2QLZI' AND part_number = '1166911, 10456033'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2930-01-268-8751', image_key = '/images/products/nsnlookup/nsnlookup-STK-IWJZR1H1.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-IWJZR1H1' AND part_number = '3802081, 12688751'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2815-01-330-3036', image_key = '/images/products/nsnlookup/nsnlookup-STK-J5NVFBTF.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-J5NVFBTF' AND part_number = '3802261, 13303036'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5330-01-302-0780', image_key = '/images/products/nsnlookup/nsnlookup-STK-JF809JWC.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-JF809JWC' AND part_number = '3913025, 13020780'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5315-01-556-5082', image_key = '/images/products/nsnlookup/nsnlookup-STK-JH53HOCE.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-JH53HOCE' AND part_number = '187425, 8416485'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3030-01-488-5606', image_key = '/images/products/nsnlookup/nsnlookup-STK-JRZVZ8JO.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-JRZVZ8JO' AND part_number = '20-9646, 14885606'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2910-01-271-9826', image_key = '/images/products/nsnlookup/nsnlookup-STK-LH1268R9.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-LH1268R9' AND part_number = '3909886, 12719826'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2530-01-460-2439', image_key = '/images/products/nsnlookup/nsnlookup-STK-M8XGYR57.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-M8XGYR57' AND part_number = 'RCSK18330, 14602439'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2930-01-268-8752', image_key = '/images/products/nsnlookup/nsnlookup-STK-MKR6RBZM.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-MKR6RBZM' AND part_number = '990127, 12688752'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5306-01-190-5760', image_key = '/images/products/nsnlookup/nsnlookup-STK-MUZ2QDQ3.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-MUZ2QDQ3' AND part_number = '231401, 11905760'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5930-00-134-5036', image_key = '/images/products/nsnlookup/nsnlookup-STK-MY6XWRYB.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-MY6XWRYB' AND part_number = '11614131, 1345036'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2540-01-487-3673', image_key = '/images/products/nsnlookup/nsnlookup-STK-N806SPTJ.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-N806SPTJ' AND part_number = '12343061, 14112130'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4730-01-572-8200', image_key = '/images/products/nsnlookup/nsnlookup-STK-NIQI6UGE.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-NIQI6UGE' AND part_number = '3536419, 15728200'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '6850-01-202-3962', image_key = '/images/products/nsnlookup/nsnlookup-STK-OVRY3UJ0.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-OVRY3UJ0' AND part_number = 'RTV-1473, 12023962'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '6685-01-302-0045', image_key = '/images/products/nsnlookup/nsnlookup-STK-POMJI2CX.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-POMJI2CX' AND part_number = '3913028, 13020045'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5330-01-344-0567', image_key = '/images/products/nsnlookup/nsnlookup-STK-POTACABH.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-POTACABH' AND part_number = '3802354, 13440567'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2520-01-178-9768', image_key = '/images/products/nsnlookup/nsnlookup-STK-Q2C39JZ0.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-Q2C39JZ0' AND part_number = '5740090, 11789768'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '1015-00-300-5395', image_key = '/images/products/nsnlookup/nsnlookup-STK-Q3TOND31.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-Q3TOND31' AND part_number = '8689261, 3005395'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4720-01-188-3909', image_key = '/images/products/nsnlookup/nsnlookup-STK-Q5KMB0ZI.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-Q5KMB0ZI' AND part_number = '12339160, 11883909'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '6140-00-057-2553', image_key = '/images/products/nsnlookup/nsnlookup-STK-Q9MTSDRF.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-Q9MTSDRF' AND part_number = 'MS35000-1, 572553'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2530-01-119-8710', image_key = '/images/products/nsnlookup/nsnlookup-STK-QEAR5RWN.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-QEAR5RWN' AND part_number = '11668993, 11198710'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4710-01-196-1642', image_key = '/images/products/nsnlookup/nsnlookup-STK-QXJT6ERG.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-QXJT6ERG' AND part_number = '12339170, 11961642'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2530-01-503-7903', image_key = '/images/products/nsnlookup/nsnlookup-STK-QZ1YCC90.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-QZ1YCC90' AND part_number = '109999, 15037903'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '8345-00-174-6865', image_key = '/images/products/nsnlookup/nsnlookup-STK-QZXC5ZP4.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-QZXC5ZP4' AND part_number = '3819270, 1746865'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2530-01-310-2237', image_key = '/images/products/nsnlookup/nsnlookup-STK-RKWYZITI.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-RKWYZITI' AND part_number = '12358464, 13102237'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '6150-00-476-0381', image_key = '/images/products/nsnlookup/nsnlookup-STK-RO54DKNS.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-RO54DKNS' AND part_number = '11673850, 4760381'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5305-01-018-5215', image_key = '/images/products/nsnlookup/nsnlookup-STK-ROIW9IIO.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ROIW9IIO' AND part_number = 'MS25236-8623, 514843'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3040-01-286-5751', image_key = '/images/products/nsnlookup/nsnlookup-STK-RR4HII56.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-RR4HII56' AND part_number = '12364318, 12865751'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4931-01-019-4551', image_key = '/images/products/nsnlookup/nsnlookup-STK-RTYN1ZC3.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-RTYN1ZC3' AND part_number = '11743131, 10194551'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5330-01-301-1828', image_key = '/images/products/nsnlookup/nsnlookup-STK-SAKELLMU.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SAKELLMU' AND part_number = '3913032, 13011828'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '8145-01-100-6276', image_key = '/images/products/nsnlookup/nsnlookup-STK-SCCI6U5J.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SCCI6U5J' AND part_number = '12298163, 11006276'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2540-01-096-5023', image_key = '/images/products/nsnlookup/nsnlookup-STK-SGBRHCF9.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SGBRHCF9' AND part_number = '12256227, 10965023'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2930-01-049-8574', image_key = '/images/products/nsnlookup/nsnlookup-STK-SOW8JBG3.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SOW8JBG3' AND part_number = '63748-DX, 10498574'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5855-01-027-1554', image_key = '/images/products/nsnlookup/nsnlookup-STK-SUI9LL50.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SUI9LL50' AND part_number = 'SM-D-771212-1, 10271554'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2520-01-357-5044', image_key = '/images/products/nsnlookup/nsnlookup-STK-SV6N8E18.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SV6N8E18' AND part_number = '5937339, 13575044'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2520-01-382-8728', image_key = '/images/products/nsnlookup/nsnlookup-STK-SVL1TTES.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SVL1TTES' AND part_number = '12342974-2, 13828728'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5330-01-272-1108', image_key = '/images/products/nsnlookup/nsnlookup-STK-SZ33ZQEX.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-SZ33ZQEX' AND part_number = '3908139, 12721108'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5331-01-314-7598', image_key = '/images/products/nsnlookup/nsnlookup-STK-T5ZGA009.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-T5ZGA009' AND part_number = '12363606, 13147598'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5995-00-678-4191', image_key = '/images/products/nsnlookup/nsnlookup-STK-T6IX8BX8.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-T6IX8BX8' AND part_number = '10863700, 6784191'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5930-00-133-9629', image_key = '/images/products/nsnlookup/nsnlookup-STK-T9MIBKE6.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-T9MIBKE6' AND part_number = '11640178, 1339629'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '6145-00-705-6674', image_key = '/images/products/nsnlookup/nsnlookup-STK-TDWTY68X.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TDWTY68X' AND part_number = 'M13486-1-14, 7056674'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4820-01-216-2235', image_key = '/images/products/nsnlookup/nsnlookup-STK-TM1J22I0.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TM1J22I0' AND part_number = '25042692, 12162235'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5855-01-096-0871', image_key = '/images/products/nsnlookup/nsnlookup-STK-TP18RFVA.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TP18RFVA' AND part_number = 'SM-D-771480-1, 10960871'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5910-01-015-7927', image_key = '/images/products/nsnlookup/nsnlookup-STK-TQ4P4CSO.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TQ4P4CSO' AND part_number = '1584618-1, 10157927'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2540-01-314-9379', image_key = '/images/products/nsnlookup/nsnlookup-STK-TSEFNUZN.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TSEFNUZN' AND part_number = '12342130, 13149379'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '4730-00-138-8279', image_key = '/images/products/nsnlookup/nsnlookup-STK-TU7M93X1.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TU7M93X1' AND part_number = '7388573, 1388279'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5330-01-317-3213', image_key = '/images/products/nsnlookup/nsnlookup-STK-TUFGYG3K.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TUFGYG3K' AND part_number = '3914303, 13173213'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2540-01-082-7510', image_key = '/images/products/nsnlookup/nsnlookup-STK-U65HRIB6.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-U65HRIB6' AND part_number = '12255961, 10827510'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5340-01-106-7813', image_key = '/images/products/nsnlookup/nsnlookup-STK-U6FQDBVY.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-U6FQDBVY' AND part_number = '12298016, 11067813'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2930-01-405-9885', image_key = '/images/products/nsnlookup/nsnlookup-STK-UDMWENLN.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UDMWENLN' AND part_number = '12446985, 14059885'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3020-01-482-1834', image_key = '/images/products/nsnlookup/nsnlookup-STK-UKIHWKEC.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UKIHWKEC' AND part_number = 'RCSK18690, 14821834'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3020-01-491-2671', image_key = '/images/products/nsnlookup/nsnlookup-STK-UPBZMQI3.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UPBZMQI3' AND part_number = '600634, 14912671'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '5130-01-309-6589', image_key = '/images/products/nsnlookup/nsnlookup-STK-UX7OSC87.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UX7OSC87' AND part_number = '12369282, 13096589'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2815-01-149-1313', image_key = '/images/products/nsnlookup/nsnlookup-STK-UZIO7FEC.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UZIO7FEC' AND part_number = '5705074, 11491313'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2815-01-490-0796', image_key = '/images/products/nsnlookup/nsnlookup-STK-V619WI86.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-V619WI86' AND part_number = '4081147, 14900796'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2815-01-271-5096', image_key = '/images/products/nsnlookup/nsnlookup-STK-VB8DKUED.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-VB8DKUED' AND part_number = '3918986, 12715096'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '2910-01-120-2182', image_key = '/images/products/nsnlookup/nsnlookup-STK-VBVWMBW4.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-VBVWMBW4' AND part_number = '11610298, 11202182'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
UPDATE products
   SET nsn = '3030-00-379-2815', image_key = '/images/products/nsnlookup/nsnlookup-STK-VFEIYGJB.webp', updated_at = now()
 WHERE active IS TRUE AND code = 'STK-VFEIYGJB' AND part_number = '15506-SET2, 3792815'
   AND (nsn IS NULL OR btrim(nsn) = '')
   AND (image_key IS NULL OR btrim(image_key) = '');

--> statement-breakpoint
