-- DATA-SAFETY-REVIEWED: 25 active products whose name_en is empty and whose name_fr is only the NSN. The English/Russian/Ukrainian names are the official item names published for the exact NSN on iso-group.com (German item name in the source). Each UPDATE requires the exact code and only fills a column that is still empty. No product, stock, order, price or user row is deleted. Rollback: set these name_en/name_ru/name_uk back to NULL for the codes below.

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Injector nozzle'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Форсунка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Форсунка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2815123556066';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Glow plug'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Свеча накаливания'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Свічка розжарювання'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2920121927601';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Trim panel'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Облицовка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Облицювання'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2510121935325';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Cover'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Крышка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кришка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2510123226077';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Switch panel'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Панель переключателей'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Панель перемикачів'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2510123479952';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Housing'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Корпус'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Корпус'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2510123479953';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Cover'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Крышка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кришка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2510123223898';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Valve'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Клапан'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Клапан'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2815123554376';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Bracket'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Кронштейн'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Кронштейн'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2910123309139';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Lever'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Рычаг'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Важіль'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2910123355876';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Cap'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Колпачок'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Ковпачок'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2910123356237';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Filter element'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Фильтрующий элемент'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Фільтрувальний елемент'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2940123437165';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Coil assembly'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Катушка в сборе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Котушка в зборі'),
       updated_at = now()
 WHERE active IS TRUE AND code = '2990009731417';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Filter'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Фильтр'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Фільтр'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4330013022573';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hose assembly'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шланг в сборе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Шланг у зборі'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4720000892138';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hose pipe'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шланг-трубка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Шланг-трубка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4720123316342';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hose assembly'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шланг в сборе'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Шланг у зборі'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4720007196987';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hose'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шланг'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Шланг'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4720123355341';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hose pipe'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шланг-трубка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Шланг-трубка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4720123287841';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hose pipe'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шланг-трубка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Шланг-трубка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4720123552665';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Hose'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Шланг'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Шланг'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4720123557585';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Plug'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Пробка'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Пробка'),
       updated_at = now()
 WHERE active IS TRUE AND code = '4730123264291';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Switch'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Переключатель'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Перемикач'),
       updated_at = now()
 WHERE active IS TRUE AND code = '5930123552937';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Plastic strip'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Пластиковая полоса'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Пластикова смуга'),
       updated_at = now()
 WHERE active IS TRUE AND code = '9330123378099';

--> statement-breakpoint

UPDATE products
   SET name_en = COALESCE(NULLIF(btrim(name_en), ''), 'Non-metallic U-profile'),
       name_ru = COALESCE(NULLIF(btrim(name_ru), ''), 'Неметаллический U-профиль'),
       name_uk = COALESCE(NULLIF(btrim(name_uk), ''), 'Неметалевий U-профіль'),
       updated_at = now()
 WHERE active IS TRUE AND code = '9390123093105';

--> statement-breakpoint
