-- ── Blog : articles d'entreprise publiés depuis Admin → Blog ─────────────────
-- Un article = une ligne, une colonne par langue (TR référence, puis FR, EN,
-- AR, RU, UK). Une langue vide retombe sur le turc, puis l'anglais : un article
-- n'apparaît jamais blanc dans une langue où il n'est pas encore traduit.
--
-- Le corps est du Markdown restreint (##, ###, listes, citations, gras,
-- italique, liens) : il est converti en HTML au rendu, jamais injecté brut.

CREATE TABLE IF NOT EXISTS "blog_categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" text NOT NULL,
  "name_fr" text NOT NULL,
  "name_tr" text,
  "name_en" text,
  "name_ar" text,
  "name_ru" text,
  "name_uk" text,
  "sort_order" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "blog_categories_slug_uq" ON "blog_categories" ("slug");
CREATE INDEX IF NOT EXISTS "blog_categories_order_idx" ON "blog_categories" ("sort_order");

CREATE TABLE IF NOT EXISTS "blog_posts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" text NOT NULL,
  "category_id" uuid REFERENCES "blog_categories"("id") ON DELETE SET NULL,
  "cover_url" text,
  "author_name" text NOT NULL DEFAULT 'Semel Savunma',
  "status" text NOT NULL DEFAULT 'draft',
  "published_at" timestamptz,
  "featured" boolean NOT NULL DEFAULT false,
  "reading_minutes" integer NOT NULL DEFAULT 4,
  "tags" text NOT NULL DEFAULT '',

  "title_tr" text NOT NULL,
  "title_fr" text,
  "title_en" text,
  "title_ar" text,
  "title_ru" text,
  "title_uk" text,

  "excerpt_tr" text NOT NULL DEFAULT '',
  "excerpt_fr" text,
  "excerpt_en" text,
  "excerpt_ar" text,
  "excerpt_ru" text,
  "excerpt_uk" text,

  "body_tr" text NOT NULL DEFAULT '',
  "body_fr" text,
  "body_en" text,
  "body_ar" text,
  "body_ru" text,
  "body_uk" text,

  "seo_title_tr" text,
  "seo_title_fr" text,
  "seo_title_en" text,
  "seo_title_ar" text,
  "seo_title_ru" text,
  "seo_title_uk" text,
  "seo_desc_tr" text,
  "seo_desc_fr" text,
  "seo_desc_en" text,
  "seo_desc_ar" text,
  "seo_desc_ru" text,
  "seo_desc_uk" text,

  "views" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "blog_posts_slug_uq" ON "blog_posts" ("slug");
CREATE INDEX IF NOT EXISTS "blog_posts_status_idx" ON "blog_posts" ("status", "published_at");
CREATE INDEX IF NOT EXISTS "blog_posts_category_idx" ON "blog_posts" ("category_id");

-- ── Rubriques de départ ─────────────────────────────────────────────────────
-- Les rubriques d'un fournisseur de pièces de rechange militaires : catalogue
-- et référencement, production, qualité et traçabilité, logistique, normes.
INSERT INTO blog_categories (slug, name_tr, name_fr, name_en, name_ar, name_ru, name_uk, sort_order)
SELECT v.slug, v.name_tr, v.name_fr, v.name_en, v.name_ar, v.name_ru, v.name_uk, v.sort_order
FROM (VALUES
  ('catalogue', 'Katalog ve NSN', 'Catalogue et NSN', 'Catalogue and NSN', 'الكتالوج وNSN', 'Каталог и NSN', 'Каталог і NSN', 10),
  ('uretim', 'Üretim', 'Production', 'Manufacturing', 'الإنتاج', 'Производство', 'Виробництво', 20),
  ('kalite', 'Kalite ve izlenebilirlik', 'Qualité et traçabilité', 'Quality and traceability', 'الجودة والتتبع', 'Качество и прослеживаемость', 'Якість і простежуваність', 30),
  ('tedarik', 'Tedarik ve lojistik', 'Approvisionnement et logistique', 'Sourcing and logistics', 'التوريد واللوجستيات', 'Поставки и логистика', 'Постачання і логістика', 40),
  ('mevzuat', 'Mevzuat ve standartlar', 'Réglementation et normes', 'Regulation and standards', 'اللوائح والمعايير', 'Нормативы и стандарты', 'Нормативи і стандарти', 50)
) AS v(slug, name_tr, name_fr, name_en, name_ar, name_ru, name_uk, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM blog_categories);

-- ── Trois articles de départ, dans les six langues ──────────────────────────
-- Publiés : le blog n'est pas une page vide au premier lancement. Ils se
-- modifient ou se suppriment depuis Admin → Blog.
INSERT INTO blog_posts (
  slug, category_id, cover_url, status, published_at, featured, reading_minutes, tags,
  title_tr, title_fr, title_en, title_ar, title_ru, title_uk,
  excerpt_tr, excerpt_fr, excerpt_en, excerpt_ar, excerpt_ru, excerpt_uk,
  body_tr, body_fr, body_en, body_ar, body_ru, body_uk
)
SELECT
  v.slug,
  (SELECT id FROM blog_categories WHERE slug = v.category_slug),
  v.cover_url, 'published', now() - (v.days_ago || ' days')::interval, v.featured, v.reading_minutes, v.tags,
  v.title_tr, v.title_fr, v.title_en, v.title_ar, v.title_ru, v.title_uk,
  v.excerpt_tr, v.excerpt_fr, v.excerpt_en, v.excerpt_ar, v.excerpt_ru, v.excerpt_uk,
  v.body_tr, v.body_fr, v.body_en, v.body_ar, v.body_ru, v.body_uk
FROM (VALUES
  (
    'nsn-nedir-nasil-okunur', 'catalogue', '/images/warehouse.jpg', 3, true, 5, 'NSN, katalog, referans',
    'NSN nedir, nasıl okunur?',
    'Le NSN : ce qu’il code et comment le lire',
    'What an NSN is and how to read one',
    'ما هو NSN وكيف يُقرأ؟',
    'Что такое NSN и как его читать',
    'Що таке NSN і як його читати',
    'Bir parçanın doğru tedarik edilmesi, numarasının doğru okunmasıyla başlar. NSN yapısını ve teklif isterken gereken bilgileri açıklıyoruz.',
    'Un bon approvisionnement commence par une référence lue correctement. Nous expliquons la structure du NSN et les informations à fournir pour une demande de devis.',
    'A correct supply starts with a correctly read reference number. We explain how an NSN is structured and what to send with a quotation request.',
    'يبدأ التوريد الصحيح بقراءة صحيحة لرقم القطعة. نوضح بنية NSN والمعلومات اللازمة لطلب عرض سعر.',
    'Правильная поставка начинается с правильно прочитанного номера. Разбираем структуру NSN и данные, нужные для запроса предложения.',
    'Правильне постачання починається з правильного прочитаного номера. Розбираємо структуру NSN і дані, потрібні для запиту пропозиції.',
    E'NSN (National Stock Number) 13 haneli bir stok numarasıdır. İlk dört hane parçanın sınıflandırma grubunu, kalan dokuz hane ise o grup içindeki benzersiz numarayı belirtir.\n\n## Neden önemli\n\nAynı parça, farklı platformlarda farklı üretici kodlarıyla görünebilir. NSN, bu kodların tek bir referansta buluşmasını sağlar; yanlış parça riskini azaltır.\n\n## Teklif isterken neler gerekir\n\n- NSN veya üretici parça numarası\n- Kullanım yeri (platform, sistem)\n- Adet ve teslim yeri\n- Varsa teknik doküman veya fotoğraf\n\n## Sık yapılan hata\n\nYalnızca parça adıyla istek göndermek. «Hidrolik pompa» yüzlerce farklı ürünü tanımlar; numara olmadan teklif ya gecikir ya da yanlış parçaya gider.\n\n> Doğru numara, doğru parça, doğru zaman.',
    E'Un NSN (National Stock Number) est un numéro de stock à 13 chiffres. Les quatre premiers chiffres désignent la classe de la pièce, les neuf suivants son identifiant unique dans cette classe.\n\n## Pourquoi c’est utile\n\nLa même pièce apparaît souvent sous plusieurs codes constructeur. Le NSN les réunit sous une seule référence et réduit le risque d’erreur de livraison.\n\n## Ce qu’il faut fournir pour un devis\n\n- Le NSN ou la référence constructeur\n- L’usage prévu (plateforme, système)\n- La quantité et le lieu de livraison\n- Un document technique ou une photo si vous en avez\n\n## L’erreur la plus fréquente\n\nEnvoyer une demande avec le seul nom de la pièce. « Pompe hydraulique » désigne des centaines de produits : sans numéro, le devis arrive en retard ou porte sur la mauvaise pièce.\n\n> La bonne référence, la bonne pièce, au bon moment.',
    E'An NSN (National Stock Number) is a 13-digit stock number. The first four digits give the item''s class, the remaining nine its unique identifier within that class.\n\n## Why it matters\n\nThe same part often appears under several manufacturer codes. The NSN ties them to one reference and lowers the risk of a wrong delivery.\n\n## What to send with a quotation request\n\n- The NSN or the manufacturer part number\n- Where it is used (platform, system)\n- Quantity and delivery address\n- A technical document or photo, if you have one\n\n## The most common mistake\n\nSending a request with only the part name. "Hydraulic pump" describes hundreds of products: without a number, the quotation is late or quotes the wrong part.\n\n> The right reference, the right part, at the right time.',
    E'NSN (National Stock Number) هو رقم مخزون من 13 خانة. تحدد الخانات الأربع الأولى صنف القطعة، وتحدد التسع التالية معرّفها الفريد داخل الصنف.\n\n## لماذا يهم\n\nقد تظهر القطعة نفسها تحت عدة رموز من الشركات المصنعة. يجمع NSN هذه الرموز في مرجع واحد ويقلل خطر تسليم قطعة خاطئة.\n\n## ما يجب إرساله مع طلب عرض السعر\n\n- رقم NSN أو رقم القطعة لدى المصنع\n- مكان الاستخدام (المنصة أو النظام)\n- الكمية وعنوان التسليم\n- مستند فني أو صورة إن توفرت\n\n## الخطأ الأكثر شيوعًا\n\nإرسال الطلب باسم القطعة فقط. عبارة «مضخة هيدروليكية» تصف مئات المنتجات: بدون رقم يتأخر العرض أو يخص القطعة الخطأ.\n\n> المرجع الصحيح، القطعة الصحيحة، في الوقت الصحيح.',
    E'NSN (National Stock Number) — 13-значный номер запаса. Первые четыре цифры задают класс изделия, остальные девять — уникальный номер внутри класса.\n\n## Почему это важно\n\nОдна и та же деталь часто встречается под разными кодами производителей. NSN сводит их к одному обозначению и снижает риск поставки не той детали.\n\n## Что приложить к запросу предложения\n\n- NSN или номер детали у производителя\n- Где применяется (платформа, система)\n- Количество и адрес доставки\n- Технический документ или фото, если есть\n\n## Самая частая ошибка\n\nОтправить запрос только с названием детали. «Гидравлический насос» — это сотни изделий: без номера предложение придёт позже или будет на другую деталь.\n\n> Верное обозначение, верная деталь, в срок.',
    E'NSN (National Stock Number) — 13-значний номер запасу. Перші чотири цифри задають клас виробу, решта дев’ять — унікальний номер у межах класу.\n\n## Чому це важливо\n\nТа сама деталь часто трапляється під різними кодами виробників. NSN зводить їх до одного позначення та зменшує ризик постачання не тієї деталі.\n\n## Що додати до запиту пропозиції\n\n- NSN або номер деталі у виробника\n- Де застосовується (платформа, система)\n- Кількість і адреса доставки\n- Технічний документ або фото, якщо є\n\n## Найпоширеніша помилка\n\nНадіслати запит лише з назвою деталі. «Гідравлічний насос» — це сотні виробів: без номера пропозиція запізниться або стосуватиметься іншої деталі.\n\n> Правильне позначення, правильна деталь, у строк.'
  ),
  (
    'yerlilestirme-neden-baslar', 'uretim', '/images/cnc-lathe.jpg', 9, false, 4, 'yerlileştirme, üretim, Ar-Ge',
    'Yerlileştirme nereden başlar?',
    'Par où commence la localisation d’une pièce ?',
    'Where localisation of a part begins',
    'من أين تبدأ صناعة القطعة محليًا؟',
    'С чего начинается локализация детали',
    'З чого починається локалізація деталі',
    'Tedarik zinciri kesintileri, kritik parçaların yurt içinde üretilmesini gündeme getiriyor. İyi bir yerlileştirme, parçanın değil ihtiyacın tanımlanmasıyla başlar.',
    'Les ruptures d’approvisionnement remettent la production locale au premier plan. Une bonne localisation commence par la définition du besoin, pas par la pièce.',
    'Supply disruptions have put local manufacturing back on the agenda. Good localisation starts by defining the need, not the part.',
    'أعادت انقطاعات التوريد إنتاج القطع محليًا إلى الواجهة. تبدأ الصناعة المحلية الجيدة بتحديد الحاجة لا بالقطعة.',
    'Перебои в поставках вернули в повестку локальное производство. Хорошая локализация начинается с определения потребности, а не детали.',
    'Перебої в постачанні повернули локальне виробництво до порядку денного. Добра локалізація починається з визначення потреби, а не деталі.',
    E'Bir parçayı yurt içinde üretmek, çoğu zaman yalnızca bir imalat kararı değildir: malzeme, ısıl işlem, ölçüm ve sertifikasyon zincirinin birlikte kurulması gerekir.\n\n## İlk adım: ihtiyacı tanımlamak\n\nYıllık tüketim, kritiklik ve tedarik süresi ölçülür. Her parça yerlileştirmeye uygun değildir; hacmi düşük ve teknik dokümanı eksik parçalar için maliyet hızla yükselir.\n\n## İkinci adım: teknik dosya\n\nToleranslar, malzeme ve yüzey işlemleri net olmalıdır. Eksik bir teknik resim, üretimde değil montajda ortaya çıkan bir hataya dönüşür.\n\n## Üçüncü adım: doğrulama\n\nNumune, ölçüm raporu ve gerekli testler olmadan seri üretime geçilmez. Bu aşama atlanırsa kazanılan zaman, iade ve duruş olarak geri döner.',
    E'Produire une pièce localement n’est pas seulement une décision d’usinage : il faut bâtir ensemble la chaîne matière, traitement thermique, métrologie et certification.\n\n## Première étape : définir le besoin\n\nOn mesure la consommation annuelle, la criticité et le délai d’approvisionnement. Toutes les pièces ne se prêtent pas à la localisation : pour un faible volume et une documentation incomplète, le coût monte vite.\n\n## Deuxième étape : le dossier technique\n\nTolérances, matière et traitements de surface doivent être explicites. Un plan incomplet devient une erreur qui n’apparaît pas à l’usinage mais au montage.\n\n## Troisième étape : la validation\n\nOn ne passe pas en série sans échantillon, rapport de mesure et essais requis. Sauter cette étape fait revenir le temps gagné en retours et en arrêts de ligne.',
    E'Making a part locally is not only a machining decision: the material, heat treatment, metrology and certification chain has to be built together.\n\n## First step: define the need\n\nMeasure annual consumption, criticality and lead time. Not every part suits localisation: with low volume and incomplete documentation, cost rises quickly.\n\n## Second step: the technical file\n\nTolerances, material and surface treatments must be explicit. An incomplete drawing becomes an error that shows up at assembly rather than at machining.\n\n## Third step: validation\n\nNo serial production without a sample, a measurement report and the required tests. Skipping this step brings the saved time back as returns and line stoppages.',
    E'إنتاج قطعة محليًا ليس قرار تصنيع فقط: يجب بناء سلسلة المادة والمعالجة الحرارية والقياس والاعتماد معًا.\n\n## الخطوة الأولى: تحديد الحاجة\n\nتُقاس الاستهلاك السنوي والأهمية ومدة التوريد. ليست كل قطعة مناسبة للتصنيع المحلي: مع الكميات الصغيرة والوثائق الناقصة ترتفع الكلفة سريعًا.\n\n## الخطوة الثانية: الملف الفني\n\nيجب أن تكون التفاوتات والمادة ومعالجات السطح واضحة. الرسم الناقص يتحول إلى خطأ يظهر عند التركيب لا عند التصنيع.\n\n## الخطوة الثالثة: التحقق\n\nلا يُنتقل إلى الإنتاج التسلسلي دون عيّنة وتقرير قياس والاختبارات المطلوبة. تخطي هذه المرحلة يعيد الوقت الموفّر على شكل مرتجعات وتوقفات.',
    E'Выпускать деталь локально — это не только решение о механообработке: нужно вместе выстроить цепочку материала, термообработки, метрологии и сертификации.\n\n## Первый шаг: определить потребность\n\nСчитают годовое потребление, критичность и срок поставки. Не каждая деталь подходит для локализации: при малом объёме и неполной документации стоимость быстро растёт.\n\n## Второй шаг: техническое досье\n\nДопуски, материал и обработка поверхности должны быть явными. Неполный чертёж превращается в ошибку, которая проявляется не при обработке, а при сборке.\n\n## Третий шаг: подтверждение\n\nВ серию не переходят без образца, протокола измерений и нужных испытаний. Пропуск этого этапа возвращает сэкономленное время в виде возвратов и простоев.',
    E'Виготовляти деталь локально — це не лише рішення про механообробку: потрібно разом вибудувати ланцюг матеріалу, термообробки, метрології та сертифікації.\n\n## Перший крок: визначити потребу\n\nРахують річне споживання, критичність і строк постачання. Не кожна деталь підходить для локалізації: за малого обсягу й неповної документації вартість швидко зростає.\n\n## Другий крок: технічне досьє\n\nДопуски, матеріал і обробка поверхні мають бути явними. Неповне креслення перетворюється на помилку, яка виявляється не під час обробки, а під час складання.\n\n## Третій крок: підтвердження\n\nДо серії не переходять без зразка, протоколу вимірювань і потрібних випробувань. Пропуск цього етапу повертає зекономлений час у вигляді повернень і простоїв.'
  ),
  (
    'tedarik-zinciri-ve-teslim', 'tedarik', '/images/truck-m939.jpg', 16, false, 4, 'lojistik, teslim, stok',
    'Kritik parçada teslim süresi nasıl kısalır?',
    'Réduire le délai de livraison d’une pièce critique',
    'Cutting lead time on a critical part',
    'كيف تُقصَّر مدة التسليم للقطعة الحرجة؟',
    'Как сократить срок поставки критичной детали',
    'Як скоротити строк постачання критичної деталі',
    'Teslim süresi yalnızca stokla kısalır. Doğru emniyet stoğu, ölçülebilir tedarikçi ve erken uyarı ile süreç nasıl kurulur?',
    'Le délai ne se réduit pas avec le seul stock. Bon stock de sécurité, fournisseurs mesurés et alerte précoce : comment organiser le flux.',
    'Lead time does not shrink through stock alone. The right safety stock, measured suppliers and early warning: how to organise the flow.',
    'لا تُقصَّر مدة التسليم بالمخزون وحده. المخزون الاحتياطي الصحيح والموردون المُقاسون والإنذار المبكر: كيف يُنظَّم التدفق.',
    'Срок поставки сокращается не только складом. Правильный страховой запас, измеряемые поставщики и раннее предупреждение: как выстроить поток.',
    'Строк постачання скорочується не лише складом. Правильний страховий запас, вимірювані постачальники й раннє попередження: як вибудувати потік.',
    E'Bir parçanın teslim süresi üç ayrı süreden oluşur: tedarikçide üretim, nakliye ve gümrük. Yalnızca birini kısaltmak, toplam süreyi beklendiği kadar düşürmez.\n\n## Ölçmeden iyileştirme olmaz\n\nHer kritik referans için son on iki aydaki gerçek teslim sürelerini kaydedin. Ortalama değil, en kötü durum planlanır: ortalama süre üzerine kurulan stok, yılın iki ayında tükenir.\n\n## Emniyet stoğu bir maliyet değil, sigortadır\n\nTüketim hızı ve tedarik süresi değişkenliğine göre hesaplanır. Aşırı stok sermayeyi bağlar; eksik stok üretimi durdurur. Doğru seviye, iki riskin toplam maliyetini en aza indiren seviyedir.\n\n## Erken uyarı\n\nStok seviyesi sipariş noktasına yaklaştığında haber veren basit bir eşik, çoğu acil talebi ortadan kaldırır.',
    E'Le délai d’une pièce se compose de trois durées : fabrication chez le fournisseur, transport et douane. En raccourcir une seule ne réduit pas le total autant qu’espéré.\n\n## Pas d’amélioration sans mesure\n\nEnregistrez les délais réels des douze derniers mois pour chaque référence critique. On planifie le pire cas, pas la moyenne : un stock bâti sur la moyenne tombe en rupture deux mois par an.\n\n## Le stock de sécurité est une assurance, pas un coût\n\nIl se calcule selon la vitesse de consommation et la variabilité du délai. Trop de stock immobilise du capital, trop peu arrête la production. Le bon niveau minimise la somme des deux risques.\n\n## Alerte précoce\n\nUn simple seuil qui prévient quand le stock approche du point de commande supprime la plupart des demandes urgentes.',
    E'The lead time of a part is made of three durations: manufacturing at the supplier, transport and customs. Shortening only one does not cut the total as much as expected.\n\n## No improvement without measurement\n\nRecord actual lead times over the last twelve months for each critical reference. Plan the worst case, not the average: stock built on the average runs out two months a year.\n\n## Safety stock is insurance, not cost\n\nIt is calculated from consumption speed and lead-time variability. Too much stock ties up capital, too little stops production. The right level minimises the sum of both risks.\n\n## Early warning\n\nA simple threshold that warns when stock approaches the reorder point removes most urgent requests.',
    E'تتكوّن مدة تسليم القطعة من ثلاث مدد: التصنيع لدى المورد، والنقل، والتخليص الجمركي. تقصير واحدة فقط لا يقلل الإجمالي كما هو متوقع.\n\n## لا تحسين دون قياس\n\nسجّل مدد التسليم الفعلية خلال آخر اثني عشر شهرًا لكل مرجع حرج. يُخطَّط للأسوأ لا للمتوسط: مخزون مبني على المتوسط ينفد شهرين في السنة.\n\n## المخزون الاحتياطي تأمين لا كلفة\n\nيُحسب وفق سرعة الاستهلاك وتغيّر مدة التوريد. المخزون الزائد يجمّد رأس المال، والناقص يوقف الإنتاج. المستوى الصحيح يقلل مجموع الخطرين.\n\n## الإنذار المبكر\n\nحدّ بسيط ينبّه عند اقتراب المخزون من نقطة إعادة الطلب يزيل معظم الطلبات العاجلة.',
    E'Срок поставки детали складывается из трёх отрезков: изготовление у поставщика, перевозка и таможня. Сокращение только одного не уменьшает итог так, как ожидается.\n\n## Нет улучшения без измерения\n\nФиксируйте фактические сроки за последние двенадцать месяцев по каждому критичному обозначению. Планируют худший случай, а не средний: запас, построенный на среднем, кончается два месяца в году.\n\n## Страховой запас — это страховка, а не затраты\n\nЕго считают по скорости потребления и изменчивости срока. Избыток замораживает капитал, недостаток останавливает производство. Верный уровень минимизирует сумму обоих рисков.\n\n## Раннее предупреждение\n\nПростой порог, который предупреждает о подходе запаса к точке заказа, снимает большинство срочных заявок.',
    E'Строк постачання деталі складається з трьох відрізків: виготовлення у постачальника, перевезення й митниця. Скорочення лише одного не зменшує підсумок так, як очікується.\n\n## Немає покращення без вимірювання\n\nФіксуйте фактичні строки за останні дванадцять місяців за кожним критичним позначенням. Планують найгірший випадок, а не середній: запас, побудований на середньому, вичерпується два місяці на рік.\n\n## Страховий запас — це страховка, а не витрати\n\nЙого рахують за швидкістю споживання та мінливістю строку. Надлишок заморожує капітал, нестача зупиняє виробництво. Правильний рівень мінімізує суму обох ризиків.\n\n## Раннє попередження\n\nПростий поріг, який попереджає про наближення запасу до точки замовлення, знімає більшість термінових заявок.'
  )
) AS v(slug, category_slug, cover_url, days_ago, featured, reading_minutes, tags,
  title_tr, title_fr, title_en, title_ar, title_ru, title_uk,
  excerpt_tr, excerpt_fr, excerpt_en, excerpt_ar, excerpt_ru, excerpt_uk,
  body_tr, body_fr, body_en, body_ar, body_ru, body_uk)
WHERE NOT EXISTS (SELECT 1 FROM blog_posts);
