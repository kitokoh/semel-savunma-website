-- DATA-SAFETY-REVIEWED: 108 active products whose name_en is empty. Names EN/RU/UK are standard technical translations of the French/Turkish part name already on the sheet (no new claim about the part). Each UPDATE requires the exact code and only fills a column that is still empty: an operator-entered name is never overwritten. No product, stock, order, price or user row is deleted. Rollback: set these name_en/name_ru/name_uk back to NULL for the codes below.

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Coupling'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Муфта'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Муфта'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5985121655582';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Power supply'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Блок питания'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Блок живлення'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6130121619869';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Power supply'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Блок питания'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Блок живлення'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1290121810737';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Heater'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Отопитель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Опалювач'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2540121730345';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Switching device'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Коммутационное устройство'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комутаційний пристрій'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6680123212929';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Switching device'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Коммутационное устройство'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комутаційний пристрій'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6680121429967';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Measuring instrument'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Измерительный прибор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Вимірювальний прилад'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6685121417535';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Measuring instrument'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Измерительный прибор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Вимірювальний прилад'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6685121783658';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Glow plug'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Свеча накаливания'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Свічка розжарювання'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2920121436408';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Glow plug'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Свеча накаливания'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Свічка розжарювання'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2920121725656';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Distribution box'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Распределительная коробка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Розподільна коробка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6110121413161';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Relay box'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Блок реле'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Блок реле'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5945121521227';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Swing arm'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Качающийся рычаг'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Хитний важіль'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2530121990041';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Stop / thrust piece'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Упор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Упор'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2520123219461';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W16VS8204G021'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11649';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W17VS8204G022'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11650';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W19VS8204G024'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11651';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W21VS8204G012'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11652';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W24VS8204G026'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11653';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W2VS8204G014'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11654';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W4VS8204G016'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11655';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W5VS8204G017'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11656';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W6VS8204G018'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11657';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'CABLE ASSY NSN:W9VS8204G028'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабельный узел'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабельний вузол'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11658';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'COVER P/N:1465530903'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Крышка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кришка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1465530900903';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Sensor'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Датчик'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Датчик'),
       updated_at = now()
 WHERE active IS TRUE AND code = '0085425717';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Steering sensor'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Датчик рулевого управления'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Датчик кермового керування'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2530121462472';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Printed circuit board'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Печатная плата'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Друкована плата'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1285121785179';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Printed circuit board'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Печатная плата'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Друкована плата'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1285121785180';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Locking pawl'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Стопорная собачка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Стопорна собачка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121937798';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Electronic component'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электронный компонент'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електронний компонент'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1285121792592';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Electronic components'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электронные компоненты'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електронні компоненти'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5999140404609';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Injection timing corrector'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Корректор впрыска'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Коректор упорскування'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2815121428762';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Cable'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабель'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6150123306101';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Cable'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кабель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кабель'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6150123337514';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Shut-off device'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Устройство отключения'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Пристрій вимкнення'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2915121910310';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Lighting device'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Осветительное устройство'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Освітлювальний пристрій'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121537785';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Switching device'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Коммутационное устройство'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комутаційний пристрій'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5930121780069';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'ELECTRIC CABLE P/N:462 540 0008'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электрический кабель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електричний кабель'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11000';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Control unit assembly'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Блок управления в сборе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Блок керування в зборі'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6605123273876';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Control unit assembly'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Блок управления в сборе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Блок керування в зборі'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6605123273065';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Cell assembly'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Блок ячеек в сборе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Блок комірок у зборі'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121458316';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Transformer assembly'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Трансформаторный блок в сборе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Трансформаторний блок у зборі'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5950121524386';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'GASKET P/N:12555733'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Прокладка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Прокладка'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A10042';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Combustion generator'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Генератор горения'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Генератор горіння'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2920121535009';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Pump unit'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Насосный агрегат'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Насосний агрегат'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1290121783410';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Indicator'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Указатель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Покажчик'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2940123198673';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Compressed air system'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Система сжатого воздуха'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Система стисненого повітря'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1285121792601';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Insulator'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Изолятор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Ізолятор'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5970121851029';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Contact set'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Комплект контактов'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комплект контактів'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1285121785175';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Bearing shell set'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Комплект вкладышей'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комплект вкладишів'),
       updated_at = now()
 WHERE active IS TRUE AND code = '3120121428745';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Spare parts kit'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Комплект запасных частей'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комплект запасних частин'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2910121916109';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Spare parts kit'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Комплект запасных частей'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Комплект запасних частин'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2520123122862';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Calibration device'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Калибровочное устройство'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Калібрувальний пристрій'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5820121379231';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Ball bearing'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шарикоподшипник'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кульковий підшипник'),
       updated_at = now()
 WHERE active IS TRUE AND code = '3110121525921';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Ball bearing'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шарикоподшипник'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кульковий підшипник'),
       updated_at = now()
 WHERE active IS TRUE AND code = '3110121322056';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Electrical line'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электрическая линия'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електрична лінія'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2590121760254';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Electrical line'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электрическая линия'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електрична лінія'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2590121760251';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Electrical line'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электрическая линия'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електрична лінія'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2590121760255';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Manual control lever'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Рычаг ручного управления'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Важіль ручного керування'),
       updated_at = now()
 WHERE active IS TRUE AND code = '3040008390150';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Lamakia'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Ламакия'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Ламакія'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11661';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Lens'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Линза'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Лінза'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121537804';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Lens'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Линза'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Лінза'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121537822';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'DC motor'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электродвигатель постоянного тока'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електродвигун постійного струму'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6105121515076';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'DC motor'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электродвигатель постоянного тока'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електродвигун постійного струму'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6105123055033';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Control motor'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Управляющий двигатель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Керуючий двигун'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6105121657444';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Nozzle MS290GDT'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Форсунка MS290GDT'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Форсунка MS290GDT'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A10064';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Armoured periscope'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Бронированный перископ'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Броньований перископ'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6650121734863';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Engine exhaust pipe'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Выхлопная труба двигателя'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Вихлопна труба двигуна'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2990009876951';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Grooved pulley'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Ручейковый шкив'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Рівчаковий шків'),
       updated_at = now()
 WHERE active IS TRUE AND code = '3020123484395';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Steering oil pump'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Насос масла рулевого управления'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Насос оли кермового керування'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2530121340527';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Intermediate piece'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Промежуточная деталь'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Проміжна деталь'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121537864';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Prism'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Призма'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Призма'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121537806';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Prism'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Призма'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Призма'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121496056';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Prism'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Призма'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Призма'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121787718';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Eye protection'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Защита глаз'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Захист очей'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121516386';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Electrical frame'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электрическая рама'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електрична рама'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1285121792167';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'REGULATOR P/N:6010702745'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Регулятор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Регулятор'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6010702742745';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hydraulic fluid reservoir'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Бачок гидравлической жидкости'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Бачок гідравлічної рідини'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2590143499621';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Fitting'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Штуцер / соединитель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Штуцер / з''єднувач'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4730000807042';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Bearing'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Подшипник'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Підшипник'),
       updated_at = now()
 WHERE active IS TRUE AND code = '3110121468484';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Receiver'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Приёмник'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Приймач'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1265121406984';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Reducer'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Переходник-редуктор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Перехідник-редуктор'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4730123124467';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Regulator'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Регулятор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Регулятор'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6110121598363';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Regulator'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Регулятор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Регулятор'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2930121676434';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Pressure regulator'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Регулятор давления'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Регулятор тиску'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2530121657451';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Pressure switch'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Реле давления'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Реле тиску'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5930121452226';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Stator assembly, torque converter'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Статор гидротрансформатора в сборе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Статор гідротрансформатора в зборі'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2520007587215';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Stator, torque converter'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Статор гидротрансформатора'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Статор гідротрансформатора'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2520010070343';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Control and distribution unit'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Блок управления и распределения'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Блок керування та розподілу'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1265121406986';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Synchro transmitter'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Сельсин-датчик'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Сельсин-датчик'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5990121652639';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Synchro transmitter'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Сельсин-датчик'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Сельсин-датчик'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2990121652641';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Plastic set'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Пластиковый комплект'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Пластиковий комплект'),
       updated_at = now()
 WHERE active IS TRUE AND code = 'A11662';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Bracket'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кронштейн'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кронштейн'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121537797';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Remote thermometer'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Дистанционный термометр'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Дистанційний термометр'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6685123265326';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Observation head'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Головка наблюдения'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Головка спостереження'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1240121408579';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'High/low pressure valve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Клапан высокого/низкого давления'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Клапан високого/низького тиску'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6065689079076';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Positive crankcase ventilation valve (CDR)'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Клапан вентиляции картера (CDR)'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Клапан вентиляції картера (CDR)'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2990011479284';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Valve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Клапан'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Клапан'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4310121421863';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Valve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Клапан'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Клапан'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2530121597841';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Throttle valve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Дроссельный клапан'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Дросельний клапан'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4820121832536';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Control valve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Регулирующий клапан'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Регулювальний клапан'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4820121542016';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Control valve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Управляющий клапан'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Керуючий клапан'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2530121850895';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Electrical amplifier'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Электрический усилитель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Електричний підсилювач'),
       updated_at = now()
 WHERE active IS TRUE AND code = '1285121785187';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Pressure control valve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Клапан-регулятор давления'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Клапан-регулятор тиску'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4820121521220';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Fan'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Вентилятор'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Вентилятор'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4140143405218';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Heat exchanger'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Теплообменник'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Теплообмінник'),
       updated_at = now()
 WHERE active IS TRUE AND code = '6020700070079';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Heating element'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Нагревательный элемент'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Нагрівальний елемент'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4540121934950';

--> statement-breakpoint
