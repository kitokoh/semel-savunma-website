/**
 * Équilibrage du blog : trois articles pour la production, trois pour
 * l'approvisionnement, chacun dans les six langues.
 *
 *   production (rubrique « uretim »)
 *     1. `tersine-muhendislik-ne-zaman-gerekli` — quand une pièce doit être
 *        reproduite à partir de l'existant, et ce qu'il faut réunir avant.
 *     2. `prototipten-seriya-uretime`             — passer d'une pièce validée
 *        à une série, sans perdre la qualité du premier exemplaire.
 *   approvisionnement (rubrique « tedarik »)
 *     3. `kritik-parca-stogu-nasil-kurulur`       — décider ce qui mérite un
 *        stock de sécurité, et sur quelle base.
 *
 * Règle de rédaction : aucun chiffre, aucun délai et aucune norme inventés.
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { blogCategories, blogPosts } from "../drizzle/schema";
import { eq } from "drizzle-orm";

type Lang = { title: string; excerpt: string; body: string };
type Article = {
  slug: string;
  category: string;
  cover: string;
  tags: string;
  readingMinutes: number;
} & Record<"tr" | "fr" | "en" | "ar" | "ru" | "uk", Lang>;

const ARTICLES: Article[] = [
  // ── Production 1 : reproduction d'une pièce ───────────────────────────────
  {
    slug: "tersine-muhendislik-ne-zaman-gerekli",
    category: "uretim",
    cover: "/images/cnc-lathe.jpg",
    tags: "üretim, tersine mühendislik, teknik resim",
    readingMinutes: 5,
    tr: {
      title: "Bir parçayı yeniden üretmek: ne zaman gerekir, neyle başlar",
      excerpt:
        "Orijinal üretici bulunamadığında parça yeniden üretilir. Bu iş, çizimle değil, ölçülebilir bir tanımla başlar; eksik tanımla yapılan üretim ilk denemede tutmaz.",
      body: `Bir parçanın yeniden üretilmesi, tedarik zincirinin olağan bir adımıdır: üretici üretimi durdurmuş, parça tedarik edilemiyor ya da tedarik süresi kabul edilemeyecek kadar uzun olabilir. Bu durumda doğru başlangıç, parçayı değil **tanımı** yeniden kurmaktır.

## Ne zaman yeniden üretim gerekir

- Orijinal üretici parçayı artık üretmiyor.
- Parça piyasada bulunmuyor veya tedarik süresi kullanım ihtiyacını karşılamıyor.
- Parçanın kullanım ömrü, platformun ömründen kısa ve stok tükeniyor.
- Yurt dışı tedarik, ithalat şartları nedeniyle sürdürülebilir değil.

## Ne zaman gerekmez

Yeniden üretim, en kısa yol değildir; emek ve doğrulama ister. Aşağıdaki durumlarda önce başka yol aranır:

- Parça hâlâ üretiliyorsa veya yetkili satıcıda varsa.
- Onaylı bir muadil mevcutsa.
- Parçanın güvenlik işlevi, yeniden üretimi onaysız kılacak kadar kritikse.

## Üretimden önce toplanması gerekenler

1. **Fiziksel parça.** Tercihen kullanılmamış, deforme olmamış bir örnek. Aşınmış bir parça ölçü kaynağı olarak yanıltıcıdır.
2. **Ölçüm.** Kritik özelliklerin ölçülmesi: ölçüler, toleranslar, diş ve bağlantı bilgileri.
3. **Malzeme.** Malzemenin ne olduğu; bilinmiyorsa analizle belirlenmesi. Malzeme varsayımı, en sık tekrarlanan hatadır.
4. **Yüzey ve ısıl işlem.** Kaplama, sertleştirme, yüzey pürüzlülüğü.
5. **Kullanım bağlamı.** Parçanın hangi sistemde, hangi yükte ve hangi ortamda çalıştığı.
6. **Varsa belge.** Eski teknik resim, sipariş kaydı, fotoğraf.

## Tanım kurulmadan üretime geçilmez

Bu altı bilgi bir araya geldiğinde bir **teknik tanım** oluşur: ölçüler, toleranslar, malzeme, işlemler ve kabul kriterleri. Bu tanım, üretimin ve ölçümün ortak dilidir. Tanım yoksa, üretilen parça doğru olsa bile « doğru » olduğu kanıtlanamaz.

## İlk numune ve doğrulama

Yeniden üretimde ilk numune, üretimin ilk çıktısı değil, tanımın ilk sınavıdır. Numune ölçülür, tanımla karşılaştırılır ve sonuç yazılı olarak kaydedilir. Farklar varsa, tanım mı yoksa üretim mi düzeltilecek — bu karar yazılı olmalıdır.

> Yeniden üretim, bir parçayı kopyalamak değil, bir tanımı yeniden kurmaktır.`,
    },
    fr: {
      title: "Reproduire une pièce : quand c’est nécessaire, et par quoi ça commence",
      excerpt:
        "Quand le fabricant d’origine a disparu, la pièce est reproduite. Ce travail commence non par un plan, mais par une définition mesurable ; sans elle, la première tentative échoue.",
      body: `Reproduire une pièce est une étape ordinaire de la chaîne d’approvisionnement : le fabricant a arrêté la production, la pièce n’est plus disponible, ou le délai n’est pas acceptable. Dans ce cas, le bon point de départ n’est pas la pièce mais **la définition** à reconstruire.

## Quand la reproduction est nécessaire

- Le fabricant d’origine ne produit plus la pièce.
- La pièce est introuvable sur le marché, ou son délai ne couvre pas le besoin.
- La durée de vie de la pièce est plus courte que celle de la plateforme, et le stock s’épuise.
- L’approvisionnement à l’étranger n’est pas tenable pour des raisons d’importation.

## Quand elle ne l’est pas

La reproduction n’est pas le chemin le plus court : elle demande du travail et de la validation. Dans les cas suivants, on cherche d’abord une autre voie :

- La pièce est encore produite ou disponible chez un distributeur agréé.
- Un équivalent approuvé existe.
- La fonction de sécurité de la pièce est trop critique pour une reproduction non approuvée.

## Ce qu’il faut réunir avant de produire

1. **La pièce physique.** De préférence un exemplaire non usé et non déformé. Une pièce usée est une source de mesures trompeuse.
2. **Les mesures.** Relevé des caractéristiques critiques : dimensions, tolérances, filetages et raccordements.
3. **La matière.** Ce qu’est la matière ; si elle est inconnue, la déterminer par analyse. Une hypothèse de matière est l’erreur la plus répétée.
4. **Surface et traitement thermique.** Revêtement, trempe, rugosité.
5. **Le contexte d’emploi.** Dans quel système, sous quelle charge et dans quel environnement la pièce travaille.
6. **Les documents, s’il en existe.** Ancien plan technique, trace de commande, photo.

## On ne produit pas avant d’avoir la définition

Ces six éléments réunis forment une **définition technique** : dimensions, tolérances, matière, traitements et critères d’acceptation. Cette définition est le langage commun de la production et de la mesure. Sans elle, même une pièce correctement fabriquée ne peut pas être prouvée correcte.

## Le premier exemplaire et la validation

En reproduction, le premier exemplaire n’est pas la première sortie de production : c’est le premier examen de la définition. Il est mesuré, comparé à la définition, et le résultat est consigné par écrit. En cas d’écart, la décision — corriger la définition ou corriger la production — doit être écrite.

> Reproduire n’est pas copier une pièce, c’est reconstruire une définition.`,
    },
    en: {
      title: "Reproducing a part: when it is needed, and where it starts",
      excerpt:
        "When the original maker is gone, the part gets reproduced. That work starts not from a drawing but from a measurable definition; without it, the first attempt fails.",
      body: `Reproducing a part is an ordinary step in the supply chain: the maker stopped production, the part is no longer available, or the lead time is unacceptable. In that case the right starting point is not the part but **the definition** to be rebuilt.

## When reproduction is needed

- The original maker no longer produces the part.
- The part cannot be found on the market, or its lead time does not cover the need.
- The part's service life is shorter than the platform's, and stock is running out.
- Sourcing abroad is not sustainable for import reasons.

## When it is not

Reproduction is not the shortest route: it takes work and validation. In the following cases, another route is sought first:

- The part is still produced or available from an authorised distributor.
- An approved equivalent exists.
- The part's safety function is too critical for an unapproved reproduction.

## What to gather before producing

1. **The physical part.** Preferably an unworn, undeformed example. A worn part is a misleading source of measurements.
2. **The measurements.** The critical characteristics: dimensions, tolerances, threads and connections.
3. **The material.** What the material is; if unknown, determine it by analysis. A material assumption is the most repeated error.
4. **Surface and heat treatment.** Coating, hardening, roughness.
5. **The context of use.** In which system, under which load and in which environment the part works.
6. **The documents, if any exist.** Old technical drawing, order trace, photo.

## No production before the definition

Together those six elements form a **technical definition**: dimensions, tolerances, material, treatments and acceptance criteria. That definition is the common language of production and measurement. Without it, even a correctly made part cannot be proven correct.

## The first article and validation

In reproduction, the first article is not the first output of production: it is the first examination of the definition. It is measured, compared with the definition, and the result is recorded in writing. Where there is a gap, the decision — correct the definition or correct the production — must be written.

> Reproducing is not copying a part, it is rebuilding a definition.`,
    },
    ar: {
      title: "إعادة إنتاج قطعة: متى تلزم، وبماذا تبدأ",
      excerpt:
        "عندما يختفي المصنع الأصلي تُعاد القطعة إلى الإنتاج. وهذا العمل لا يبدأ برسم، بل بتعريف قابل للقياس؛ وبلا هذا التعريف تفشل المحاولة الأولى.",
      body: `إعادة إنتاج قطعة خطوة عادية في سلسلة التوريد: يتوقف المصنع، أو تصبح القطعة غير متوفرة، أو تكون مدة التوريد غير مقبولة. وفي هذه الحالة لا تكون نقطة البداية القطعةَ بل **التعريف** الذي يُعاد بناؤه.

## متى تلزم إعادة الإنتاج

- لم يعد المصنع الأصلي ينتج القطعة.
- لا تُوجد القطعة في السوق، أو أن مدة توريدها لا تغطي الحاجة.
- عمر القطعة أقصر من عمر المنصة، والمخزون ينفد.
- التوريد من الخارج غير مستدام لأسباب استيرادية.

## متى لا تلزم

إعادة الإنتاج ليست أقصر طريق؛ فهي تتطلب عملًا وتحققًا. وفي الحالات التالية يُبحث أولًا عن طريق آخر:

- القطعة لا تزال تُنتج أو متوفرة عند موزّع معتمد.
- توجد قطعة مكافئة معتمدة.
- وظيفة السلامة في القطعة حرجة بما يمنع إعادة إنتاج غير معتمدة.

## ما يجب جمعه قبل الإنتاج

1. **القطعة نفسها.** ويُفضَّل نسخة غير مستهلكة وغير مشوّهة. فالقطعة المستهلكة مصدر مضلّل للقياسات.
2. **القياسات.** الخصائص الحرجة: الأبعاد، والتفاوتات، واللولبة، والتوصيلات.
3. **المادة.** ما هي المادة؛ وإن كانت غير معروفة تُحدَّد بالتحليل. والافتراض في المادة هو الخطأ الأكثر تكرارًا.
4. **السطح والمعالجة الحرارية.** الطلاء، والتصليد، والخشونة.
5. **سياق الاستخدام.** في أي نظام، وتحت أي حمل، وفي أي بيئة تعمل القطعة.
6. **المستندات إن وُجدت.** رسم فني قديم، أو أثر طلب، أو صورة.

## لا إنتاج قبل التعريف

هذه العناصر الستة تشكّل معًا **تعريفًا فنيًا**: الأبعاد، والتفاوتات، والمادة، والمعالجات، ومعايير القبول. وهذا التعريف هو اللغة المشتركة بين الإنتاج والقياس. وبدونه، حتى القطعة المصنوعة بشكل صحيح لا يمكن إثبات صحتها.

## النموذج الأول والتحقق

في إعادة الإنتاج، النموذج الأول ليس أول مخرجات الإنتاج بل أول اختبار للتعريف. يُقاس ويُقارن بالتعريف ويُسجّل الناتج كتابةً. وعند وجود فرق، يجب كتابة القرار: هل يُصحَّح التعريف أم يُصحَّح الإنتاج؟

> إعادة الإنتاج ليست نسخ قطعة، بل إعادة بناء تعريف.`,
    },
    ru: {
      title: "Воспроизведение детали: когда оно нужно и с чего начинается",
      excerpt:
        "Когда изготовителя больше нет, деталь воспроизводят. Эта работа начинается не с чертежа, а с измеримого определения; без него первая попытка не удаётся.",
      body: `Воспроизведение детали — обычный этап цепочки поставок: изготовитель снял изделие с производства, детали нет в наличии или срок неприемлем. В этом случае правильная отправная точка — не деталь, а **определение**, которое предстоит восстановить.

## Когда воспроизведение необходимо

- Изготовитель больше не выпускает деталь.
- Деталь не найти на рынке, или срок не покрывает потребность.
- Срок службы детали меньше срока службы платформы, а запас заканчивается.
- Поставка из-за рубежа неустойчива по причинам импорта.

## Когда оно не нужно

Воспроизведение — не самый короткий путь: оно требует работы и подтверждения. В следующих случаях сначала ищут другой путь:

- Деталь ещё выпускается или есть у авторизованного дистрибьютора.
- Есть одобренный эквивалент.
- Функция безопасности детали слишком критична для неодобренного воспроизведения.

## Что собрать до производства

1. **Физическая деталь.** Желательно неизношенный, недеформированный экземпляр. Изношенная деталь — обманчивый источник размеров.
2. **Измерения.** Критические характеристики: размеры, допуски, резьбы и присоединения.
3. **Материал.** Что это за материал; если неизвестно — определить анализом. Предположение о материале — самая повторяемая ошибка.
4. **Поверхность и термическая обработка.** Покрытие, закалка, шероховатость.
5. **Контекст применения.** В какой системе, под какой нагрузкой и в какой среде работает деталь.
6. **Документы, если они есть.** Старый чертёж, след заказа, фото.

## Без определения не начинают производство

Вместе эти шесть элементов образуют **техническое определение**: размеры, допуски, материал, обработки и критерии приёмки. Это определение — общий язык производства и измерения. Без него даже правильно изготовленную деталь нельзя доказать правильной.

## Первый образец и подтверждение

При воспроизведении первый образец — не первый выход производства, а первая проверка определения. Его измеряют, сравнивают с определением, результат записывают письменно. При расхождении решение — исправлять определение или исправлять производство — должно быть записано.

> Воспроизвести — не значит скопировать деталь, а значит заново построить определение.`,
    },
    uk: {
      title: "Відтворення деталі: коли воно потрібне і з чого починається",
      excerpt:
        "Коли виробника більше немає, деталь відтворюють. Ця робота починається не з креслення, а з вимірюваного визначення; без нього перша спроба не вдається.",
      body: `Відтворення деталі — звичайний етап ланцюга постачання: виробник зняв виріб з виробництва, деталі немає в наявності або строк неприйнятний. У цьому разі правильна відправна точка — не деталь, а **визначення**, яке треба відбудувати.

## Коли відтворення потрібне

- Виробник більше не випускає деталь.
- Деталь не знайти на ринку, або строк не покриває потребу.
- Строк служби деталі менший за строк служби платформи, а запас вичерпується.
- Постачання з-за кордону нестійке з причин імпорту.

## Коли воно не потрібне

Відтворення — не найкоротший шлях: воно вимагає роботи й підтвердження. У таких випадках спершу шукають інший шлях:

- Деталь ще випускають або вона є в авторизованого дистриб'ютора.
- Є схвалений еквівалент.
- Функція безпеки деталі надто критична для несхваленого відтворення.

## Що зібрати до виробництва

1. **Фізична деталь.** Бажано незношений, недеформований екземпляр. Зношена деталь — оманливе джерело розмірів.
2. **Вимірювання.** Критичні характеристики: розміри, допуски, різьби та приєднання.
3. **Матеріал.** Що це за матеріал; якщо невідомо — визначити аналізом. Припущення про матеріал — найповторюваніша помилка.
4. **Поверхня й термічна обробка.** Покриття, гартування, шорсткість.
5. **Контекст застосування.** У якій системі, під яким навантаженням і в якому середовищі працює деталь.
6. **Документи, якщо вони є.** Старе креслення, слід замовлення, фото.

## Без визначення не починають виробництво

Разом ці шість елементів утворюють **технічне визначення**: розміри, допуски, матеріал, обробки й критерії приймання. Це визначення — спільна мова виробництва й вимірювання. Без нього навіть правильно виготовлену деталь не можна довести як правильну.

## Перший зразок і підтвердження

Під час відтворення перший зразок — не перший вихід виробництва, а перша перевірка визначення. Його вимірюють, порівнюють із визначенням, результат записують письмово. За розбіжності рішення — виправляти визначення чи виправляти виробництво — має бути записане.

> Відтворити — не означає скопіювати деталь, а означає заново побудувати визначення.`,
    },
  },
  // ── Production 2 : du prototype à la série ────────────────────────────────
  {
    slug: "prototipten-seriya-uretime",
    category: "uretim",
    cover: "/images/welding.jpg",
    tags: "üretim, prototip, seri üretim, süreç",
    readingMinutes: 5,
    tr: {
      title: "Prototipten seri üretime: ilk parçanın kalitesini korumak",
      excerpt:
        "Prototip iyi çıktığında iş bitmiş sanılır. Oysa seri üretimde kaliteyi belirleyen şey parça değil, süreçtir: ölçüm, tekrar ve kayıt.",
      body: `Bir parçanın ilk örneği başarıyla üretildiğinde, işin bittiği düşünülür. Gerçekte en zor kısım yeni başlar: aynı sonucu her seferinde tekrar edebilmek. Prototip bir parçayı, seri üretim bir **süreci** kanıtlar.

## İki farklı soru

Prototip aşamasında sorulan soru şudur: « bu parça yapılabiliyor mu? » Seri üretimde sorulan soru değişir: « aynı parça, her seferinde aynı şekilde yapılabiliyor mu? » Bu iki soru farklı cevaplar ister.

## Süreci görünür kılan üç şey

**1. İşlem sırası.** Hangi işlem, hangi sırada, hangi parametreyle. Sıra değişirse sonuç değişir. Yazılı bir işlem sırası, üretimin kişiye bağlı olmasını engeller.

**2. Ölçüm noktaları.** Hangi özellik, hangi aşamada ölçülür. Ölçüm yalnızca sonunda yapılırsa, hata fark edildiğinde parça çoğu zaman kurtarılamaz.

**3. Kayıt.** Hangi lotta hangi parametre kullanıldı. Kayıt, sonradan çıkan bir sorunun nedenini bulmanın tek yoludur.

## Prototipte gizli kalan riskler

- **Tek kişiye bağlı bilgi.** Prototipi yapan kişinin bilgisi yazılmadıysa, o kişi olmadan süreç durur.
- **Özel ayar.** Prototip için yapılan bir ayar, seri üretimde standart hale gelmezse sonuç değişir.
- **Ölçüm eksikliği.** Prototip « gözle » onaylanmışsa, seri üretimde karşılaştırma yapılamaz.
- **Tedarik farkı.** Prototipte kullanılan malzeme ile seri üretimdeki malzeme farklı olabilir; bu, en sık gözden kaçan değişikliktir.

## Geçiş için kontrol listesi

- Teknik tanım yazılı ve son revizyonda mı?
- İşlem sırası ve parametreler kayıtlı mı?
- Ölçüm noktaları ve kabul kriterleri belirli mi?
- Malzeme ve tedarikçi değişti mi; değiştiyse doğrulandı mı?
- İlk seri parçaları prototiple karşılaştırıldı mı?
- Karşılaştırma sonucu yazılı mı?

## İlk seride yapılan doğrulama

Seri üretimin ilk parçaları, prototipin kopyası değil, sürecin sınavıdır. Bu parçalar ölçülür, prototiple karşılaştırılır ve farklar yazılır. Fark yoksa süreç doğrulanmış olur; fark varsa hangi parametrenin değiştiği bulunur.

> Prototip bir parçayı kanıtlar; seri üretim bir süreci. İkisi aynı belgeyle kanıtlanmaz.`,
    },
    fr: {
      title: "Du prototype à la série : conserver la qualité du premier exemplaire",
      excerpt:
        "Quand le prototype réussit, on croit l’affaire terminée. Or en série, ce n’est pas la pièce qui fait la qualité, c’est le processus : mesure, répétition, enregistrement.",
      body: `Quand le premier exemplaire d’une pièce est réussi, on pense le travail fini. En réalité, le plus difficile commence : pouvoir répéter le même résultat à chaque fois. Le prototype prouve une pièce ; la série prouve un **processus**.

## Deux questions différentes

Au stade du prototype, la question est : « cette pièce peut-elle être fabriquée ? » En série, la question change : « la même pièce peut-elle être fabriquée de la même manière à chaque fois ? » Ces deux questions appellent des réponses différentes.

## Les trois choses qui rendent le processus visible

**1. La gamme opératoire.** Quelle opération, dans quel ordre, avec quels paramètres. Si l’ordre change, le résultat change. Une gamme écrite empêche que la production dépende d’une personne.

**2. Les points de mesure.** Quelle caractéristique est mesurée, à quel stade. Si la mesure n’a lieu qu’à la fin, la pièce n’est souvent plus rattrapable quand l’écart apparaît.

**3. L’enregistrement.** Quels paramètres ont été utilisés sur quel lot. L’enregistrement est le seul moyen de retrouver la cause d’un problème qui surgit plus tard.

## Les risques qui restent cachés dans le prototype

- **Un savoir détenu par une seule personne.** Si le savoir de celui qui a fait le prototype n’est pas écrit, le processus s’arrête sans lui.
- **Un réglage particulier.** Un réglage fait pour le prototype et non standardisé en série change le résultat.
- **L’absence de mesure.** Un prototype approuvé « à l’œil » ne permet aucune comparaison en série.
- **Un écart d’approvisionnement.** La matière du prototype et celle de la série peuvent différer : c’est le changement le plus souvent manqué.

## Liste à vérifier pour le passage

- La définition technique est-elle écrite et à sa dernière révision ?
- La gamme opératoire et les paramètres sont-ils enregistrés ?
- Les points de mesure et les critères d’acceptation sont-ils définis ?
- La matière ou le fournisseur ont-ils changé ; si oui, est-ce validé ?
- Les premières pièces de série ont-elles été comparées au prototype ?
- Le résultat de la comparaison est-il écrit ?

## La validation sur la première série

Les premières pièces de série ne sont pas la copie du prototype : elles sont l’examen du processus. Elles sont mesurées, comparées au prototype, et les écarts sont consignés. Sans écart, le processus est validé ; avec écart, on cherche quel paramètre a changé.

> Le prototype prouve une pièce ; la série prouve un processus. On ne les prouve pas avec le même document.`,
    },
    en: {
      title: "From prototype to series: keeping the first article’s quality",
      excerpt:
        "When the prototype succeeds, the job seems done. Yet in series it is not the part that makes quality, it is the process: measurement, repetition, recording.",
      body: `When a part's first article succeeds, the work seems finished. In reality the hardest part begins: being able to repeat the same result every time. A prototype proves a part; a series proves a **process**.

## Two different questions

At the prototype stage the question is: "can this part be made?" In series the question changes: "can the same part be made the same way every time?" Those two questions call for different answers.

## The three things that make the process visible

**1. The operation sequence.** Which operation, in which order, with which parameters. If the order changes, the result changes. A written sequence stops production from depending on one person.

**2. The measurement points.** Which characteristic is measured, at which stage. If measurement happens only at the end, the part is often beyond recovery when the gap appears.

**3. The record.** Which parameters were used on which lot. The record is the only way to find the cause of a problem that appears later.

## The risks that stay hidden in the prototype

- **Knowledge held by one person.** If the prototype maker's knowledge is not written, the process stops without them.
- **A particular setting.** A setting made for the prototype and not standardised in series changes the result.
- **Missing measurement.** A prototype approved "by eye" allows no comparison in series.
- **A sourcing gap.** The prototype's material and the series material may differ: it is the most often missed change.

## Checklist for the handover

- Is the technical definition written and at its latest revision?
- Are the operation sequence and parameters recorded?
- Are the measurement points and acceptance criteria defined?
- Have the material or the supplier changed; if so, is it validated?
- Were the first series parts compared with the prototype?
- Is the comparison result written?

## Validation on the first series

The first series parts are not the prototype's copy: they are the process's examination. They are measured, compared with the prototype, and the gaps are recorded. With no gap, the process is validated; with a gap, one finds which parameter changed.

> A prototype proves a part; a series proves a process. They are not proven by the same document.`,
    },
    ar: {
      title: "من النموذج الأولي إلى الإنتاج التسلسلي: الحفاظ على جودة أول قطعة",
      excerpt:
        "عندما ينجح النموذج الأولي يُظنّ العمل منتهيًا. لكن في الإنتاج التسلسلي ليست القطعة هي ما يصنع الجودة، بل العملية: القياس، والتكرار، والتسجيل.",
      body: `عندما تنجح أول قطعة يُظنّ العمل منتهيًا. وفي الحقيقة يبدأ الأصعب: القدرة على تكرار النتيجة نفسها في كل مرة. فالنموذج الأولي يُثبت قطعة، والإنتاج التسلسلي يُثبت **عملية**.

## سؤالان مختلفان

في مرحلة النموذج الأولي السؤال: «هل يمكن صنع هذه القطعة؟» وفي الإنتاج التسلسلي يتغير السؤال: «هل يمكن صنع القطعة نفسها بالطريقة نفسها في كل مرة؟» والسؤالان يطلبان جوابين مختلفين.

## ثلاثة أمور تجعل العملية مرئية

**1. تسلسل العمليات.** أي عملية، وبأي ترتيب، وبأي معايير. فإن تغيّر الترتيب تغيّرت النتيجة. والتسلسل المكتوب يمنع أن يعتمد الإنتاج على شخص واحد.

**2. نقاط القياس.** أي خاصية تُقاس، وفي أي مرحلة. وإذا كان القياس في النهاية فقط، فغالبًا لا يمكن إنقاذ القطعة عند ظهور الفرق.

**3. السجل.** أي معايير استُخدمت في أي دفعة. والسجل هو الطريق الوحيد لمعرفة سبب مشكلة تظهر لاحقًا.

## مخاطر تبقى مخفية في النموذج الأولي

- **معرفة بيد شخص واحد.** إذا لم تُكتب معرفة من صنع النموذج، توقفت العملية بغيابه.
- **ضبط خاص.** ضبط أُجري للنموذج ولم يصبح معياريًا في الإنتاج يغيّر النتيجة.
- **غياب القياس.** نموذج أُقرّ «بالنظر» لا يسمح بأي مقارنة في الإنتاج التسلسلي.
- **فرق في التوريد.** قد تختلف مادة النموذج عن مادة الإنتاج التسلسلي؛ وهو التغيير الأكثر إغفالًا.

## قائمة تحقق للانتقال

- هل التعريف الفني مكتوب وعلى آخر مراجعة؟
- هل تسلسل العمليات والمعايير مسجلة؟
- هل نقاط القياس ومعايير القبول محددة؟
- هل تغيّرت المادة أو المورّد؛ وإن تغيّرت فهل تم التحقق؟
- هل قُورنت أول قطع الإنتاج بالنموذج الأولي؟
- هل نتيجة المقارنة مكتوبة؟

## التحقق على أول دفعة

أول قطع الإنتاج التسلسلي ليست نسخة من النموذج، بل اختبار للعملية. تُقاس وتُقارن بالنموذج وتُكتب الفروق. وبلا فرق تكون العملية متحققًا منها؛ وبوجود فرق يُبحث عن المعيار الذي تغيّر.

> النموذج الأولي يُثبت قطعة؛ والإنتاج التسلسلي يُثبت عملية. ولا يُثبتان بالمستند نفسه.`,
    },
    ru: {
      title: "От опытного образца к серии: сохранить качество первого экземпляра",
      excerpt:
        "Когда опытный образец удался, кажется, что дело сделано. Но в серии качество делает не деталь, а процесс: измерение, повторяемость, запись.",
      body: `Когда первый экземпляр детали удался, работу считают законченной. На самом деле начинается самое трудное: уметь повторять тот же результат каждый раз. Опытный образец доказывает деталь; серия доказывает **процесс**.

## Два разных вопроса

На этапе опытного образца вопрос такой: «можно ли изготовить эту деталь?» В серии вопрос меняется: «можно ли изготовить ту же деталь так же каждый раз?» Эти вопросы требуют разных ответов.

## Три вещи, которые делают процесс видимым

**1. Последовательность операций.** Какая операция, в каком порядке, с какими параметрами. Если порядок меняется, меняется результат. Записанная последовательность не даёт производству зависеть от одного человека.

**2. Точки измерения.** Какая характеристика измеряется, на каком этапе. Если измеряют только в конце, деталь часто уже не спасти, когда расхождение проявилось.

**3. Запись.** Какие параметры применялись на какой партии. Запись — единственный способ найти причину проблемы, возникшей позже.

## Риски, скрытые в опытном образце

- **Знание у одного человека.** Если знание изготовителя образца не записано, процесс останавливается без него.
- **Особая настройка.** Настройка, сделанная для образца и не ставшая стандартом в серии, меняет результат.
- **Отсутствие измерений.** Образец, принятый «на глаз», не даёт сравнения в серии.
- **Разрыв в поставке.** Материал образца и материал серии могут отличаться: это чаще всего пропускаемое изменение.

## Контрольный список перехода

- Техническое определение записано и в последней редакции?
- Последовательность операций и параметры записаны?
- Точки измерения и критерии приёмки определены?
- Материал или поставщик изменились; если да, подтверждено ли это?
- Первые серийные детали сравнены с образцом?
- Результат сравнения записан?

## Подтверждение на первой серии

Первые серийные детали — не копия образца, а проверка процесса. Их измеряют, сравнивают с образцом, расхождения записывают. Без расхождений процесс подтверждён; при расхождении ищут, какой параметр изменился.

> Образец доказывает деталь; серия доказывает процесс. Их не доказывают одним документом.`,
    },
    uk: {
      title: "Від дослідного зразка до серії: зберегти якість першого екземпляра",
      excerpt:
        "Коли дослідний зразок вдався, здається, що справу завершено. Але в серії якість робить не деталь, а процес: вимірювання, повторюваність, запис.",
      body: `Коли перший екземпляр деталі вдався, роботу вважають завершеною. Насправді починається найважче: вміти повторювати той самий результат щоразу. Дослідний зразок доводить деталь; серія доводить **процес**.

## Два різні запитання

На етапі дослідного зразка запитання таке: «чи можна виготовити цю деталь?» У серії запитання змінюється: «чи можна виготовити ту саму деталь так само щоразу?» Ці запитання потребують різних відповідей.

## Три речі, що роблять процес видимим

**1. Послідовність операцій.** Яка операція, у якому порядку, з якими параметрами. Якщо порядок змінюється, змінюється результат. Записана послідовність не дає виробництву залежати від однієї людини.

**2. Точки вимірювання.** Яка характеристика вимірюється, на якому етапі. Якщо вимірюють лише в кінці, деталь часто вже не врятувати, коли розбіжність проявилася.

**3. Запис.** Які параметри застосовували на якій партії. Запис — єдиний спосіб знайти причину проблеми, що виникла пізніше.

## Ризики, приховані в дослідному зразку

- **Знання в однієї людини.** Якщо знання виробника зразка не записане, процес зупиняється без нього.
- **Особливе налаштування.** Налаштування, зроблене для зразка і не ставши стандартом у серії, змінює результат.
- **Відсутність вимірювань.** Зразок, прийнятий «на око», не дає порівняння в серії.
- **Розрив у постачанні.** Матеріал зразка й матеріал серії можуть відрізнятися: це найчастіше пропущена зміна.

## Контрольний список переходу

- Технічне визначення записане і в останній редакції?
- Послідовність операцій і параметри записані?
- Точки вимірювання й критерії приймання визначені?
- Матеріал або постачальник змінилися; якщо так, чи це підтверджено?
- Перші серійні деталі порівняно зі зразком?
- Результат порівняння записаний?

## Підтвердження на першій серії

Перші серійні деталі — не копія зразка, а перевірка процесу. Їх вимірюють, порівнюють зі зразком, розбіжності записують. Без розбіжностей процес підтверджено; за розбіжності шукають, який параметр змінився.

> Зразок доводить деталь; серія доводить процес. Їх не доводять одним документом.`,
    },
  },
  // ── Approvisionnement : stock de sécurité ─────────────────────────────────
  {
    slug: "kritik-parca-stogu-nasil-kurulur",
    category: "tedarik",
    cover: "/images/warehouse.jpg",
    tags: "stok, tedarik, güvenlik stoğu, kritik parça",
    readingMinutes: 5,
    tr: {
      title: "Kritik parça stoğu nasıl kurulur: sayıdan önce soru",
      excerpt:
        "Güvenlik stoğu, « biraz fazla bulunduralım » demek değildir. Hangi parçanın stok hak ettiğine ve miktarın hangi verilere dayandığına bakıyoruz.",
      body: `Stok, en çok tartışılan ve en az ölçülen tedarik kararlarından biridir. Bir yanda « parça yoksa dururuz » kaygısı, diğer yanda bağlanan sermaye ve eskime riski vardır. Bu iki kaygı arasındaki denge, tahminle değil, üç soruyla kurulur.

## Soru 1: Bu parça kritik mi

Bir parçanın kritikliği, fiyatına değil, **yokluğunda ne olduğuna** bağlıdır. Üç ölçüt kullanın:

- **Duruş etkisi.** Parça yoksa araç veya hat duruyor mu? Ne kadar süre dayanılabilir?
- **Tedarik süresi.** Parça ne kadar sürede temin edilebiliyor?
- **İkame imkânı.** Başka bir tedarikçi, başka bir parça veya geçici bir çözüm var mı?

Bu üç ölçütün hepsi yüksekse, parça kritiktir. Yalnızca fiyatı yüksekse, pahalı ama kritik olmayabilir.

## Soru 2: Miktar neye dayanır

Güvenlik stoğu miktarı, tahminle değil, üç veriyle kurulur:

**1. Tüketim.** Parçanın gerçek kullanım hızı. Kayıt yoksa, geçmiş siparişlerden çıkarılır; tahmin yerine geçmiş kullanılır.

**2. Tedarik süresi.** Sipariş verildiği andan parçanın kullanılabilir hâle geldiği ana kadar geçen süre. Bu süre sabit değildir; ortalama ve dalgalanma birlikte bakılır.

**3. Değişkenlik.** Tüketimin ve tedarik süresinin ne kadar dalgalandığı. Dalgalanma büyükse, aynı ortalama daha büyük bir güvenlik stoğu ister.

## Soru 3: Stok kimin taşıyacağı

Stok kararı yalnızca « ne kadar » değildir; « kim taşıyacak » da sorulur:

- **Sizde stok.** En hızlı erişim, en yüksek bağlanan sermaye.
- **Tedarikçide stok.** Daha az sermaye, tedarikçiye bağımlılık ve taahhüt ihtiyacı.
- **Konsinye veya çerçeve anlaşma.** Belirli bir seviyede stok bulundurma taahhüdü; kullanıldıkça ödeme.

Her model, farklı bir risk dağıtır. Doğru model, parçanın kritikliğine ve tedarikçinin güvenilirliğine göre seçilir.

## Kayıt tutmadan stok yönetilmez

Stok kararı, kayıtla yaşar. En az tutulması gerekenler:

- Parça giriş ve çıkış tarihleri.
- Sipariş tarihi, tedarik süresi ve teslim tarihi.
- Stok seviyesi ve yeniden sipariş noktası.
- Kullanılmama süresi (eskime göstergesi).

Bu kayıtlar olmadan kurulan stok, ya fazla ya eksik olur; ikisi de maliyetlidir.

## Sık yapılan hatalar

- **Her parçaya stok.** Sermaye dağılır, kritik parça için yeterli stok kalmaz.
- **Tedarik süresini tek bir tekliften almak.** Tek bir siparişin süresi ortalama değildir.
- **Eskimeyi hesaba katmamak.** Uzun süre kullanılmayan parçalar, stokta dururken değer kaybeder.
- **Yeniden sipariş noktasını güncellememek.** Tüketim değişir; sabit kalan bir eşik bir süre sonra yanlış olur.

> İyi stok, çok stok değildir; doğru parça için doğru miktardır.`,
    },
    fr: {
      title: "Constituer un stock de pièces critiques : la question avant le chiffre",
      excerpt:
        "Un stock de sécurité n’est pas « on en garde un peu plus ». Nous regardons quelle pièce mérite un stock, et sur quelles données repose la quantité.",
      body: `Le stock est l’une des décisions d’approvisionnement les plus discutées et les moins mesurées. D’un côté la crainte du « sans pièce, on s’arrête », de l’autre le capital immobilisé et le risque d’obsolescence. L’équilibre entre les deux ne se construit pas à l’estimation, mais avec trois questions.

## Question 1 : cette pièce est-elle critique

La criticité d’une pièce ne tient pas à son prix, mais à **ce qui se passe quand elle manque**. Trois critères :

- **Effet d’arrêt.** Sans la pièce, le véhicule ou la ligne s’arrête-t-il ? Combien de temps peut-on tenir ?
- **Délai d’approvisionnement.** En combien de temps la pièce peut-elle être obtenue ?
- **Possibilité de substitution.** Existe-t-il un autre fournisseur, une autre pièce ou une solution provisoire ?

Si les trois critères sont élevés, la pièce est critique. Si seul le prix est élevé, elle est chère mais peut-être pas critique.

## Question 2 : sur quoi repose la quantité

La quantité d’un stock de sécurité ne se construit pas à l’estimation, mais avec trois données :

**1. La consommation.** Le rythme réel d’utilisation. Sans enregistrement, il se déduit des commandes passées : on remplace l’estimation par l’historique.

**2. Le délai d’approvisionnement.** Le temps entre la commande et le moment où la pièce est utilisable. Ce délai n’est pas fixe : on regarde la moyenne et la variation ensemble.

**3. La variabilité.** Combien la consommation et le délai fluctuent. Si la fluctuation est forte, la même moyenne demande un stock de sécurité plus élevé.

## Question 3 : qui portera le stock

La décision de stock n’est pas seulement « combien », c’est aussi « qui porte » :

- **Stock chez vous.** L’accès le plus rapide, le capital immobilisé le plus élevé.
- **Stock chez le fournisseur.** Moins de capital, dépendance au fournisseur et besoin d’engagement.
- **Consignation ou accord-cadre.** Un engagement de détenir un niveau donné ; le paiement à l’utilisation.

Chaque modèle répartit le risque différemment. Le bon modèle se choisit selon la criticité de la pièce et la fiabilité du fournisseur.

## Sans enregistrement, pas de gestion du stock

La décision de stock ne vit que par l’enregistrement. Le minimum à tenir :

- Dates d’entrée et de sortie des pièces.
- Date de commande, délai d’approvisionnement et date de livraison.
- Niveau de stock et point de recomplètement.
- Durée sans utilisation (indicateur d’obsolescence).

Sans ces enregistrements, le stock constitué est soit trop grand, soit trop petit ; les deux coûtent.

## Les erreurs fréquentes

- **Du stock pour chaque pièce.** Le capital se disperse, et il n’en reste pas assez pour la pièce critique.
- **Prendre le délai d’une seule offre.** Le délai d’une commande particulière n’est pas une moyenne.
- **Ignorer l’obsolescence.** Les pièces longtemps inutilisées perdent de la valeur même en stock.
- **Ne pas mettre à jour le point de recomplètement.** La consommation change ; un seuil fixe devient faux au bout d’un temps.

> Un bon stock n’est pas un gros stock : c’est la bonne quantité pour la bonne pièce.`,
    },
    en: {
      title: "Building a critical parts stock: the question before the number",
      excerpt:
        "A safety stock is not “keep a bit more”. We look at which part deserves stock, and which data the quantity rests on.",
      body: `Stock is one of the most argued and least measured sourcing decisions. On one side the fear of “no part, we stop”, on the other tied-up capital and obsolescence risk. The balance between the two is not built on estimation but on three questions.

## Question 1: is this part critical

A part's criticality does not rest on its price but on **what happens when it is missing**. Three criteria:

- **Stoppage effect.** Without the part, does the vehicle or line stop? How long can you hold out?
- **Lead time.** How long does it take to obtain the part?
- **Substitution.** Is there another supplier, another part or a temporary solution?

If all three criteria are high, the part is critical. If only the price is high, it is expensive but perhaps not critical.

## Question 2: what the quantity rests on

A safety stock quantity is not built on estimation but on three data:

**1. Consumption.** The part's real rate of use. Without records, it is derived from past orders: history replaces estimation.

**2. Lead time.** The time between placing the order and the part being usable. That time is not fixed: the average and the variation are looked at together.

**3. Variability.** How much consumption and lead time fluctuate. If fluctuation is high, the same average calls for a larger safety stock.

## Question 3: who will carry the stock

The stock decision is not only "how much", it is also "who carries":

- **Stock at your site.** The fastest access, the highest tied-up capital.
- **Stock at the supplier.** Less capital, dependency on the supplier and a need for commitment.
- **Consignment or framework agreement.** A commitment to hold a given level; payment on use.

Each model spreads the risk differently. The right model is chosen by the part's criticality and the supplier's reliability.

## No stock management without records

The stock decision only lives through records. The minimum to keep:

- Part receipt and issue dates.
- Order date, lead time and delivery date.
- Stock level and reorder point.
- Time without use (obsolescence indicator).

Without those records, the stock built is either too large or too small; both cost money.

## The frequent mistakes

- **Stock for every part.** Capital disperses, and not enough is left for the critical part.
- **Taking the lead time from a single quotation.** One particular order's lead time is not an average.
- **Ignoring obsolescence.** Parts long unused lose value while sitting in stock.
- **Never updating the reorder point.** Consumption changes; a fixed threshold becomes wrong after a while.

> A good stock is not a big stock: it is the right quantity for the right part.`,
    },
    ar: {
      title: "بناء مخزون القطع الحرجة: السؤال قبل الرقم",
      excerpt:
        "مخزون الأمان ليس «نحتفظ بقليل إضافي». ننظر في أي قطعة تستحق مخزونًا، وعلى أي بيانات تقوم الكمية.",
      body: `المخزون من أكثر قرارات التوريد جدلًا وأقلها قياسًا. في جهة القلق من «لا قطعة، إذن نتوقف»، وفي الأخرى رأس المال المجمّد وخطر التقادم. والتوازن بينهما لا يُبنى بالتقدير بل بثلاثة أسئلة.

## السؤال 1: هل هذه القطعة حرجة

حساسية القطعة لا تعتمد على ثمنها بل على **ما يحدث عند غيابها**. ثلاثة معايير:

- **أثر التوقف.** بلا القطعة، هل تتوقف المركبة أو الخط؟ وكم يمكن الصبر؟
- **مدة التوريد.** في كم من الوقت يمكن الحصول على القطعة؟
- **إمكانية البدل.** هل يوجد مورّد آخر، أو قطعة أخرى، أو حل مؤقت؟

وإذا كانت المعايير الثلاثة عالية فالقطعة حرجة. وإذا كان الثمن وحده عاليًا فهي غالية وربما غير حرجة.

## السؤال 2: على أي شيء تقوم الكمية

كمية مخزون الأمان لا تُبنى على التقدير بل على ثلاث بيانات:

**1. الاستهلاك.** معدل الاستخدام الفعلي. وبلا سجلات يُستخرج من الطلبات السابقة: يُستبدل التقدير بالسجل.

**2. مدة التوريد.** الوقت بين تقديم الطلب ووصول القطعة إلى حالة قابلة للاستخدام. وهذه المدة ليست ثابتة؛ يُنظر إلى المتوسط والتغيّر معًا.

**3. التغيّر.** مقدار تذبذب الاستهلاك ومدة التوريد. وإذا كان التذبذب كبيرًا، فالمتوسط نفسه يطلب مخزون أمان أكبر.

## السؤال 3: من يحمل المخزون

قرار المخزون ليس «كم» فقط، بل «من يحمل» أيضًا:

- **مخزون عندكم.** أسرع وصول وأعلى رأس مال مجمّد.
- **مخزون عند المورّد.** رأس مال أقل، واعتماد على المورّد، وحاجة إلى التزام.
- **الأمانة أو الاتفاق الإطاري.** التزام بالاحتفاظ بمستوى معين، والدفع عند الاستخدام.

وكل نموذج يوزّع الخطر بشكل مختلف. ويُختار النموذج الصحيح بحسب حساسية القطعة وموثوقية المورّد.

## لا إدارة مخزون بلا سجلات

قرار المخزون لا يعيش إلا بالسجل. وأقل ما يجب حفظه:

- تواريخ إدخال القطع وإخراجها.
- تاريخ الطلب، ومدة التوريد، وتاريخ التسليم.
- مستوى المخزون ونقطة إعادة الطلب.
- مدة عدم الاستخدام (مؤشر التقادم).

وبلا هذه السجلات، يكون المخزون إما كبيرًا أو صغيرًا؛ وكلاهما مكلف.

## الأخطاء الشائعة

- **مخزون لكل قطعة.** يتشتت رأس المال، ولا يبقى ما يكفي للقطعة الحرجة.
- **أخذ مدة التوريد من عرض واحد.** مدة طلب واحد ليست متوسطًا.
- **إغفال التقادم.** القطع غير المستخدمة طويلًا تفقد قيمتها وهي في المخزن.
- **عدم تحديث نقطة إعادة الطلب.** الاستهلاك يتغيّر، والحد الثابت يصبح خاطئًا بعد حين.

> المخزون الجيد ليس مخزونًا كبيرًا، بل الكمية الصحيحة للقطعة الصحيحة.`,
    },
    ru: {
      title: "Формирование запаса критических деталей: вопрос раньше числа",
      excerpt:
        "Страховой запас — это не «подержим немного больше». Разбираем, какая деталь заслуживает запаса и на каких данных держится количество.",
      body: `Запас — одно из самых обсуждаемых и самых малоизмеряемых решений в поставках. С одной стороны страх «нет детали — стоим», с другой — связанный капитал и риск устаревания. Равновесие между ними строится не на прикидке, а на трёх вопросах.

## Вопрос 1: критична ли деталь

Критичность детали определяется не ценой, а **тем, что происходит при её отсутствии**. Три критерия:

- **Эффект простоя.** Без детали машина или линия встаёт? Сколько можно продержаться?
- **Срок поставки.** За какое время деталь можно получить?
- **Возможность замены.** Есть ли другой поставщик, другая деталь или временное решение?

Если все три критерия высоки, деталь критична. Если высоки только цена — она дорогая, но, возможно, не критичная.

## Вопрос 2: на чём держится количество

Количество страхового запаса строится не на прикидке, а на трёх данных:

**1. Потребление.** Реальная скорость использования. Без записей её выводят из прошлых заказов: история заменяет прикидку.

**2. Срок поставки.** Время от размещения заказа до момента, когда деталь пригодна к использованию. Срок не постоянен: смотрят среднее и разброс вместе.

**3. Изменчивость.** Насколько колеблются потребление и срок поставки. При большом разбросе то же среднее требует большего страхового запаса.

## Вопрос 3: кто держит запас

Решение о запасе — не только «сколько», но и «кто держит»:

- **Запас у вас.** Самый быстрый доступ, самый большой связанный капитал.
- **Запас у поставщика.** Меньше капитала, зависимость от поставщика и потребность в обязательстве.
- **Консигнация или рамочное соглашение.** Обязательство держать заданный уровень; оплата по использованию.

Каждая модель распределяет риск по-своему. Правильная модель выбирается по критичности детали и надёжности поставщика.

## Без записей запаса не управляют

Решение о запасе живёт записями. Минимум, который надо вести:

- Даты прихода и расхода деталей.
- Дата заказа, срок поставки и дата доставки.
- Уровень запаса и точка повторного заказа.
- Время без использования (показатель устаревания).

Без этих записей созданный запас оказывается либо слишком большим, либо слишком малым; и то и другое дорого.

## Частые ошибки

- **Запас на каждую деталь.** Капитал распыляется, и на критическую деталь не хватает.
- **Брать срок из одного предложения.** Срок конкретного заказа — не среднее.
- **Не учитывать устаревание.** Долго неиспользуемые детали теряют стоимость, даже лёжа на складе.
- **Не обновлять точку повторного заказа.** Потребление меняется; фиксированный порог со временем становится неверным.

> Хороший запас — не большой запас, а правильное количество для правильной детали.`,
    },
    uk: {
      title: "Формування запасу критичних деталей: запитання раніше за число",
      excerpt:
        "Страховий запас — це не «потримаємо трохи більше». Розбираємо, яка деталь заслуговує на запас і на яких даних тримається кількість.",
      body: `Запас — одне з найбільш обговорюваних і найменш вимірюваних рішень у постачанні. З одного боку страх «немає деталі — стоїмо», з іншого — зв'язаний капітал і ризик старіння. Рівновага між ними будується не на прикидці, а на трьох запитаннях.

## Запитання 1: чи критична деталь

Критичність деталі визначає не ціна, а **те, що відбувається за її відсутності**. Три критерії:

- **Ефект простою.** Без деталі машина чи лінія стає? Скільки можна протриматися?
- **Строк постачання.** За який час деталь можна отримати?
- **Можливість заміни.** Є інший постачальник, інша деталь або тимчасове рішення?

Якщо всі три критерії високі, деталь критична. Якщо висока лише ціна — вона дорога, але, можливо, не критична.

## Запитання 2: на чому тримається кількість

Кількість страхового запасу будується не на прикидці, а на трьох даних:

**1. Споживання.** Реальна швидкість використання. Без записів її виводять із минулих замовлень: історія замінює прикидку.

**2. Строк постачання.** Час від розміщення замовлення до моменту, коли деталь придатна до використання. Строк не сталий: дивляться середнє й розкид разом.

**3. Мінливість.** Наскільки коливаються споживання й строк постачання. За великого розкиду те саме середнє вимагає більшого страхового запасу.

## Запитання 3: хто тримає запас

Рішення про запас — не лише «скільки», а й «хто тримає»:

- **Запас у вас.** Найшвидший доступ, найбільший зв'язаний капітал.
- **Запас у постачальника.** Менше капіталу, залежність від постачальника й потреба в зобов'язанні.
- **Консигнація або рамкова угода.** Зобов'язання тримати заданий рівень; оплата за використання.

Кожна модель розподіляє ризик по-своєму. Правильну модель обирають за критичністю деталі та надійністю постачальника.

## Без записів запасом не керують

Рішення про запас живе записами. Мінімум, який треба вести:

- Дати надходження й видачі деталей.
- Дата замовлення, строк постачання й дата доставки.
- Рівень запасу й точка повторного замовлення.
- Час без використання (показник старіння).

Без цих записів створений запас виявляється або завеликим, або замалим; і те й те дорого.

## Часті помилки

- **Запас на кожну деталь.** Капітал розпорошується, і на критичну деталь не вистачає.
- **Брати строк з однієї пропозиції.** Строк конкретного замовлення — не середнє.
- **Не враховувати старіння.** Довго невикористовувані деталі втрачають вартість, навіть лежачи на складі.
- **Не оновлювати точку повторного замовлення.** Споживання змінюється; фіксований поріг з часом стає хибним.

> Добрий запас — не великий запас, а правильна кількість для правильної деталі.`,
    },
  },
];

async function main() {
  const cats = await db.select({ id: blogCategories.id, slug: blogCategories.slug }).from(blogCategories);
  const bySlug = new Map(cats.map((c) => [c.slug, c.id]));

  let inserted = 0;
  for (const a of ARTICLES) {
    const categoryId = bySlug.get(a.category);
    if (!categoryId) {
      console.error("Rubrique introuvable :", a.category);
      process.exit(1);
    }
    const existing = await db.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, a.slug)).limit(1);
    if (existing.length) {
      console.log("déjà présent :", a.slug);
      continue;
    }
    await db.insert(blogPosts).values({
      slug: a.slug,
      categoryId,
      coverUrl: a.cover,
      authorName: "Semel Savunma",
      status: "published",
      publishedAt: new Date(),
      featured: false,
      readingMinutes: a.readingMinutes,
      tags: a.tags,
      titleTr: a.tr.title,
      titleFr: a.fr.title,
      titleEn: a.en.title,
      titleAr: a.ar.title,
      titleRu: a.ru.title,
      titleUk: a.uk.title,
      excerptTr: a.tr.excerpt,
      excerptFr: a.fr.excerpt,
      excerptEn: a.en.excerpt,
      excerptAr: a.ar.excerpt,
      excerptRu: a.ru.excerpt,
      excerptUk: a.uk.excerpt,
      bodyTr: a.tr.body,
      bodyFr: a.fr.body,
      bodyEn: a.en.body,
      bodyAr: a.ar.body,
      bodyRu: a.ru.body,
      bodyUk: a.uk.body,
      seoTitleTr: a.tr.title,
      seoTitleFr: a.fr.title,
      seoTitleEn: a.en.title,
      seoTitleAr: a.ar.title,
      seoTitleRu: a.ru.title,
      seoTitleUk: a.uk.title,
      seoDescTr: a.tr.excerpt,
      seoDescFr: a.fr.excerpt,
      seoDescEn: a.en.excerpt,
      seoDescAr: a.ar.excerpt,
      seoDescRu: a.ru.excerpt,
      seoDescUk: a.uk.excerpt,
    });
    inserted++;
    console.log("publié :", a.slug, "→", a.category);
  }
  console.log(inserted, "article(s) ajouté(s)");
  process.exit(0);
}

main().catch((e) => {
  console.error("Échec :", e instanceof Error ? e.message : e);
  process.exit(1);
});
