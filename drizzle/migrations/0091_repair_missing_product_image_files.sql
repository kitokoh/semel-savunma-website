-- DATA-SAFETY-REVIEWED: repairs 136 active product image references whose files are absent from the shipped repository. One exact NSN replacement uses an existing Kkairis image; 135 broken keys become NULL so the designed product fallback appears immediately. Product, inventory, order, price and user data are unchanged. Deployment backup is retained. Rollback: restore the pre-deployment database dump; do not restore broken keys unless their files are also restored.
UPDATE products
   SET image_key = '/images/products/kkairis-nsn-2920-01-415-9497.jpg', updated_at = now()
 WHERE active IS TRUE AND code = '2920014159497'
   AND image_key = '/images/products/web-nsn-2920-01-415-9497.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5365009215392'
   AND image_key = '/images/products/web-nsn-5365-00-921-5392.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'VVFWME8U9P'
   AND image_key = '/images/products/web-nsn-5995-00-071-4483.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2463433001'
   AND image_key = '/images/products/web-nsn-2463433001.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5305002693241'
   AND image_key = '/images/products/web-nsn-5305-00-269-3241.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '1055010920717'
   AND image_key = '/images/products/web-nsn-1055-01-092-0717.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'R9JSJC657E'
   AND image_key = '/images/products/web-nsn-1015-12-143-5512.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'PCZ8L2F2CQ'
   AND image_key = '/images/products/web-nsn-1055-01-092-0717.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'KMYW2KEYNJ'
   AND image_key = '/images/products/web-nsn-5945-00-079-8667.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '6680005079984'
   AND image_key = '/images/products/web-nsn-6680-00-507-9984.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'MALKLHPQ8Y'
   AND image_key = '/images/products/web-nsn-5945-00-116-2707.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'X5HQP6Z8NT'
   AND image_key = '/images/products/web-nsn-5945-01-411-7118.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '8115001839505'
   AND image_key = '/images/products/web-nsn-8115-00-183-9505.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '8L9SVCQK1A'
   AND image_key = '/images/products/web-nsn-5950-00-487-4114.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5330005634392'
   AND image_key = '/images/products/web-nsn-5330-00-563-4392.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '1025008329218'
   AND image_key = '/images/products/web-nsn-1025-00-832-9218.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5330012028208'
   AND image_key = '/images/products/web-nsn-5330-01-202-8208.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'BMYU6NUJUE'
   AND image_key = '/images/products/web-nsn-4820-00-784-0791.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'D59B1AU514'
   AND image_key = '/images/products/web-nsn-5340-01-368-8330.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'D8NYZFACT5'
   AND image_key = '/images/products/web-nsn-1015-01-006-0620.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'FC6WFKN7T2'
   AND image_key = '/images/products/web-nsn-4730-00-804-1923.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2464618006'
   AND image_key = '/images/products/web-nsn-2464618006.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '3020000336017'
   AND image_key = '/images/products/web-nsn-3020-00-033-6017.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'KGN6NFCZF8'
   AND image_key = '/images/products/web-nsn-3120-00-533-3378.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'M82Q6GYYQ8'
   AND image_key = '/images/products/web-nsn-1240-00-393-0446.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'XQ3K4W2NV2'
   AND image_key = '/images/products/web-nsn-5995-00-855-5836.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'PBDTTZ5MSQ'
   AND image_key = '/images/products/web-nsn-6210-00-715-3839.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'PW6ZSTCHNU'
   AND image_key = '/images/products/web-nsn-5961-01-305-8848.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'QRK8M2BBEQ'
   AND image_key = '/images/products/web-nsn-5930-00-256-5535.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2520001690258'
   AND image_key = '/images/products/web-nsn-2520-00-169-0258.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2520006799641'
   AND image_key = '/images/products/web-nsn-2520-00-679-9641.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '6680011952146'
   AND image_key = '/images/products/web-nsn-6680-01-195-2146.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2530001640688'
   AND image_key = '/images/products/web-nsn-2530-00-164-0688.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2530004958705'
   AND image_key = '/images/products/web-nsn-2530-00-495-8705.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5977004718632'
   AND image_key = '/images/products/web-nsn-5977-00-471-8632.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6FV1ZDY0'
   AND image_key = '/images/products/web-nsn-1220-12-147-5617.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2465130948'
   AND image_key = '/images/products/web-nsn-2465130948.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2805000402259'
   AND image_key = '/images/products/web-nsn-2805-00-040-2259.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2805007376305'
   AND image_key = '/images/products/web-nsn-2805-00-737-6305.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5330010284809'
   AND image_key = '/images/products/web-nsn-5330-01-028-4809.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2510121935325'
   AND image_key = '/images/products/web-nsn-2510-12-193-5325.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '4720007196987'
   AND image_key = '/images/products/web-nsn-4720-00-719-6987.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2910007539031'
   AND image_key = '/images/products/web-nsn-2910-00-753-9031.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '4720007660903'
   AND image_key = '/images/products/web-nsn-4720-00-766-0903.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'JTYQ4BW51N'
   AND image_key = '/images/products/web-nsn-1240-00-435-4722.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'C4H47RF4QR'
   AND image_key = '/images/products/web-nsn-6220-00-974-9305.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5945007687083'
   AND image_key = '/images/products/web-nsn-5945-00-768-7083.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'AUMB7BDBKG'
   AND image_key = '/images/products/web-nsn-1220-01-018-9171.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'GWJFQWAEBP'
   AND image_key = '/images/products/web-nsn-1220-00-546-9735.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'M7NARZUEGX'
   AND image_key = '/images/products/web-nsn-1265-12-300-8115.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'GDRNXLHY1M'
   AND image_key = '/images/products/web-nsn-2510-00-930-2012.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'EP9TRZM4SQ'
   AND image_key = '/images/products/web-nsn-2520-00-776-7574.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '657P18WBVL'
   AND image_key = '/images/products/web-nsn-5305-00-071-2069.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '13UTEWDDMP'
   AND image_key = '/images/products/web-nsn-5340-00-927-3305.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'FU91YTQKPX'
   AND image_key = '/images/products/web-nsn-2540-00-930-8938.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'QZHMM6PZ75'
   AND image_key = '/images/products/web-nsn-2540-00-740-4600.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'HT5RDUJ4KN'
   AND image_key = '/images/products/web-nsn-6760-01-679-6027.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '32YT7XTKSX'
   AND image_key = '/images/products/web-nsn-2815-00-394-9719.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '4320011555145'
   AND image_key = '/images/products/web-nsn-4320-01-155-5145.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'M7SKF4YS84'
   AND image_key = '/images/products/web-nsn-2815-00-410-1976.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5LTJDA7Q5R'
   AND image_key = '/images/products/web-nsn-5945-01-478-2482.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'DYALHDJY7B'
   AND image_key = '/images/products/web-nsn-5855-01-511-3991.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'P9SWM4VP72'
   AND image_key = '/images/products/web-nsn-2910-12-142-8169.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'BY4MC7QLJQ'
   AND image_key = '/images/products/web-nsn-2920-01-482-8799.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2930231123971'
   AND image_key = '/images/products/web-nsn-2930-23-112-3971.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2LTMDHQGAC'
   AND image_key = '/images/products/web-nsn-3040-00-177-7858.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'QB345ELGXV'
   AND image_key = '/images/products/web-nsn-3040-01-089-4999.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'GBEWJZWTLP'
   AND image_key = '/images/products/web-nsn-3120-00-678-3229.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2530123377841'
   AND image_key = '/images/products/web-nsn-2530-12-337-7841.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '519NNK6AYJ'
   AND image_key = '/images/products/web-nsn-3815-00-710-0113.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '3AMXCFCWY1'
   AND image_key = '/images/products/web-nsn-4210-01-048-8646.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'S2UJEYHSJ5'
   AND image_key = '/images/products/web-nsn-5305-00-500-8867.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'RYK8MQFJKR'
   AND image_key = '/images/products/web-nsn-4730-00-678-3299.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'V318G77X4G'
   AND image_key = '/images/products/web-nsn-4730-00-172-0028.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'BVMDX7VB34'
   AND image_key = '/images/products/web-nsn-4820-00-736-0245.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'RG8LMS89QY'
   AND image_key = '/images/products/web-nsn-5340-00-705-5841.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2815002130836'
   AND image_key = '/images/products/web-nsn-2815-00-213-0836.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'E3HT8X63N1'
   AND image_key = '/images/products/web-nsn-5340-00-168-2371.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5340010602565'
   AND image_key = '/images/products/web-nsn-5340-01-060-2565.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'BSA1SYMBR6'
   AND image_key = '/images/products/web-nsn-5935-00-772-0874.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'EPE8W9LYPM'
   AND image_key = '/images/products/web-nsn-5935-00-295-6403.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5945000798667'
   AND image_key = '/images/products/web-nsn-5945-00-079-8667.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'QL8UJP3X3S'
   AND image_key = '/images/products/web-nsn-5945-01-249-4761.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-3QI8Y2O4'
   AND image_key = '/images/products/web-nsn-1220-12-147-5617.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5945001162707'
   AND image_key = '/images/products/web-nsn-5945-00-116-2707.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '8PB2D7UMH1'
   AND image_key = '/images/products/web-nsn-5945-00-729-7813.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5945012494761'
   AND image_key = '/images/products/web-nsn-5945-01-249-4761.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5945014117118'
   AND image_key = '/images/products/web-nsn-5945-01-411-7118.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'GP1X591M8W'
   AND image_key = '/images/products/web-nsn-5945-01-478-2482.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'QV87XHZ2ER'
   AND image_key = '/images/products/web-nsn-5945-14-364-1792.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '7NXGN7GQED'
   AND image_key = '/images/products/web-nsn-5945-27-056-0241.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '6110000688498'
   AND image_key = '/images/products/web-nsn-6110-00-068-8498.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '7E3ZF37W94'
   AND image_key = '/images/products/web-nsn-6220-00-346-8943.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5UPF35ZNU1'
   AND image_key = '/images/products/web-nsn-6220-00-846-9745.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '6110000688409'
   AND image_key = '/images/products/web-nsn-6110-00-068-8409.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'KHV4VL4JXC'
   AND image_key = '/images/products/web-nsn-6150-00-410-1975.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '6220007526020'
   AND image_key = '/images/products/web-nsn-6220-00-752-6020.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'KMLTS73X7P'
   AND image_key = '/images/products/web-nsn-6220-01-297-3217.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '7BDZBTJK1N'
   AND image_key = '/images/products/web-nsn-6685-00-690-1147.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'WLDA6FAJXC'
   AND image_key = '/images/products/web-nsn-5305-00-269-3237.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'XM1ALGR5QJ'
   AND image_key = '/images/products/web-nsn-5330-00-231-6438.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2460232028'
   AND image_key = '/images/products/web-nsn-2460232028.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2460102001'
   AND image_key = '/images/products/web-nsn-2460102001.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2463440005'
   AND image_key = '/images/products/web-nsn-2463440005.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '4720000892138'
   AND image_key = '/images/products/web-nsn-4720-00-089-2138.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2520006787037'
   AND image_key = '/images/products/web-nsn-2520-00-678-7037.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '1090009372034'
   AND image_key = '/images/products/web-nsn-1090-00-937-2034.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2530000283343'
   AND image_key = '/images/products/web-nsn-2530-00-028-3343.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2530009673347'
   AND image_key = '/images/products/web-nsn-2530-00-967-3347.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2530009960718'
   AND image_key = '/images/products/web-nsn-2530-00-996-0718.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'HUV9NX657V'
   AND image_key = '/images/products/web-nsn-5945-00-083-0266.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'BP9KZH92W7'
   AND image_key = '/images/products/web-nsn-2940-12-142-8182.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '3DFYQDV9KM'
   AND image_key = '/images/products/web-nsn-6110-00-878-5566.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5340010602961'
   AND image_key = '/images/products/web-nsn-5340-01-060-2961.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'B85JNEP9UJ'
   AND image_key = '/images/products/web-nsn-2940-00-000-0145.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2805003957753'
   AND image_key = '/images/products/web-nsn-2805-00-395-7753.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '6SL58AJL5A'
   AND image_key = '/images/products/web-nsn-2590-00-707-7532.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2805007376306'
   AND image_key = '/images/products/web-nsn-2805-00-737-6306.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'A93UCQA1EA'
   AND image_key = '/images/products/web-nsn-5305-01-140-9118.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2815014495585'
   AND image_key = '/images/products/web-nsn-2815-01-449-5585.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '7W327ARM8R'
   AND image_key = '/images/products/web-nsn-6110-12-178-6396.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2910000360237'
   AND image_key = '/images/products/web-nsn-2910-00-036-0237.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2920003539919'
   AND image_key = '/images/products/web-nsn-2920-00-353-9919.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '58CN2SVADP'
   AND image_key = '/images/products/web-nsn-6210-00-699-9457.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '3120003065431'
   AND image_key = '/images/products/web-nsn-3120-00-306-5431.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'HGRMRYM5MX'
   AND image_key = '/images/products/web-nsn-4930-01-459-1367.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '4730000877074'
   AND image_key = '/images/products/web-nsn-4730-00-087-7074.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '4820005093036'
   AND image_key = '/images/products/web-nsn-4820-00-509-3036.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5330000748912'
   AND image_key = '/images/products/web-nsn-5330-00-074-8912.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5330007006868'
   AND image_key = '/images/products/web-nsn-5330-00-700-6868.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5330007061238'
   AND image_key = '/images/products/web-nsn-5330-00-706-1238.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '5965000433463'
   AND image_key = '/images/products/web-nsn-5965-00-043-3463.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2920006068508'
   AND image_key = '/images/products/web-nsn-2920-00-606-8508.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '3120006613757'
   AND image_key = '/images/products/web-nsn-3120-00-661-3757.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '6020700079'
   AND image_key = '/images/products/web-nsn-6020700079.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '6110121786396'
   AND image_key = '/images/products/web-nsn-6110-12-178-6396.jpg';
