-- DATA-SAFETY-REVIEWED: Retire 39 correspondances Kkairis non verifiees a l'oeil, ajoutees par la migration 0090 sur simple rapprochement NSN/P/N (dont 2520-00-655-9331, NSN signale comme photo fournisseur non concordante dans server/catalogue-photos.ts). Chaque UPDATE est limite au code exact ET a la cle Kkairis exacte posee par 0090 : aucune autre image n'est touchee. Les photos Kkairis restent dans le depot. Sauvegarde pg_dump avant deploiement. Retour arriere : reinjecter les valeurs de 0090 pour ces 39 codes apres controle visuel, ou restaurer la sauvegarde.
UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = '2520006559331'
   AND image_key = '/images/products/kkairis-nsn-2520-00-655-9331.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-19B1JABN'
   AND image_key = '/images/products/kkairis-nsn-3030-01-466-9476.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2ILF23P5'
   AND image_key = '/images/products/kkairis-nsn-2940-01-188-3776.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2OOFC2I1'
   AND image_key = '/images/products/kkairis-nsn-4720-01-187-3386.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-2WCLCIC7'
   AND image_key = '/images/products/kkairis-nsn-3130-01-203-9870.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-5VHULA5I'
   AND image_key = '/images/products/kkairis-nsn-6625-01-086-9580.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-6BR17DS4'
   AND image_key = '/images/products/kkairis-nsn-2520-00-740-4047.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-7JHGS9K9'
   AND image_key = '/images/products/kkairis-nsn-2910-01-168-7905.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-8QSM1AX1'
   AND image_key = '/images/products/kkairis-nsn-4710-01-186-1016.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-9GP74CKQ'
   AND image_key = '/images/products/kkairis-nsn-4730-00-738-8570.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-A3P3WOF7'
   AND image_key = '/images/products/kkairis-nsn-1240-00-443-1020.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-AHONTOW0'
   AND image_key = '/images/products/kkairis-nsn-2530-00-978-2068.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-B5Y67FNA'
   AND image_key = '/images/products/kkairis-nsn-5855-01-062-3126.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-C47372EL'
   AND image_key = '/images/products/kkairis-nsn-2520-00-504-8999.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-E1VRSBVT'
   AND image_key = '/images/products/kkairis-nsn-6150-00-999-9842.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EHHC4KBZ'
   AND image_key = '/images/products/kkairis-nsn-2930-01-448-9439.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-EX85EIJA'
   AND image_key = '/images/products/kkairis-nsn-3120-01-513-6934.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-IDEKRZ0F'
   AND image_key = '/images/products/kkairis-nsn-6685-01-444-9478.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ISN8DC1N'
   AND image_key = '/images/products/kkairis-nsn-2910-01-399-1848.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-KK86WU1W'
   AND image_key = '/images/products/kkairis-nsn-5995-01-140-9058.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-KW8Y6N6J'
   AND image_key = '/images/products/kkairis-nsn-3120-00-450-1905.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-L7YDYMCZ'
   AND image_key = '/images/products/kkairis-nsn-2530-01-204-2583.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-LOZAAUHW'
   AND image_key = '/images/products/kkairis-nsn-5330-01-331-7179.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-M8XGYR57'
   AND image_key = '/images/products/kkairis-nsn-2530-01-460-2439.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-MFYV7TG2'
   AND image_key = '/images/products/kkairis-nsn-5998-00-457-9464.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-POTACABH'
   AND image_key = '/images/products/kkairis-nsn-5330-01-344-0567.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-QCSP0DLU'
   AND image_key = '/images/products/kkairis-nsn-1090-01-022-7517.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-QP9LTPZL'
   AND image_key = '/images/products/kkairis-nsn-2520-01-625-7876.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-RGNJ2Q60'
   AND image_key = '/images/products/kkairis-nsn-1015-01-006-0621.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-ROTYLFWI'
   AND image_key = '/images/products/kkairis-nsn-1290-00-891-9999.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TOFI47EI'
   AND image_key = '/images/products/kkairis-nsn-2920-00-475-1446.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-TT4LJN7T'
   AND image_key = '/images/products/kkairis-nsn-6220-00-047-4097.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UDMWENLN'
   AND image_key = '/images/products/kkairis-nsn-2930-01-405-9885.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UIM2QAAF'
   AND image_key = '/images/products/kkairis-nsn-2530-01-253-2825.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-UPBZMQI3'
   AND image_key = '/images/products/kkairis-nsn-3020-01-491-2671.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-VB8DKUED'
   AND image_key = '/images/products/kkairis-nsn-2815-01-271-5096.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-VR8LQRD6'
   AND image_key = '/images/products/kkairis-nsn-2530-01-179-7589.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-XRL1660E'
   AND image_key = '/images/products/kkairis-nsn-5330-01-321-2053.jpg';

--> statement-breakpoint

UPDATE products
   SET image_key = NULL, updated_at = now()
 WHERE active IS TRUE AND code = 'STK-Y0X1HFDJ'
   AND image_key = '/images/products/kkairis-nsn-5342-01-246-1120.jpg';
