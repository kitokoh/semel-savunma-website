-- DATA-SAFETY-REVIEWED: Complete le part_number de 179 fiches actives qui n'en avaient pas, avec les P/N releves sur WBParts (page RFQ du NSN exact de la fiche, 25 decembre 2026). Chaque UPDATE exige le code exact, un part_number vide et active IS TRUE : aucun P/N existant n'est ecrase. Sauvegarde pg_dump avant deploiement. Retour arriere : remettre part_number a NULL pour ces 179 codes.

UPDATE products
   SET part_number = '10922667', updated_at = now()
 WHERE active IS TRUE AND code = '1025008329218' AND nsn = '1025-00-832-9218' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '13030280', updated_at = now()
 WHERE active IS TRUE AND code = '1055010920717' AND nsn = '1055-01-092-0717' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5910845', updated_at = now()
 WHERE active IS TRUE AND code = '1090009372034' AND nsn = '1090-00-937-2034' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10864043', updated_at = now()
 WHERE active IS TRUE AND code = '13UTEWDDMP' AND nsn = '5340-00-927-3305' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '1816HX1, 018-1622-12-0, 300836', updated_at = now()
 WHERE active IS TRUE AND code = '163K5S4DZ9' AND nsn = '5305-00-638-8920' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'MS90725-1, N22P21006C6, 0702026', updated_at = now()
 WHERE active IS TRUE AND code = '21HP2Q47FJ' AND nsn = '5305-00-068-0498' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '3604578, 3604578-1', updated_at = now()
 WHERE active IS TRUE AND code = '2520010197730' AND nsn = '2520-01-019-7730' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10951304-3', updated_at = now()
 WHERE active IS TRUE AND code = '2815002130836' AND nsn = '2815-00-213-0836' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7360553', updated_at = now()
 WHERE active IS TRUE AND code = '289YCNH33X' AND nsn = '4010-00-202-2425' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11602474', updated_at = now()
 WHERE active IS TRUE AND code = '2H7KQV43T6' AND nsn = '6680-00-990-9192' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8382169', updated_at = now()
 WHERE active IS TRUE AND code = '2LTMDHQGAC' AND nsn = '3040-00-177-7858' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '136643-1', updated_at = now()
 WHERE active IS TRUE AND code = '2VAEQUQ2WD' AND nsn = '4720-01-497-8553' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '218102, 6553', updated_at = now()
 WHERE active IS TRUE AND code = '3030014853496' AND nsn = '3030-01-485-3496' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10932834, 25909992345', updated_at = now()
 WHERE active IS TRUE AND code = '3040009992345' AND nsn = '3040-00-999-2345' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '000124, 151-23219, 230-10019', updated_at = now()
 WHERE active IS TRUE AND code = '3110001204367' AND nsn = '3110-00-120-4367' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11684135', updated_at = now()
 WHERE active IS TRUE AND code = '32YT7XTKSX' AND nsn = '2815-00-394-9719' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5702632', updated_at = now()
 WHERE active IS TRUE AND code = '3417TZ7C99' AND nsn = '2910-00-786-5239' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11626252', updated_at = now()
 WHERE active IS TRUE AND code = '37P7UFYXBQ' AND nsn = '4720-00-454-8612' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12257169', updated_at = now()
 WHERE active IS TRUE AND code = '3AMXCFCWY1' AND nsn = '4210-01-048-8646' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10553499', updated_at = now()
 WHERE active IS TRUE AND code = '3DFYQDV9KM' AND nsn = '6110-00-878-5566' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '6762259, 7767847', updated_at = now()
 WHERE active IS TRUE AND code = '3JFZCMRK2V' AND nsn = '5340-00-776-7847' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10917746', updated_at = now()
 WHERE active IS TRUE AND code = '3LRGJBRL52' AND nsn = '5335-00-087-8980' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'A2007-502, 10864337, A2003', updated_at = now()
 WHERE active IS TRUE AND code = '3SK961NS48' AND nsn = '5930-00-963-7404' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12484642', updated_at = now()
 WHERE active IS TRUE AND code = '3TDHVRY1H4' AND nsn = '2510-01-488-5554' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5234932, A234932', updated_at = now()
 WHERE active IS TRUE AND code = '3YUBTGLDQN' AND nsn = '5315-00-523-4932' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10865437, 4720-766-0903, MIL-H-25579-16', updated_at = now()
 WHERE active IS TRUE AND code = '4720007660903' AND nsn = '4720-00-766-0903' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'MS51815-3, 217660, 4CBU-S', updated_at = now()
 WHERE active IS TRUE AND code = '4730000968756' AND nsn = '4730-00-096-8756' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11631857', updated_at = now()
 WHERE active IS TRUE AND code = '4E6ZJC51UP' AND nsn = '2920-00-800-7218' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8574705, MIL013830', updated_at = now()
 WHERE active IS TRUE AND code = '4MZJSNH559' AND nsn = '6650-00-683-9552' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12285479, 24-52701, 61269', updated_at = now()
 WHERE active IS TRUE AND code = '5120010514150' AND nsn = '5120-01-051-4150' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7100113', updated_at = now()
 WHERE active IS TRUE AND code = '519NNK6AYJ' AND nsn = '3815-00-710-0113' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'EB3962-126, 10911106', updated_at = now()
 WHERE active IS TRUE AND code = '5310008546481' AND nsn = '5310-00-854-6481' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '103905, 124545, 847802', updated_at = now()
 WHERE active IS TRUE AND code = '5315006165526' AND nsn = '5315-00-616-5526' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5702677, FS3392SPECIAL', updated_at = now()
 WHERE active IS TRUE AND code = '5330000748912' AND nsn = '5330-00-074-8912' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7374386, 6761626, SAE AS568-233', updated_at = now()
 WHERE active IS TRUE AND code = '5330005992180' AND nsn = '5330-00-599-2180' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8376499, 1582726, 4202246', updated_at = now()
 WHERE active IS TRUE AND code = '58CN2SVADP' AND nsn = '6210-00-699-9457' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10922694, A15379', updated_at = now()
 WHERE active IS TRUE AND code = '5945000798667' AND nsn = '5945-00-079-8667' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'A07A112BC1-0178, DD2A, 2614462-1', updated_at = now()
 WHERE active IS TRUE AND code = '5945001162707' AND nsn = '5945-00-116-2707' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '14500, 7700026, 7700026-1', updated_at = now()
 WHERE active IS TRUE AND code = '5945007687083' AND nsn = '5945-00-768-7083' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'JC-J2A-003', updated_at = now()
 WHERE active IS TRUE AND code = '5945012494761' AND nsn = '5945-01-249-4761' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'M6106/50-002, M83536/12-008L, MIL-PRF-83536/12', updated_at = now()
 WHERE active IS TRUE AND code = '5945014117118' AND nsn = '5945-01-411-7118' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10941083', updated_at = now()
 WHERE active IS TRUE AND code = '5977004718632' AND nsn = '5977-00-471-8632' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5610709', updated_at = now()
 WHERE active IS TRUE AND code = '5977009372544' AND nsn = '5977-00-937-2544' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '29530105, 7KP36, 10025355', updated_at = now()
 WHERE active IS TRUE AND code = '5JYZVMA2PM' AND nsn = '6680-01-518-8807' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '547444, 20L06, 551704', updated_at = now()
 WHERE active IS TRUE AND code = '5UPF35ZNU1' AND nsn = '6220-00-846-9745' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11608331, 6110-068-8409', updated_at = now()
 WHERE active IS TRUE AND code = '6110000688409' AND nsn = '6110-00-068-8409' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11608361', updated_at = now()
 WHERE active IS TRUE AND code = '6110000688498' AND nsn = '6110-00-068-8498' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5939712, 7526020, M5939712', updated_at = now()
 WHERE active IS TRUE AND code = '6220007526020' AND nsn = '6220-00-752-6020' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '120214, 1903095, MS35338-26', updated_at = now()
 WHERE active IS TRUE AND code = '62RP5KA91F' AND nsn = '5310-00-012-0214' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '186725, 22541R1, 2AN495', updated_at = now()
 WHERE active IS TRUE AND code = '657P18WBVL' AND nsn = '5305-00-071-2069' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11640392, CV 18565', updated_at = now()
 WHERE active IS TRUE AND code = '6645004205072' AND nsn = '6645-00-420-5072' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '1582379, 8337143, MIL-S-10215', updated_at = now()
 WHERE active IS TRUE AND code = '6680005079984' AND nsn = '6680-00-507-9984' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5235275, 1015-523-5275', updated_at = now()
 WHERE active IS TRUE AND code = '66HBZ724RT' AND nsn = '5310-00-523-5275' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '130475-25, 130475-250', updated_at = now()
 WHERE active IS TRUE AND code = '6H89NUK61P' AND nsn = '5330-01-483-4606' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10513150, 8747967', updated_at = now()
 WHERE active IS TRUE AND code = '6SL58AJL5A' AND nsn = '2590-00-707-7532' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5170960, 5315-517-0960, P3100620175', updated_at = now()
 WHERE active IS TRUE AND code = '6T98EY9YD7' AND nsn = '5315-00-517-0960' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '136165', updated_at = now()
 WHERE active IS TRUE AND code = '6THBHSZZ54' AND nsn = '4710-01-478-2170' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10-40836-3, 8395483', updated_at = now()
 WHERE active IS TRUE AND code = '6VHKN3GYV6' AND nsn = '5365-00-678-4258' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11608336', updated_at = now()
 WHERE active IS TRUE AND code = '6YS2PWS58V' AND nsn = '6615-01-010-3272' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'MS35338-48, ERNA245, 103323', updated_at = now()
 WHERE active IS TRUE AND code = '7ADC8TBFT1' AND nsn = '5310-00-584-5272' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8711336', updated_at = now()
 WHERE active IS TRUE AND code = '7BDZBTJK1N' AND nsn = '6685-00-690-1147' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5939713, 7526015', updated_at = now()
 WHERE active IS TRUE AND code = '7E3ZF37W94' AND nsn = '6220-00-346-8943' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '136305-01', updated_at = now()
 WHERE active IS TRUE AND code = '7KMWQ92MDJ' AND nsn = '2540-01-577-6286' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10559565, 860147', updated_at = now()
 WHERE active IS TRUE AND code = '8L9SVCQK1A' AND nsn = '5950-00-487-4114' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '600-267, 7813, 8379920', updated_at = now()
 WHERE active IS TRUE AND code = '8PB2D7UMH1' AND nsn = '5945-00-729-7813' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '583293', updated_at = now()
 WHERE active IS TRUE AND code = '996N35SDCE' AND nsn = '5325-00-281-3618' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10915363', updated_at = now()
 WHERE active IS TRUE AND code = '9DKFEL4XV9' AND nsn = '6210-00-877-7528' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10900520, 96425', updated_at = now()
 WHERE active IS TRUE AND code = '9UAKB7D5KK' AND nsn = '2520-00-736-0233' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '9418821, B1821BH038C088N, 179838', updated_at = now()
 WHERE active IS TRUE AND code = 'A93UCQA1EA' AND nsn = '5305-01-140-9118' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'CU09628030, 11732800', updated_at = now()
 WHERE active IS TRUE AND code = 'AUMB7BDBKG' AND nsn = '1220-01-018-9171' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8701345', updated_at = now()
 WHERE active IS TRUE AND code = 'AX9ZYCH7UB' AND nsn = '5935-01-106-5186' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8620153', updated_at = now()
 WHERE active IS TRUE AND code = 'AXEAQTGB1S' AND nsn = '5310-00-950-2666' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '23045812', updated_at = now()
 WHERE active IS TRUE AND code = 'AZNWXE3CCF' AND nsn = '5365-01-359-9402' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11668619, 87554-A, 9053-5040', updated_at = now()
 WHERE active IS TRUE AND code = 'B85JNEP9UJ' AND nsn = '2940-00-000-0145' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '131-34046, 10949469, 300731', updated_at = now()
 WHERE active IS TRUE AND code = 'BMYU6NUJUE' AND nsn = '4820-00-784-0791' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10924254, 10-074836-03P', updated_at = now()
 WHERE active IS TRUE AND code = 'BP2PERDR6Y' AND nsn = '5935-01-035-6792' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '1390600, 7720874', updated_at = now()
 WHERE active IS TRUE AND code = 'BSA1SYMBR6' AND nsn = '5935-00-772-0874' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '2556882, 2556882 PC 3, 805-2556882', updated_at = now()
 WHERE active IS TRUE AND code = 'BSGDPZZQ1W' AND nsn = '4030-00-266-7408' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10900449, H60E0408', updated_at = now()
 WHERE active IS TRUE AND code = 'BVMDX7VB34' AND nsn = '4820-00-736-0245' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '2071710, A001 4827 JB, AOO1 4826 JB', updated_at = now()
 WHERE active IS TRUE AND code = 'BY4MC7QLJQ' AND nsn = '2920-01-482-8799' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '217472, E14401129', updated_at = now()
 WHERE active IS TRUE AND code = 'C4G6F2A662' AND nsn = '2530-01-483-6329' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8737689, P400136', updated_at = now()
 WHERE active IS TRUE AND code = 'C4H47RF4QR' AND nsn = '6220-00-974-9305' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10887319', updated_at = now()
 WHERE active IS TRUE AND code = 'C7KLD7QJTB' AND nsn = '2510-00-881-9389' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12271066, 12271067, CHR3026', updated_at = now()
 WHERE active IS TRUE AND code = 'C7W8C8UU7M' AND nsn = '4720-01-121-1542' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'C2, SC-C-539457-1', updated_at = now()
 WHERE active IS TRUE AND code = 'D59B1AU514' AND nsn = '5340-01-368-8330' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11608311', updated_at = now()
 WHERE active IS TRUE AND code = 'D8NYZFACT5' AND nsn = '1015-01-006-0620' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8357330', updated_at = now()
 WHERE active IS TRUE AND code = 'DREKEZKSL6' AND nsn = '5365-01-181-6477' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '3161970-5', updated_at = now()
 WHERE active IS TRUE AND code = 'DYALHDJY7B' AND nsn = '5855-01-511-3991' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10861135', updated_at = now()
 WHERE active IS TRUE AND code = 'E3HT8X63N1' AND nsn = '5340-00-168-2371' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8383805', updated_at = now()
 WHERE active IS TRUE AND code = 'E4GZTJ9Z6R' AND nsn = '2540-00-589-6391' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '6762267, 62.90.073, 7767574', updated_at = now()
 WHERE active IS TRUE AND code = 'EP9TRZM4SQ' AND nsn = '2520-00-776-7574' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7321299, 5293029, 1268977', updated_at = now()
 WHERE active IS TRUE AND code = 'EPE8W9LYPM' AND nsn = '5935-00-295-6403' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '409750-3, 5104478, PC5104478', updated_at = now()
 WHERE active IS TRUE AND code = 'EQVZ93LC8N' AND nsn = '2920-01-151-2684' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11655319', updated_at = now()
 WHERE active IS TRUE AND code = 'EYXYEF4FPU' AND nsn = '5995-01-022-5578' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11674160', updated_at = now()
 WHERE active IS TRUE AND code = 'F3NY6N93U3' AND nsn = '3040-00-522-0409' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7404612', updated_at = now()
 WHERE active IS TRUE AND code = 'F7ZLSTN1GU' AND nsn = '5360-00-740-4612' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '145-4510932-41, 4JBTXS, AN824-4', updated_at = now()
 WHERE active IS TRUE AND code = 'FC6WFKN7T2' AND nsn = '4730-00-804-1923' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10911621', updated_at = now()
 WHERE active IS TRUE AND code = 'FKRZVZ84BT' AND nsn = '5330-00-879-3044' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11601809, 54200G1', updated_at = now()
 WHERE active IS TRUE AND code = 'FU91YTQKPX' AND nsn = '2540-00-930-8938' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5945458, 7064962, 10511556', updated_at = now()
 WHERE active IS TRUE AND code = 'G78X2QNY7D' AND nsn = '6550-00-337-7465' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5702617', updated_at = now()
 WHERE active IS TRUE AND code = 'GBEWJZWTLP' AND nsn = '3120-00-678-3229' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '216202', updated_at = now()
 WHERE active IS TRUE AND code = 'GBUSC3R9BG' AND nsn = '2530-01-478-0595' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10923988', updated_at = now()
 WHERE active IS TRUE AND code = 'GDRNXLHY1M' AND nsn = '2510-00-930-2012' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7387301, 25704-281600-05-0, 500396', updated_at = now()
 WHERE active IS TRUE AND code = 'GE3KHHYGEG' AND nsn = '5925-00-738-7301' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5118-155-19, MS15795-212, 5437', updated_at = now()
 WHERE active IS TRUE AND code = 'GKF7NX8CMQ' AND nsn = '5310-00-616-3023' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12283242', updated_at = now()
 WHERE active IS TRUE AND code = 'GN4SBESXKS' AND nsn = '6615-01-072-8152' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'W7PCX-5', updated_at = now()
 WHERE active IS TRUE AND code = 'GP1X591M8W' AND nsn = '5945-01-478-2482' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8585600', updated_at = now()
 WHERE active IS TRUE AND code = 'GWJFQWAEBP' AND nsn = '1220-00-546-9735' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '6151953', updated_at = now()
 WHERE active IS TRUE AND code = 'GXJRSE1HBQ' AND nsn = '5360-00-615-1953' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12504372, 422972', updated_at = now()
 WHERE active IS TRUE AND code = 'H18REHN3D8' AND nsn = '4820-01-573-8265' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10933574-1', updated_at = now()
 WHERE active IS TRUE AND code = 'H35HR894AH' AND nsn = '6220-01-076-9372' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '186485, 9670J, ANSI-B1821AH038F175N', updated_at = now()
 WHERE active IS TRUE AND code = 'H4V2WUY78U' AND nsn = '5305-00-269-2808' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10942893, 5330PL0895688', updated_at = now()
 WHERE active IS TRUE AND code = 'HGPDSUE4C1' AND nsn = '5330-00-570-4060' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '2223170, 1000FGOTC06, 1000FHOTC06', updated_at = now()
 WHERE active IS TRUE AND code = 'HGRMRYM5MX' AND nsn = '4930-01-459-1367' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11746948', updated_at = now()
 WHERE active IS TRUE AND code = 'HKXNDPJL67' AND nsn = '1240-01-055-9719' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10894808, 13207E6420', updated_at = now()
 WHERE active IS TRUE AND code = 'HUV9NX657V' AND nsn = '5945-00-083-0266' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11591283', updated_at = now()
 WHERE active IS TRUE AND code = 'J54UTSCA4S' AND nsn = '4730-00-947-7464' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '1015-080-7556, 10864133', updated_at = now()
 WHERE active IS TRUE AND code = 'JM2W7U2YCZ' AND nsn = '5995-00-080-7556' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10559345', updated_at = now()
 WHERE active IS TRUE AND code = 'JTYQ4BW51N' AND nsn = '1240-00-435-4722' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '112525429-002, 676704', updated_at = now()
 WHERE active IS TRUE AND code = 'K9DMR4Y1LD' AND nsn = '2590-01-578-1565' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7748753, 8551-24X, LH20PJM', updated_at = now()
 WHERE active IS TRUE AND code = 'KGN6NFCZF8' AND nsn = '3120-00-533-3378' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7062196-1', updated_at = now()
 WHERE active IS TRUE AND code = 'KHV4VL4JXC' AND nsn = '6150-00-410-1975' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '2GL908, 12360870, 12360870-2', updated_at = now()
 WHERE active IS TRUE AND code = 'KMLTS73X7P' AND nsn = '6220-01-297-3217' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8677114', updated_at = now()
 WHERE active IS TRUE AND code = 'KVEB7MZGHL' AND nsn = '5360-00-318-8198' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '501129, 7767318', updated_at = now()
 WHERE active IS TRUE AND code = 'LXUTP2YKYC' AND nsn = '5310-00-776-7318' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11655451', updated_at = now()
 WHERE active IS TRUE AND code = 'M7SKF4YS84' AND nsn = '2815-00-410-1976' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11733402', updated_at = now()
 WHERE active IS TRUE AND code = 'M82Q6GYYQ8' AND nsn = '1240-00-393-0446' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '6041H308, AN3370-1, MIL-PRF-6106', updated_at = now()
 WHERE active IS TRUE AND code = 'MY6FMRB4TK' AND nsn = '5945-01-297-5913' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '6307C3, 000625036307, 11111-0-000633', updated_at = now()
 WHERE active IS TRUE AND code = 'N283HTFDYZ' AND nsn = '3110-00-812-7805' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '1108898, 884985, 7389561', updated_at = now()
 WHERE active IS TRUE AND code = 'NHKX734CDA' AND nsn = '2920-00-640-7300' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10-037005-361, 10-37005-361, 8395482', updated_at = now()
 WHERE active IS TRUE AND code = 'P1TGDA7B4S' AND nsn = '5975-00-752-2746' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '161075, 1030188, 10875132', updated_at = now()
 WHERE active IS TRUE AND code = 'PBDTTZ5MSQ' AND nsn = '6210-00-715-3839' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '1015-517-3836, 5173836', updated_at = now()
 WHERE active IS TRUE AND code = 'PBKW8BNCRP' AND nsn = '5360-00-517-3836' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10911460', updated_at = now()
 WHERE active IS TRUE AND code = 'PKBWG45NU5' AND nsn = '5330-00-884-4857' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12329505, 12333040, 25100', updated_at = now()
 WHERE active IS TRUE AND code = 'PUVDS5M6C1' AND nsn = '6110-01-183-8376' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12360865, 12360865X', updated_at = now()
 WHERE active IS TRUE AND code = 'PW6ZSTCHNU' AND nsn = '5961-01-305-8848' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12354444', updated_at = now()
 WHERE active IS TRUE AND code = 'Q18JYENMP7' AND nsn = '5340-01-433-0518' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10864206', updated_at = now()
 WHERE active IS TRUE AND code = 'Q792DHU128' AND nsn = '2510-00-105-6154' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12272900', updated_at = now()
 WHERE active IS TRUE AND code = 'QAHA4WD5D3' AND nsn = '1240-01-149-8302' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11673897-2', updated_at = now()
 WHERE active IS TRUE AND code = 'QB345ELGXV' AND nsn = '3040-01-089-4999' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '6157862', updated_at = now()
 WHERE active IS TRUE AND code = 'QDWBVYL8BC' AND nsn = '3040-00-615-7862' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5704479', updated_at = now()
 WHERE active IS TRUE AND code = 'QPQTYD6WJT' AND nsn = '2815-00-410-1957' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11645185', updated_at = now()
 WHERE active IS TRUE AND code = 'QRK8M2BBEQ' AND nsn = '5930-00-256-5535' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '2300094-181310.00.0, 7404600', updated_at = now()
 WHERE active IS TRUE AND code = 'QZHMM6PZ75' AND nsn = '2540-00-740-4600' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10951334', updated_at = now()
 WHERE active IS TRUE AND code = 'RAJNF27AJ9' AND nsn = '4730-00-402-5143' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7726507P12, 8763361, N3', updated_at = now()
 WHERE active IS TRUE AND code = 'RG8LMS89QY' AND nsn = '5340-00-705-5841' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11655460', updated_at = now()
 WHERE active IS TRUE AND code = 'RM7W8QWC9H' AND nsn = '5340-00-613-6866' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'A615', updated_at = now()
 WHERE active IS TRUE AND code = 'RNZE6WASLU' AND nsn = '6620-00-933-5546' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7056620, 7056620-7722972, 7722972', updated_at = now()
 WHERE active IS TRUE AND code = 'RQ1Q4D4YE4' AND nsn = '5365-00-772-2972' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '7324661', updated_at = now()
 WHERE active IS TRUE AND code = 'RYK8MQFJKR' AND nsn = '4730-00-678-3299' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5008867, 5305-500-8867', updated_at = now()
 WHERE active IS TRUE AND code = 'S2UJEYHSJ5' AND nsn = '5305-00-500-8867' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10915880', updated_at = now()
 WHERE active IS TRUE AND code = 'S31W9GUM32' AND nsn = '2540-00-089-8797' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '1TL1-2D, MS24658-22D, 402362-2', updated_at = now()
 WHERE active IS TRUE AND code = 'S5YNWM9F1N' AND nsn = '5930-00-843-8990' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8767932', updated_at = now()
 WHERE active IS TRUE AND code = 'SQLFKWD69W' AND nsn = '5315-00-740-3335' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '1678000, SM-C-804914', updated_at = now()
 WHERE active IS TRUE AND code = 'SSLBKRQ52P' AND nsn = '1240-01-063-6135' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12253409', updated_at = now()
 WHERE active IS TRUE AND code = 'SYPK28ENGP' AND nsn = '5330-01-061-2433' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10917139, B8205-6-2, B8205X6X2', updated_at = now()
 WHERE active IS TRUE AND code = 'TGD825QDHP' AND nsn = '4730-00-081-4929' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11642920', updated_at = now()
 WHERE active IS TRUE AND code = 'TKQYWTR73J' AND nsn = '9320-00-403-9497' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'AS50151, M83723-23F0801N, M83723/23R0801N', updated_at = now()
 WHERE active IS TRUE AND code = 'TTLMF37VQ6' AND nsn = '5935-01-250-8792' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'MDC-E2687', updated_at = now()
 WHERE active IS TRUE AND code = 'TXL9JLHB6T' AND nsn = '3030-01-267-4686' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10922309', updated_at = now()
 WHERE active IS TRUE AND code = 'U38UCVKF1T' AND nsn = '6220-00-933-9521' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5172835', updated_at = now()
 WHERE active IS TRUE AND code = 'U773YAL32Q' AND nsn = '5360-00-517-2835' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '099-00134-00 ITEM 89, 159-40005-00, 2-212 N0674-70', updated_at = now()
 WHERE active IS TRUE AND code = 'U7NTW8GY2U' AND nsn = '5331-00-984-3756' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '62.31.016, 7767871, 8893022', updated_at = now()
 WHERE active IS TRUE AND code = 'UW411UP6JD' AND nsn = '5310-00-776-7871' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = 'MS15003-4, 271283, 126152', updated_at = now()
 WHERE active IS TRUE AND code = 'V318G77X4G' AND nsn = '4730-00-172-0028' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '135273, 216133', updated_at = now()
 WHERE active IS TRUE AND code = 'VCTY5M9GG3' AND nsn = '4320-01-478-0622' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8619402-1', updated_at = now()
 WHERE active IS TRUE AND code = 'VVFWME8U9P' AND nsn = '5995-00-071-4483' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '302221, 4192457', updated_at = now()
 WHERE active IS TRUE AND code = 'WKE6EC2QE5' AND nsn = '4820-01-120-6080' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '5-4-1303-97, 402350213, 40993AX', updated_at = now()
 WHERE active IS TRUE AND code = 'WLDA6FAJXC' AND nsn = '5305-00-269-3237' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '216137, 673219', updated_at = now()
 WHERE active IS TRUE AND code = 'WPM517KDDK' AND nsn = '4810-01-484-8509' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11631599', updated_at = now()
 WHERE active IS TRUE AND code = 'X5A78PBZJZ' AND nsn = '2920-00-125-3824' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12355239', updated_at = now()
 WHERE active IS TRUE AND code = 'XF397TZVYT' AND nsn = '6220-01-300-6429' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8089-160P3, 8089-160-P3, 8449047', updated_at = now()
 WHERE active IS TRUE AND code = 'XM1ALGR5QJ' AND nsn = '5330-00-231-6438' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '11599715', updated_at = now()
 WHERE active IS TRUE AND code = 'XQ3K4W2NV2' AND nsn = '5995-00-855-5836' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '136821', updated_at = now()
 WHERE active IS TRUE AND code = 'XV9X1MAMVZ' AND nsn = '2990-01-553-6301' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '10917139, B8205-6-2, B8205X6X2', updated_at = now()
 WHERE active IS TRUE AND code = 'YGMNALWFUV' AND nsn = '4730-00-081-4929' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '8201146', updated_at = now()
 WHERE active IS TRUE AND code = 'YQHR3M6PHW' AND nsn = '5310-00-595-5818' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '12253143', updated_at = now()
 WHERE active IS TRUE AND code = 'YTS4BAUJTT' AND nsn = '2530-01-037-3310' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint

UPDATE products
   SET part_number = '136521', updated_at = now()
 WHERE active IS TRUE AND code = 'ZEQ74RDPT8' AND nsn = '6220-01-483-7872' AND (part_number IS NULL OR btrim(part_number) = '');

--> statement-breakpoint
