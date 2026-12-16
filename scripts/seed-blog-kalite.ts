/**
 * Série « Qualité et traçabilité » — trois articles, chacun dans les six langues.
 *
 *   1. `olcu-raporu-nasil-okunur`        — lire un rapport de mesure et ce qui
 *      le rend vérifiable (instruments, incertitude, conditions).
 *   2. `malzeme-sertifikasi-ve-izlenebilirlik` — certificat matière et suivi
 *      de lot : ce que le document prouve, et ce qu'il ne prouve pas.
 *   3. `tedarik-zincirinde-izlenebilirlik` — la traçabilité côté donneur
 *      d'ordre : quelles informations conserver, et combien de temps.
 *
 * Règle de rédaction : aucune norme, aucun chiffre et aucun délai inventé.
 * Les normes sont citées par leur nom d'usage uniquement, et le texte renvoie
 * toujours à la spécification du client pour les valeurs.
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
  // ── 1. Rapport de mesure ──────────────────────────────────────────────────
  {
    slug: "olcu-raporu-nasil-okunur",
    category: "kalite",
    cover: "/images/metrology.jpg",
    tags: "ölçüm, kalite, tolerans, kalibrasyon",
    readingMinutes: 6,
    tr: {
      title: "Ölçü raporu nasıl okunur: sayının arkasındaki üç bilgi",
      excerpt:
        "Bir ölçü raporu, üzerinde yazan sayıdan ibaret değildir. Sayının hangi cihazla, hangi belirsizlikle ve hangi koşulda alındığı yazmıyorsa, rapor kanıt değil göstergedir.",
      body: `Bir parçanın ölçüldüğünü gösteren bir sayfa, tek başına kalite kanıtı değildir. Raporu okumayı bilmek, teslim aldığınız parçanın gerçekten istenen sınırlar içinde olduğunu doğrulamanın yoludur.

## Raporu okumaya nereden başlanır

Sıralama önemlidir. Önce **hangi özelliklerin** ölçüldüğüne bakın: çizimdeki hangi ölçüler raporda var, hangileri yok. Bir rapor, ölçülmeyen bir özellik hakkında hiçbir şey söylemez. Ardından **her ölçü için nominal değer, alt ve üst sınır** yazılı mı diye bakın. Sınırlar yazılı değilse, uygun/uygun değil kararı verilemez.

## Üç bilgi: cihaz, kalibrasyon, belirsizlik

**1. Cihaz.** Ölçümün hangi cihazla yapıldığı yazılmalı. Kumpas, mikrometre, koordinat ölçüm cihazı ve pürüzlülük ölçer aynı özelliği aynı güvenle ölçmez. Ölçülen toleransın büyüklüğü, uygun cihazı belirler.

**2. Kalibrasyon.** Cihazın kalibrasyon durumu ve geçerlilik tarihi rapora bağlanmalıdır. Kalibrasyonu geçmiş bir cihazla alınan ölçü, kayıt olarak durur ama kanıt olarak zayıftır.

**3. Belirsizlik.** Ölçüm belirsizliği, sayının ne kadar kesin olduğunu söyler. Bu bilgi yoksa, bir ölçü sınıra çok yakınsa sonuç tartışmalı kalır: parça sınırın içinde mi, yoksa ölçüm hatası mı sınırı geçiyor? Belirsizliği bilmeden bu soru cevaplanamaz.

## Koşullar ve tekrar sayısı

Ölçüm koşulları da raporun parçasıdır. Sıcaklık, özellikle metal parçalarda ölçüyü etkiler; referans sıcaklığın ne olduğu ve ölçümün hangi sıcaklıkta yapıldığı yazılmalıdır. Tekrar sayısı ise ölçümün tek bir andan mı, yoksa birkaç ölçümün ortalamasından mı geldiğini gösterir.

## Raporun kontrol listesi

- Çizimdeki tüm kritik özellikler raporda var mı?
- Her ölçü için nominal ve sınırlar yazılı mı?
- Cihaz kimliği ve kalibrasyon geçerliliği belirtilmiş mi?
- Ölçüm belirsizliği verilmiş mi?
- Ölçüm koşulları (sıcaklık vb.) kayıtlı mı?
- Rapor parça numarası ve lot numarasıyla eşleşiyor mu?
- Raporu hazırlayan ve onaylayan belli mi?

## Sık yapılan üç hata

- **Yalnızca «uygun» yazısına bakmak.** Kararın gerekçesi ölçülerdir, sonuç etiketi değil.
- **Sınırı yazmadan ölçü vermek.** Sınırı olmayan bir sayı, değerlendirilemez.
- **Lot eşleşmesini atlamak.** Doğru ölçülmüş ama başka bir lota ait rapor, sizin parçanız hakkında bir şey söylemez.

> Bir ölçü, kaynağı yazıldığında kanıt olur; yazılmadığında yalnızca bir sayıdır.`,
    },
    fr: {
      title: "Lire un rapport de mesure : les trois informations derrière le chiffre",
      excerpt:
        "Un rapport de mesure n’est pas le chiffre qu’il affiche. Sans l’instrument, l’incertitude et les conditions, le rapport est une indication, pas une preuve.",
      body: `Une page qui montre qu’une pièce a été mesurée n’est pas, à elle seule, une preuve de qualité. Savoir lire le rapport, c’est la façon de vérifier que la pièce reçue tient réellement dans les limites demandées.

## Par où commence la lecture

L’ordre compte. Regardez d’abord **quelles caractéristiques** ont été mesurées : lesquelles du plan figurent dans le rapport, et lesquelles manquent. Un rapport ne dit rien d’une caractéristique qui n’a pas été mesurée. Ensuite, vérifiez que **la valeur nominale et les limites haute et basse** sont écrites pour chaque mesure. Sans limites écrites, aucune décision conforme / non conforme n’est possible.

## Les trois informations : instrument, étalonnage, incertitude

**1. L’instrument.** Il faut indiquer avec quel instrument la mesure a été faite. Un pied à coulisse, un micromètre, une machine à mesurer tridimensionnelle et un rugosimètre ne mesurent pas la même caractéristique avec la même confiance. La taille de la tolérance mesurée détermine l’instrument adapté.

**2. L’étalonnage.** L’état d’étalonnage de l’instrument et sa date de validité doivent être rattachés au rapport. Une mesure prise avec un instrument dont l’étalonnage est échu reste une donnée, mais c’est une preuve faible.

**3. L’incertitude.** L’incertitude de mesure dit à quel point le chiffre est sûr. Sans elle, une mesure très proche de la limite reste discutée : la pièce est-elle dans la limite, ou est-ce l’erreur de mesure qui la franchit ? On ne peut pas répondre sans connaître l’incertitude.

## Conditions et nombre de répétitions

Les conditions de mesure font partie du rapport. La température influe sur la mesure, surtout sur les pièces métalliques : la température de référence et celle de la mesure doivent être indiquées. Le nombre de répétitions, lui, montre si la valeur vient d’un seul relevé ou de la moyenne de plusieurs.

## Liste de contrôle du rapport

- Toutes les caractéristiques critiques du plan figurent-elles au rapport ?
- La valeur nominale et les limites sont-elles écrites pour chaque mesure ?
- L’identité de l’instrument et la validité de son étalonnage sont-elles mentionnées ?
- L’incertitude de mesure est-elle donnée ?
- Les conditions de mesure (température, etc.) sont-elles enregistrées ?
- Le rapport correspond-il au numéro de pièce et au numéro de lot ?
- Celui qui a établi le rapport et celui qui l’a approuvé sont-ils identifiables ?

## Les trois erreurs fréquentes

- **Ne regarder que la mention « conforme ».** Ce qui justifie la décision, ce sont les mesures, pas l’étiquette de résultat.
- **Donner une mesure sans sa limite.** Un chiffre sans limite ne peut pas être évalué.
- **Sauter la correspondance de lot.** Un rapport correctement mesuré mais rattaché à un autre lot ne dit rien de votre pièce.

> Une mesure devient une preuve quand sa source est écrite ; sinon, elle reste un chiffre.`,
    },
    en: {
      title: "Reading a measurement report: the three facts behind the number",
      excerpt:
        "A measurement report is not the number it shows. Without the instrument, the uncertainty and the conditions, a report is an indication, not proof.",
      body: `A page showing that a part was measured is not, by itself, proof of quality. Knowing how to read the report is how you verify that the part you received really sits within the limits asked for.

## Where the reading starts

Order matters. First look at **which characteristics** were measured: which of the drawing's dimensions appear in the report, and which are missing. A report says nothing about a characteristic that was not measured. Then check that **the nominal value and the upper and lower limits** are written for each measurement. Without written limits, no conform / non-conform decision is possible.

## The three facts: instrument, calibration, uncertainty

**1. The instrument.** The report must say which instrument took the measurement. A caliper, a micrometer, a coordinate measuring machine and a roughness tester do not measure the same characteristic with the same confidence. The size of the tolerance being measured decides the suitable instrument.

**2. Calibration.** The instrument's calibration status and expiry date must be attached to the report. A measurement taken with an instrument whose calibration has lapsed remains a record, but it is weak proof.

**3. Uncertainty.** Measurement uncertainty says how certain the number is. Without it, a measurement very close to the limit stays in dispute: is the part inside the limit, or is it the measurement error crossing it? That question cannot be answered without knowing the uncertainty.

## Conditions and number of repeats

Measurement conditions are part of the report. Temperature affects the measurement, especially on metal parts: the reference temperature and the temperature of measurement must be stated. The number of repeats shows whether the value comes from a single reading or from the average of several.

## The report's checklist

- Are all the drawing's critical characteristics in the report?
- Are the nominal value and the limits written for each measurement?
- Are the instrument's identity and calibration validity stated?
- Is the measurement uncertainty given?
- Are the measurement conditions (temperature etc.) recorded?
- Does the report match the part number and the lot number?
- Can the person who prepared the report and the one who approved it be identified?

## The three frequent mistakes

- **Looking only at the word "conform".** What justifies the decision is the measurements, not the result label.
- **Giving a measurement without its limit.** A number without a limit cannot be evaluated.
- **Skipping the lot match.** A report measured correctly but tied to another lot says nothing about your part.

> A measurement becomes proof when its source is written; otherwise it stays a number.`,
    },
    ar: {
      title: "كيف يُقرأ تقرير القياس: ثلاث معلومات خلف الرقم",
      excerpt:
        "تقرير القياس ليس الرقم الذي يعرضه. وبلا الجهاز وعدم اليقين والظروف، يكون التقرير مؤشرًا لا دليلًا.",
      body: `صفحة تُظهر أن قطعة قيست ليست بذاتها دليلًا على الجودة. ومعرفة قراءة التقرير هي الطريق إلى التحقق من أن القطعة التي استلمتها تقع فعلًا داخل الحدود المطلوبة.

## من أين تبدأ القراءة

الترتيب مهم. انظر أولًا إلى **أي الخصائص** قيست: أي الأبعاد في الرسم وردت في التقرير، وأيها غائب. والتقرير لا يقول شيئًا عن خاصية لم تُقس. ثم تحقق من أن **القيمة الاسمية والحدين الأعلى والأدنى** مكتوبة لكل قياس. وبلا حدود مكتوبة لا يمكن إصدار قرار مطابق أو غير مطابق.

## المعلومات الثلاث: الجهاز، والمعايرة، وعدم اليقين

**1. الجهاز.** يجب ذكر الجهاز الذي أُجري به القياس. فالقدمية والميكرومتر وآلة القياس الإحداثي ومقياس الخشونة لا تقيس الخاصية نفسها بالثقة نفسها. وحجم التفاوت المقيس هو ما يحدد الجهاز المناسب.

**2. المعايرة.** يجب ربط حالة معايرة الجهاز وتاريخ صلاحيتها بالتقرير. والقياس المأخوذ بجهاز انتهت معايرته يبقى سجلًا، لكنه دليل ضعيف.

**3. عدم اليقين.** يبيّن عدم يقين القياس مدى دقة الرقم. وبدونه، يبقى القياس القريب جدًا من الحد موضع جدل: هل القطعة داخل الحد، أم أن خطأ القياس هو الذي تجاوزه؟ ولا يمكن الإجابة بلا معرفة عدم اليقين.

## الظروف وعدد التكرارات

ظروف القياس جزء من التقرير. فالحرارة تؤثر في القياس، خاصة في القطع المعدنية؛ ويجب ذكر حرارة المرجع وحرارة القياس. وعدد التكرارات يبيّن إن كانت القيمة من قراءة واحدة أم من متوسط عدة قراءات.

## قائمة تحقق التقرير

- هل جميع الخصائص الحرجة في الرسم واردة في التقرير؟
- هل القيمة الاسمية والحدود مكتوبة لكل قياس؟
- هل هوية الجهاز وصلاحية معايرته مذكورتان؟
- هل عدم يقين القياس معطى؟
- هل ظروف القياس (الحرارة وغيرها) مسجلة؟
- هل يتطابق التقرير مع رقم القطعة ورقم الدفعة؟
- هل يُعرف من أعدّ التقرير ومن اعتمده؟

## الأخطاء الثلاثة الشائعة

- **النظر إلى كلمة «مطابق» وحدها.** ما يبرر القرار هو القياسات، لا وسم النتيجة.
- **إعطاء قياس بلا حده.** رقم بلا حد لا يمكن تقييمه.
- **تخطي مطابقة الدفعة.** تقرير قيس بشكل صحيح لكنه يعود إلى دفعة أخرى لا يقول شيئًا عن قطعتك.

> القياس يصبح دليلًا عندما يُكتب مصدره؛ وإلا بقي رقمًا.`,
    },
    ru: {
      title: "Как читать протокол измерений: три сведения за цифрой",
      excerpt:
        "Протокол измерений — не та цифра, которую он показывает. Без прибора, неопределённости и условий протокол остаётся указанием, а не доказательством.",
      body: `Страница, показывающая, что деталь измерена, сама по себе не доказывает качество. Умение читать протокол — это способ убедиться, что полученная деталь действительно укладывается в заданные пределы.

## С чего начинается чтение

Порядок важен. Сначала посмотрите, **какие характеристики** измерены: какие размеры с чертежа попали в протокол, а какие отсутствуют. Протокол ничего не говорит о характеристике, которую не измеряли. Затем проверьте, что **номинал и верхний с нижним пределами** записаны для каждого измерения. Без записанных пределов решение «годен / не годен» невозможно.

## Три сведения: прибор, поверка, неопределённость

**1. Прибор.** Нужно указать, каким прибором выполнено измерение. Штангенциркуль, микрометр, координатно-измерительная машина и профилометр измеряют одну и ту же характеристику с разной надёжностью. Размер измеряемого допуска определяет подходящий прибор.

**2. Поверка.** Статус поверки прибора и срок её действия должны быть приложены к протоколу. Измерение прибором с истёкшей поверкой остаётся записью, но доказательство слабое.

**3. Неопределённость.** Неопределённость измерения говорит, насколько цифра достоверна. Без неё измерение у самой границы остаётся спорным: деталь внутри предела или предел переходит погрешность измерения? Ответить, не зная неопределённости, нельзя.

## Условия и число повторов

Условия измерения — часть протокола. Температура влияет на измерение, особенно на металлических деталях: должны быть указаны опорная температура и температура измерения. Число повторов показывает, взято ли значение из одного отсчёта или из среднего нескольких.

## Контрольный список протокола

- Все ли критические характеристики с чертежа есть в протоколе?
- Записаны ли номинал и пределы для каждого измерения?
- Указаны ли обозначение прибора и срок действия поверки?
- Дана ли неопределённость измерения?
- Записаны ли условия измерения (температура и др.)?
- Совпадает ли протокол с номером детали и номером партии?
- Известно ли, кто составил протокол и кто его утвердил?

## Три частые ошибки

- **Смотреть только на слово «годен».** Решение обосновывают измерения, а не ярлык результата.
- **Давать измерение без предела.** Цифру без предела оценить нельзя.
- **Пропускать сверку партии.** Протокол, измеренный правильно, но относящийся к другой партии, ничего не говорит о вашей детали.

> Измерение становится доказательством, когда записан его источник; иначе оно остаётся цифрой.`,
    },
    uk: {
      title: "Як читати протокол вимірювань: три відомості за цифрою",
      excerpt:
        "Протокол вимірювань — не та цифра, яку він показує. Без приладу, невизначеності й умов протокол лишається вказівкою, а не доказом.",
      body: `Сторінка, що показує, що деталь виміряно, сама по собі не доводить якість. Уміння читати протокол — це спосіб переконатися, що отримана деталь справді вкладається у задані межі.

## З чого починається читання

Порядок важливий. Спершу подивіться, **які характеристики** виміряно: які розміри з креслення потрапили в протокол, а які відсутні. Протокол нічого не каже про характеристику, яку не вимірювали. Далі перевірте, що **номінал і верхня та нижня межі** записані для кожного вимірювання. Без записаних меж рішення «придатний / непридатний» неможливе.

## Три відомості: прилад, повірка, невизначеність

**1. Прилад.** Потрібно вказати, яким приладом виконано вимірювання. Штангенциркуль, мікрометр, координатно-вимірювальна машина та профілометр вимірюють ту саму характеристику з різною надійністю. Розмір вимірюваного допуску визначає придатний прилад.

**2. Повірка.** Статус повірки приладу та строк її дії мають бути долучені до протоколу. Вимірювання приладом із простроченою повіркою лишається записом, але доказ слабкий.

**3. Невизначеність.** Невизначеність вимірювання каже, наскільки цифра достовірна. Без неї вимірювання біля самої межі лишається спірним: деталь у межах чи межу переходить похибка вимірювання? Відповісти, не знаючи невизначеності, неможливо.

## Умови та кількість повторів

Умови вимірювання — частина протоколу. Температура впливає на вимірювання, особливо на металевих деталях: мають бути вказані опорна температура й температура вимірювання. Кількість повторів показує, чи значення з одного відліку, чи з середнього кількох.

## Контрольний список протоколу

- Чи всі критичні характеристики з креслення є в протоколі?
- Чи записані номінал і межі для кожного вимірювання?
- Чи вказані позначення приладу та строк дії повірки?
- Чи подана невизначеність вимірювання?
- Чи записані умови вимірювання (температура тощо)?
- Чи збігається протокол із номером деталі та номером партії?
- Чи відомо, хто склав протокол і хто його затвердив?

## Три часті помилки

- **Дивитися лише на слово «придатний».** Рішення обґрунтовують вимірювання, а не ярлик результату.
- **Давати вимірювання без межі.** Цифру без межі оцінити неможливо.
- **Пропускати звірку партії.** Протокол, виміряний правильно, але прив'язаний до іншої партії, нічого не каже про вашу деталь.

> Вимірювання стає доказом, коли записано його джерело; інакше воно лишається цифрою.`,
    },
  },
  // ── 2. Certificat matière et lot ──────────────────────────────────────────
  {
    slug: "malzeme-sertifikasi-ve-izlenebilirlik",
    category: "kalite",
    cover: "/images/welding.jpg",
    tags: "sertifika, malzeme, lot, izlenebilirlik",
    readingMinutes: 6,
    tr: {
      title: "Malzeme sertifikası neyi kanıtlar, neyi kanıtlamaz",
      excerpt:
        "Sertifika, malzemenin belirtilen standarda göre üretildiğini gösterir; sizin parçanızın doğru işlendiğini göstermez. İkisini ayırmak, teslim sonrası tartışmaları önler.",
      body: `Bir malzeme sertifikası, üretim zincirinin en çok başvurulan belgesidir ve en çok yanlış anlaşılanı. Sertifikanın neyi kapsadığını bilmek, hem satın alma hem kalite tarafında gereksiz tartışmayı ortadan kaldırır.

## Sertifika hangi malzemeyi anlatır

Sertifika **malzemeyi** anlatır: haddelenmiş çubuk, döküm, plaka, tel. İçinde malzemenin kimyasal bileşimi ve mekanik özellikleri yer alır. Sertifika **parçayı** anlatmaz: işleme, ısıl işlem, yüzey kaplama ve montaj sertifikanın kapsamı dışındadır. Bu ayrım, sertifikanın doğru okunmasının temelidir.

## Üç belge, üç farklı kapsam

- **Malzeme sertifikası**, malzeme üreticisinin beyanıdır: bu lot, bu standart ve bu değerlerle üretildi.
- **Isıl işlem raporu**, parçaya uygulanan ısıl işlemin sonucunu gösterir: sertlik, çekme değerleri, uygulama koşulları.
- **Ölçü raporu**, parçanın boyutsal uygunluğunu gösterir.

Üçünü birbirinin yerine kullanmak, kapsam dışı bir alanda kanıt beklemek demektir.

## Sertifikada hangi bilgiler aranır

1. **Malzeme standardı** ve varsa sınıfı.
2. **Lot / döküm numarası** — sertifikayı parçaya bağlayan anahtar budur.
3. **Kimyasal bileşim** ve **mekanik özellikler**, standartta istenen değerlerle karşılaştırılabilir biçimde.
4. **Üretici** bilgisi ve belgenin düzenlenme tarihi.
5. **Standartta istenen ek testler** (darbe, sertlik, tahribatsız muayene gibi) varsa sonuçları.

## Lot numarası neden her şeydir

Sertifika tek başına bir malzemeyi anlatır; sizin elinizdeki parçayı ancak lot numarası üzerinden bulur. Bu yüzden:

- Sertifikadaki lot numarası, parçaya veya ambalajına işlenmiş lot numarasıyla **eşleşmelidir**.
- Bir parçada birden fazla lot kullanıldıysa (örneğin gövde ayrı, kapak ayrı çubuktan), **her lot için ayrı sertifika** gerekir.
- Lot eşleşmesi kurulamıyorsa, sertifika belge olarak değerli, kanıt olarak zayıftır.

## Sık karşılaşılan yanlış beklentiler

- **« Sertifika varsa parça da uygundur. »** Sertifika malzemeyi kapsar; parçanın ölçüleri ayrıca doğrulanır.
- **« Aynı standart, aynı sonuç. »** Aynı standart farklı üreticilerde farklı işleme koşullarıyla karşılanabilir; değerleri okuyun.
- **« Kopya sertifika yeterli. »** Okunabilir, tam ve lot numarası eşleşen bir kopya gerekir; kısaltılmış kopya değil.

## Teslimde ne istenir

Parça numarası, lot numarası, sertifika ve ölçü raporu birlikte teslim edildiğinde, kayıt tamamlanır. Bu dörtlü, ileride bir soru çıktığında tekrar üretim yapmadan cevap vermenizi sağlar.

> Sertifika malzemeyi kanıtlar. Parçayı kanıtlayan şey, lot numarasıyla kurulan bağdır.`,
    },
    fr: {
      title: "Ce qu’un certificat matière prouve — et ce qu’il ne prouve pas",
      excerpt:
        "Le certificat montre que la matière a été produite selon la norme indiquée ; il ne montre pas que votre pièce a été correctement usinée. Distinguer les deux évite les discussions après livraison.",
      body: `Le certificat matière est le document le plus consulté de la chaîne de production, et le plus mal compris. Savoir ce qu’il couvre supprime, côté achats comme côté qualité, des discussions inutiles.

## Ce que le certificat décrit

Le certificat décrit **la matière** : barre laminée, pièce moulée, tôle, fil. Il contient la composition chimique et les caractéristiques mécaniques de la matière. Il ne décrit pas **la pièce** : usinage, traitement thermique, revêtement de surface et assemblage sont hors de son périmètre. Cette distinction est la base d’une lecture correcte.

## Trois documents, trois périmètres

- **Le certificat matière** est la déclaration du producteur de matière : ce lot a été produit selon cette norme, avec ces valeurs.
- **Le rapport de traitement thermique** montre le résultat du traitement appliqué à la pièce : dureté, caractéristiques de traction, conditions d’exécution.
- **Le rapport de mesure** montre la conformité dimensionnelle de la pièce.

Utiliser l’un à la place de l’autre, c’est attendre une preuve dans un domaine qu’il ne couvre pas.

## Les informations à chercher sur le certificat

1. **La norme de matière** et, s’il y a lieu, sa nuance.
2. **Le numéro de lot / de coulée** — c’est la clé qui relie le certificat à la pièce.
3. **La composition chimique** et **les caractéristiques mécaniques**, présentées de façon comparable aux valeurs demandées par la norme.
4. **Le producteur** et la date d’établissement du document.
5. **Les essais complémentaires exigés** par la norme (résilience, dureté, contrôle non destructif…) et leurs résultats, s’ils sont prévus.

## Pourquoi le numéro de lot est capital

Le certificat décrit une matière ; il ne rejoint la pièce que par le numéro de lot. D’où trois règles :

- Le numéro de lot du certificat doit **correspondre** à celui marqué sur la pièce ou son emballage.
- Si une pièce combine plusieurs lots (corps d’un côté, couvercle d’une autre barre), il faut **un certificat par lot**.
- Sans correspondance de lot, le certificat garde sa valeur documentaire mais reste une preuve faible.

## Les attentes erronées les plus courantes

- **« Certificat présent, donc pièce conforme. »** Le certificat couvre la matière ; les dimensions de la pièce se vérifient à part.
- **« Même norme, même résultat. »** Une même norme peut être satisfaite par différents producteurs dans des conditions différentes ; lisez les valeurs.
- **« Une copie suffit. »** Il faut une copie lisible, complète et dont le lot correspond — pas un extrait.

## Ce qu’on demande à la livraison

Numéro de pièce, numéro de lot, certificat et rapport de mesure livrés ensemble complètent l’enregistrement. Ce quatuor permet de répondre, plus tard, à une question sans relancer une production.

> Le certificat prouve la matière. Ce qui prouve la pièce, c’est le lien établi par le numéro de lot.`,
    },
    en: {
      title: "What a material certificate proves — and what it does not",
      excerpt:
        "The certificate shows the material was produced to the stated standard; it does not show your part was correctly machined. Separating the two avoids arguments after delivery.",
      body: `The material certificate is the most consulted document in the production chain, and the most misunderstood. Knowing what it covers removes, on both the purchasing and the quality side, a great deal of unnecessary argument.

## What the certificate describes

The certificate describes **the material**: rolled bar, casting, plate, wire. It holds the material's chemical composition and mechanical properties. It does not describe **the part**: machining, heat treatment, surface coating and assembly are outside its scope. That distinction is the basis of a correct reading.

## Three documents, three scopes

- **The material certificate** is the material producer's declaration: this lot was produced to this standard, with these values.
- **The heat treatment report** shows the result of the treatment applied to the part: hardness, tensile values, processing conditions.
- **The measurement report** shows the part's dimensional conformity.

Using one in place of another means expecting proof in a field it does not cover.

## The information to look for

1. **The material standard** and, where applicable, its grade.
2. **The lot / heat number** — this is the key that ties the certificate to the part.
3. **Chemical composition** and **mechanical properties**, presented so they can be compared with the values the standard requires.
4. **The producer** and the date the document was issued.
5. **The additional tests the standard requires** (impact, hardness, non-destructive testing…) and their results, where specified.

## Why the lot number is everything

The certificate describes a material; it only reaches your part through the lot number. Hence three rules:

- The certificate's lot number must **match** the one marked on the part or its packaging.
- If a part combines several lots (body from one, cover from another bar), you need **one certificate per lot**.
- Without a lot match, the certificate keeps its documentary value but remains weak proof.

## The most common wrong expectations

- **"Certificate present, so the part conforms."** The certificate covers the material; the part's dimensions are verified separately.
- **"Same standard, same result."** One standard can be met by different producers under different conditions; read the values.
- **"A copy is enough."** You need a legible, complete copy whose lot matches — not an extract.

## What to ask for at delivery

Part number, lot number, certificate and measurement report delivered together complete the record. That quartet lets you answer a question later without restarting production.

> The certificate proves the material. What proves the part is the link made by the lot number.`,
    },
    ar: {
      title: "ماذا تُثبت شهادة المادة — وماذا لا تُثبت",
      excerpt:
        "تُظهر الشهادة أن المادة أُنتجت وفق المعيار المذكور؛ ولا تُظهر أن قطعتك شُغّلت بشكل صحيح. والفصل بين الأمرين يمنع الجدل بعد التسليم.",
      body: `شهادة المادة هي المستند الأكثر مراجعة في سلسلة الإنتاج، والأكثر سوء فهم. ومعرفة ما تغطيه تُزيل، عند الشراء وعند الجودة، جدلًا لا لزوم له.

## ما تصفه الشهادة

تصف الشهادة **المادة**: قضيب مدرفل، مصبوب، صفيحة، سلك. وتتضمن التركيب الكيميائي والخواص الميكانيكية للمادة. ولا تصف **القطعة**: التشغيل، والمعالجة الحرارية، والطلاء السطحي، والتجميع خارج نطاقها. وهذا الفصل أساس القراءة الصحيحة.

## ثلاثة مستندات وثلاثة نطاقات

- **شهادة المادة** إقرار منتج المادة: هذه الدفعة أُنتجت وفق هذا المعيار وبهذه القيم.
- **تقرير المعالجة الحرارية** يُظهر نتيجة المعالجة المطبقة على القطعة: الصلادة، وقيم الشد، وظروف التنفيذ.
- **تقرير القياس** يُظهر مطابقة القطعة في الأبعاد.

واستخدام أحدها بدل الآخر يعني انتظار دليل في مجال لا يغطيه.

## المعلومات التي تُبحث في الشهادة

1. **معيار المادة** ودرجتها إن وُجدت.
2. **رقم الدفعة / الصهرة** — وهو المفتاح الذي يربط الشهادة بالقطعة.
3. **التركيب الكيميائي** و**الخواص الميكانيكية**، معروضة بشكل قابل للمقارنة مع القيم التي يطلبها المعيار.
4. **المنتج** وتاريخ إصدار المستند.
5. **الاختبارات الإضافية التي يطلبها المعيار** (الصدم، والصلادة، والفحص غير الإتلافي…) ونتائجها إن كانت مطلوبة.

## لماذا رقم الدفعة هو كل شيء

تصف الشهادة مادة؛ ولا تصل إلى قطعتك إلا عبر رقم الدفعة. ومن هنا ثلاث قواعد:

- يجب أن **يتطابق** رقم الدفعة في الشهادة مع الرقم المدوّن على القطعة أو عبوّتها.
- إذا جُمعت القطعة من عدة دفعات (الجسم من دفعة والغطاء من قضيب آخر)، فتلزم **شهادة لكل دفعة**.
- وبلا مطابقة دفعة، تحتفظ الشهادة بقيمتها الوثائقية لكنها تبقى دليلًا ضعيفًا.

## أكثر التوقعات الخاطئة شيوعًا

- **«الشهادة موجودة، إذن القطعة مطابقة».** الشهادة تغطي المادة؛ وأبعاد القطعة تُتحقق على حدة.
- **«المعيار نفسه، النتيجة نفسها».** قد يحقق منتجون مختلفون المعيار نفسه بظروف مختلفة؛ اقرأ القيم.
- **«نسخة تكفي».** تلزم نسخة مقروءة وكاملة ومطابقة الدفعة — لا مقتطف.

## ما يُطلب عند التسليم

رقم القطعة ورقم الدفعة والشهادة وتقرير القياس، مسلَّمة معًا، تُكمل السجل. وهذه الرباعية تتيح لاحقًا الإجابة عن سؤال دون إعادة الإنتاج.

> الشهادة تُثبت المادة. وما يُثبت القطعة هو الرابط الذي يصنعه رقم الدفعة.`,
    },
    ru: {
      title: "Что доказывает сертификат на материал — и что не доказывает",
      excerpt:
        "Сертификат показывает, что материал изготовлен по указанному стандарту; он не показывает, что ваша деталь правильно обработана. Разделение этих вещей снимает споры после поставки.",
      body: `Сертификат на материал — самый запрашиваемый документ в производственной цепочке и самый неверно понимаемый. Знание того, что он покрывает, убирает и в закупках, и в качестве множество лишних споров.

## Что описывает сертификат

Сертификат описывает **материал**: катаный пруток, отливку, лист, проволоку. В нём химический состав и механические свойства материала. Он не описывает **деталь**: обработка, термическая обработка, покрытие и сборка вне его области. Это различие — основа правильного чтения.

## Три документа, три области

- **Сертификат на материал** — заявление изготовителя материала: эта партия сделана по этому стандарту с этими значениями.
- **Протокол термической обработки** показывает результат обработки, применённой к детали: твёрдость, значения при растяжении, условия выполнения.
- **Протокол измерений** показывает размерное соответствие детали.

Использовать один вместо другого — значит ждать доказательства в области, которую он не покрывает.

## Какие сведения искать

1. **Стандарт материала** и, при наличии, его марку.
2. **Номер партии / плавки** — это ключ, связывающий сертификат с деталью.
3. **Химический состав** и **механические свойства**, представленные так, чтобы их можно было сравнить с требуемыми стандартом.
4. **Изготовитель** и дата выдачи документа.
5. **Дополнительные испытания, требуемые стандартом** (удар, твёрдость, неразрушающий контроль…) и их результаты, если они предусмотрены.

## Почему номер партии — это всё

Сертификат описывает материал; до вашей детали он доходит только через номер партии. Отсюда три правила:

- Номер партии в сертификате должен **совпадать** с номером на детали или её упаковке.
- Если деталь собрана из нескольких партий (корпус из одной, крышка из другого прутка), нужен **сертификат на каждую партию**.
- Без сверки партии сертификат сохраняет документальную ценность, но остаётся слабым доказательством.

## Самые частые ошибочные ожидания

- **«Сертификат есть — значит деталь годна».** Сертификат покрывает материал; размеры детали проверяют отдельно.
- **«Тот же стандарт — тот же результат».** Один стандарт разные изготовители могут выполнить в разных условиях; читайте значения.
- **«Копии достаточно».** Нужна читаемая, полная копия с совпадающей партией, а не выписка.

## Что требовать при поставке

Номер детали, номер партии, сертификат и протокол измерений, переданные вместе, завершают запись. Эта четвёрка позволяет позже ответить на вопрос, не запуская производство заново.

> Сертификат доказывает материал. Деталь доказывает связь, установленная номером партии.`,
    },
    uk: {
      title: "Що доводить сертифікат на матеріал — і що не доводить",
      excerpt:
        "Сертифікат показує, що матеріал виготовлено за вказаним стандартом; він не показує, що вашу деталь правильно оброблено. Розділення цих речей знімає суперечки після постачання.",
      body: `Сертифікат на матеріал — найзапитуваніший документ у виробничому ланцюгу і найбільш неправильно зрозумілий. Знання того, що він покриває, прибирає і в закупівлях, і в якості безліч зайвих суперечок.

## Що описує сертифікат

Сертифікат описує **матеріал**: катаний пруток, виливок, лист, дріт. У ньому хімічний склад і механічні властивості матеріалу. Він не описує **деталь**: обробка, термічна обробка, покриття й складання поза його межами. Це розрізнення — основа правильного читання.

## Три документи, три межі

- **Сертифікат на матеріал** — заява виробника матеріалу: ця партія виготовлена за цим стандартом із цими значеннями.
- **Протокол термічної обробки** показує результат обробки, застосованої до деталі: твердість, значення на розтяг, умови виконання.
- **Протокол вимірювань** показує розмірну відповідність деталі.

Використовувати один замість іншого — означає чекати доказу в галузі, яку він не покриває.

## Які відомості шукати

1. **Стандарт матеріалу** і, за наявності, його марку.
2. **Номер партії / плавки** — це ключ, що пов'язує сертифікат із деталлю.
3. **Хімічний склад** і **механічні властивості**, подані так, щоб їх можна було порівняти з вимогами стандарту.
4. **Виробник** і дата видачі документа.
5. **Додаткові випробування, яких вимагає стандарт** (удар, твердість, неруйнівний контроль…), та їхні результати, якщо вони передбачені.

## Чому номер партії — це все

Сертифікат описує матеріал; до вашої деталі він доходить лише через номер партії. Звідси три правила:

- Номер партії в сертифікаті має **збігатися** з номером на деталі або її пакуванні.
- Якщо деталь складена з кількох партій (корпус з однієї, кришка з іншого прутка), потрібен **сертифікат на кожну партію**.
- Без звірки партії сертифікат зберігає документальну цінність, але лишається слабким доказом.

## Найчастіші хибні очікування

- **«Сертифікат є — отже деталь придатна».** Сертифікат покриває матеріал; розміри деталі перевіряють окремо.
- **«Той самий стандарт — той самий результат».** Один стандарт різні виробники можуть виконати в різних умовах; читайте значення.
- **«Копії достатньо».** Потрібна читабельна, повна копія з відповідною партією, а не витяг.

## Що вимагати під час постачання

Номер деталі, номер партії, сертифікат і протокол вимірювань, передані разом, завершують запис. Ця четвірка дозволяє пізніше відповісти на запитання, не запускаючи виробництво заново.

> Сертифікат доводить матеріал. Деталь доводить зв'язок, встановлений номером партії.`,
    },
  },
  // ── 3. Traçabilité côté donneur d'ordre ───────────────────────────────────
  {
    slug: "tedarik-zincirinde-izlenebilirlik",
    category: "kalite",
    cover: "/images/warehouse.jpg",
    tags: "izlenebilirlik, kayıt, lot, tedarik",
    readingMinutes: 5,
    tr: {
      title: "Tedarik zincirinde izlenebilirlik: hangi kayıt, ne kadar saklanır",
      excerpt:
        "İzlenebilirlik, bir parça hakkında sorulan soruya üretimi tekrar etmeden cevap verebilmektir. Bunun için dört kayıt yeter; hangileri olduğunu ve neden dördü birlikte gerektiğini anlatıyoruz.",
      body: `İzlenebilirlik, çoğu zaman karmaşık bir sistem gibi anlatılır. Aslında tek bir soruya verilen cevaptır: «bu parça nereden geldi, hangi malzemeden yapıldı ve kontrolden nasıl geçti?» Cevap üretimi tekrar etmeden verilebiliyorsa, izlenebilirlik vardır.

## Dört kayıt

**1. Parça kaydı.** Parça numarası, NSN, teknik tanım ve kullanım yeri. Bu kayıt, «hangi parçadan bahsediyoruz» sorusunu kapatır.

**2. Sipariş kaydı.** Sipariş numarası, tarih, adet, teslim adresi ve teklif referansı. Bu kayıt, «ne zaman ve kimden alındı» sorusunu kapatır.

**3. Malzeme ve lot kaydı.** Malzeme sertifikası, lot / döküm numarası ve varsa ısıl işlem raporu. Bu kayıt, «hangi malzemeden yapıldı» sorusunu kapatır.

**4. Kalite kaydı.** Ölçü raporu, uygunsuzluk kaydı ve düzeltici işlem notu. Bu kayıt, «kontrol edildi mi, sorun var mıydı» sorusunu kapatır.

Dördü birlikte tutulduğunda, bir parça hakkındaki soru tek bir dosyadan cevaplanır. Biri eksikse, cevap tahmine döner.

## Neden tek kayıt yetmez

- Yalnızca **sipariş kaydı** varsa, parçanın ne olduğunu bilirsiniz ama malzemesini bilmezsiniz.
- Yalnızca **sertifika** varsa, malzemeyi bilirsiniz ama hangi parçaya gittiğini bilmezsiniz.
- Yalnızca **ölçü raporu** varsa, uygunluğu bilirsiniz ama hangi lota ait olduğunu bilmezsiniz.

İzlenebilirliği kuran şey, kayıtların **birbirine bağlanmasıdır** — ve bu bağ lot numarası ile sipariş numarası üzerinden kurulur.

## Ne kadar saklanır

Saklama süresi, parçanın kullanım ömrüne ve müşteri sözleşmesine bağlıdır. Burada iki kural:

- **Kural sözleşmeden gelir.** Müşteri sözleşmesi bir saklama süresi istiyorsa, o süre geçerlidir. Bu yüzden sözleşme şartları kayıt politikasından önce okunur.
- **Kural parçanın ömründen gelir.** Bir parça platformda kaldığı sürece sorulabilir. Kısa ömürlü bir sarf malzemesi ile ana yapısal parça aynı süreyle saklanmaz.

Bu metin bir süre önermez: süre, müşterinin sözleşmesinde ve kendi kalite politikanızda yazılıdır.

## Kayıtları işe yarar kılan üç ayrıntı

1. **Okunabilirlik.** Taranmış belge okunmuyorsa, belge yoktur.
2. **Eşleşme.** Lot numarası parçadaki numarayla aynı biçimde yazılmalı.
3. **Erişim.** Kaydı arayan kişi, üretimi aramadan bulabilmelidir.

## Basit başlangıç

Karmaşık bir yazılım kurmadan önce, her sevkiyat için tek bir klasör oluşturun: sipariş, sertifika, ölçü raporu, fotoğraf. Klasör adına parça numarası ve lot numarası yazın. Bu alışkanlık, izlenebilirliğin çoğunu kurar; yazılım sonra hız kazandırır.

> İzlenebilirlik bir sistem değil, bir alışkanlıktır: her parçanın arkasında bir dosya bırakmak.`,
    },
    fr: {
      title: "Traçabilité dans la chaîne d’approvisionnement : quels enregistrements, combien de temps",
      excerpt:
        "La traçabilité, c’est pouvoir répondre à une question sur une pièce sans relancer la production. Quatre enregistrements suffisent ; voici lesquels, et pourquoi les quatre ensemble.",
      body: `La traçabilité est souvent présentée comme un système complexe. C’est en réalité la réponse à une seule question : « d’où vient cette pièce, en quelle matière a-t-elle été faite, et comment a-t-elle été contrôlée ? » Si la réponse peut être donnée sans relancer la production, la traçabilité existe.

## Les quatre enregistrements

**1. La fiche pièce.** Référence, NSN, description technique et usage. Elle ferme la question « de quelle pièce parle-t-on ».

**2. L’enregistrement de commande.** Numéro de commande, date, quantité, adresse de livraison et référence du devis. Il ferme la question « quand et auprès de qui ».

**3. L’enregistrement matière et lot.** Certificat matière, numéro de lot / de coulée et, s’il existe, rapport de traitement thermique. Il ferme la question « en quelle matière ».

**4. L’enregistrement qualité.** Rapport de mesure, fiche de non-conformité et note d’action corrective. Il ferme la question « a-t-elle été contrôlée, y a-t-il eu un problème ».

Tenus ensemble, ces quatre documents répondent à une question sur une pièce depuis un seul dossier. Si l’un manque, la réponse retombe sur une supposition.

## Pourquoi un seul ne suffit pas

- Avec **la seule commande**, vous savez ce qu’est la pièce mais pas sa matière.
- Avec **le seul certificat**, vous savez la matière mais pas à quelle pièce elle est allée.
- Avec **le seul rapport de mesure**, vous savez la conformité mais pas de quel lot il s’agit.

Ce qui crée la traçabilité, c’est **le lien entre les enregistrements** — et ce lien passe par le numéro de lot et le numéro de commande.

## Combien de temps conserver

La durée de conservation dépend de la vie de la pièce et du contrat client. Deux règles :

- **La règle vient du contrat.** Si le contrat client impose une durée de conservation, c’est elle qui s’applique. Les clauses du contrat se lisent donc avant la politique d’archivage.
- **La règle vient de la vie de la pièce.** Une pièce peut être questionnée tant qu’elle reste en service sur une plateforme. Une petite consommation et une pièce structurelle majeure ne se conservent pas aussi longtemps.

Ce texte ne propose pas de durée : la durée est écrite dans le contrat du client et dans votre propre politique qualité.

## Trois détails qui rendent les enregistrements utiles

1. **Lisibilité.** Un document scanné illisible est un document absent.
2. **Correspondance.** Le numéro de lot doit être écrit sous la même forme que sur la pièce.
3. **Accès.** La personne qui cherche l’enregistrement doit le trouver sans chercher la production.

## Un début simple

Avant d’installer un logiciel complexe, créez un seul dossier par expédition : commande, certificat, rapport de mesure, photo. Nommez le dossier avec la référence et le numéro de lot. Cette habitude établit l’essentiel de la traçabilité ; le logiciel apportera ensuite la vitesse.

> La traçabilité n’est pas un système, c’est une habitude : laisser un dossier derrière chaque pièce.`,
    },
    en: {
      title: "Traceability in the supply chain: which records, kept how long",
      excerpt:
        "Traceability is being able to answer a question about a part without restarting production. Four records are enough; here they are, and why all four together.",
      body: `Traceability is often presented as a complex system. It is in fact the answer to one question: "where did this part come from, what material was it made from, and how was it inspected?" If the answer can be given without restarting production, traceability exists.

## The four records

**1. The part record.** Reference, NSN, technical description and application. It closes the question "which part are we talking about".

**2. The order record.** Order number, date, quantity, delivery address and quotation reference. It closes the question "when and from whom".

**3. The material and lot record.** Material certificate, lot / heat number and, where it exists, the heat treatment report. It closes the question "from what material".

**4. The quality record.** Measurement report, non-conformity sheet and corrective action note. It closes the question "was it inspected, was there a problem".

Kept together, those four answer a question about a part from a single file. If one is missing, the answer falls back to a guess.

## Why one alone is not enough

- With **the order alone**, you know what the part is but not its material.
- With **the certificate alone**, you know the material but not which part it went into.
- With **the measurement report alone**, you know conformity but not which lot it belongs to.

What creates traceability is **the link between the records** — and that link runs through the lot number and the order number.

## How long to keep them

The retention period depends on the part's service life and on the customer contract. Two rules:

- **The rule comes from the contract.** If the customer contract sets a retention period, that period applies. Contract clauses are therefore read before the archiving policy.
- **The rule comes from the part's life.** A part can be questioned as long as it stays in service on a platform. A small consumable and a major structural part are not kept for the same time.

This text proposes no duration: the duration is written in the customer's contract and in your own quality policy.

## Three details that make records useful

1. **Legibility.** A scanned document nobody can read is a document that does not exist.
2. **Matching.** The lot number must be written in the same form as on the part.
3. **Access.** The person looking for the record must find it without searching the shop floor.

## A simple start

Before installing complex software, create one folder per shipment: order, certificate, measurement report, photo. Name the folder with the reference and the lot number. That habit establishes most of traceability; software then brings speed.

> Traceability is not a system, it is a habit: leaving a file behind every part.`,
    },
    ar: {
      title: "التتبع في سلسلة التوريد: أي سجلات، وكم تُحفظ",
      excerpt:
        "التتبع هو القدرة على الإجابة عن سؤال بشأن قطعة دون إعادة الإنتاج. أربعة سجلات تكفي؛ نوضحها ولماذا الأربعة معًا.",
      body: `يُقدَّم التتبع غالبًا كنظام معقّد. وهو في الحقيقة جواب عن سؤال واحد: «من أين جاءت هذه القطعة، ومن أي مادة صُنعت، وكيف فُحصت؟» فإذا أمكن الجواب دون إعادة الإنتاج، فالتتبع موجود.

## السجلات الأربعة

**1. سجل القطعة.** المرجع، وNSN، والوصف الفني، ومكان الاستخدام. ويغلق سؤال «عن أي قطعة نتحدث».

**2. سجل الطلب.** رقم الطلب، والتاريخ، والكمية، وعنوان التسليم، ومرجع عرض السعر. ويغلق سؤال «متى ومن مَن».

**3. سجل المادة والدفعة.** شهادة المادة، ورقم الدفعة / الصهرة، وتقرير المعالجة الحرارية إن وُجد. ويغلق سؤال «من أي مادة».

**4. سجل الجودة.** تقرير القياس، وورقة عدم المطابقة، وملاحظة الإجراء التصحيحي. ويغلق سؤال «هل فُحصت، وهل كان هناك مشكلة».

وهذه الأربعة، محفوظة معًا، تجيب عن سؤال بشأن قطعة من ملف واحد. وإن غاب أحدها، عاد الجواب إلى التخمين.

## لماذا لا يكفي سجل واحد

- بـ**الطلب وحده** تعرف ما هي القطعة ولا تعرف مادتها.
- بـ**الشهادة وحدها** تعرف المادة ولا تعرف في أي قطعة دخلت.
- بـ**تقرير القياس وحده** تعرف المطابقة ولا تعرف إلى أي دفعة يعود.

والذي يصنع التتبع هو **الرابط بين السجلات** — وهذا الرابط يمر عبر رقم الدفعة ورقم الطلب.

## كم تُحفظ

تعتمد مدة الحفظ على عمر القطعة في الخدمة وعلى عقد العميل. وقاعدتان:

- **القاعدة تأتي من العقد.** إذا حدد عقد العميل مدة حفظ، فهي المعمول بها. لذلك تُقرأ شروط العقد قبل سياسة الأرشفة.
- **القاعدة تأتي من عمر القطعة.** يمكن السؤال عن القطعة ما دامت في الخدمة على منصة. ومادة استهلاكية صغيرة ليست كقطعة إنشائية رئيسية في مدة الحفظ.

هذا النص لا يقترح مدة: المدة مكتوبة في عقد العميل وفي سياسة الجودة الخاصة بكم.

## ثلاثة تفاصيل تجعل السجلات مفيدة

1. **الوضوح.** مستند ممسوح لا يُقرأ هو مستند غير موجود.
2. **التطابق.** يجب كتابة رقم الدفعة بالشكل نفسه المدوّن على القطعة.
3. **الوصول.** يجب أن يجد الباحث السجل دون البحث في الورشة.

## بداية بسيطة

قبل تركيب برنامج معقّد، أنشئ مجلدًا واحدًا لكل شحنة: الطلب، والشهادة، وتقرير القياس، والصورة. وسمِّ المجلد بالمرجع ورقم الدفعة. هذه العادة تُنشئ معظم التتبع؛ ثم يأتي البرنامج بالسرعة.

> التتبع ليس نظامًا، بل عادة: أن تترك ملفًا وراء كل قطعة.`,
    },
    ru: {
      title: "Прослеживаемость в цепочке поставок: какие записи и сколько хранить",
      excerpt:
        "Прослеживаемость — это возможность ответить на вопрос о детали, не запуская производство заново. Достаточно четырёх записей; каких и почему всех четырёх.",
      body: `Прослеживаемость часто подают как сложную систему. На деле это ответ на один вопрос: «откуда пришла эта деталь, из какого материала сделана и как проконтролирована?» Если ответ можно дать, не запуская производство заново, прослеживаемость есть.

## Четыре записи

**1. Карточка детали.** Обозначение, NSN, техническое описание и применение. Она закрывает вопрос «о какой детали речь».

**2. Запись заказа.** Номер заказа, дата, количество, адрес доставки и ссылка на предложение. Она закрывает вопрос «когда и у кого».

**3. Запись материала и партии.** Сертификат на материал, номер партии / плавки и, если есть, протокол термической обработки. Она закрывает вопрос «из какого материала».

**4. Запись качества.** Протокол измерений, лист несоответствия и запись о корректирующем действии. Она закрывает вопрос «проверяли ли и была ли проблема».

Вместе эти четыре отвечают на вопрос о детали из одного дела. Если одной нет, ответ скатывается к догадке.

## Почему одной недостаточно

- С **одним заказом** вы знаете, что это за деталь, но не её материал.
- С **одним сертификатом** вы знаете материал, но не в какую деталь он пошёл.
- С **одним протоколом измерений** вы знаете соответствие, но не к какой партии оно относится.

Прослеживаемость создаёт **связь между записями**, а эта связь идёт через номер партии и номер заказа.

## Сколько хранить

Срок хранения зависит от срока службы детали и от договора с заказчиком. Два правила:

- **Правило идёт из договора.** Если договор задаёт срок хранения, действует он. Поэтому условия договора читают раньше политики архивирования.
- **Правило идёт из срока службы детали.** О детали могут спросить, пока она стоит в эксплуатации на платформе. Малый расходник и крупная несущая деталь хранятся не одинаково.

Этот текст не предлагает срока: срок записан в договоре заказчика и в вашей собственной политике качества.

## Три детали, которые делают записи полезными

1. **Читаемость.** Скан, который никто не может прочесть, — это отсутствующий документ.
2. **Совпадение.** Номер партии должен быть записан в той же форме, что и на детали.
3. **Доступ.** Тот, кто ищет запись, должен найти её, не обходя цех.

## Простое начало

Прежде чем ставить сложную программу, заведите одну папку на каждую отправку: заказ, сертификат, протокол измерений, фото. Назовите папку обозначением и номером партии. Эта привычка создаёт основную часть прослеживаемости; программа потом добавит скорость.

> Прослеживаемость — не система, а привычка: оставлять за каждой деталью дело.`,
    },
    uk: {
      title: "Простежуваність у ланцюгу постачання: які записи та скільки зберігати",
      excerpt:
        "Простежуваність — це здатність відповісти на запитання про деталь, не запускаючи виробництво заново. Достатньо чотирьох записів; яких і чому всіх чотирьох.",
      body: `Простежуваність часто подають як складну систему. Насправді це відповідь на одне запитання: «звідки прийшла ця деталь, з якого матеріалу зроблена і як проконтрольована?» Якщо відповідь можна дати, не запускаючи виробництво заново, простежуваність є.

## Чотири записи

**1. Картка деталі.** Позначення, NSN, технічний опис і застосування. Вона закриває запитання «про яку деталь ідеться».

**2. Запис замовлення.** Номер замовлення, дата, кількість, адреса доставки й посилання на пропозицію. Він закриває запитання «коли і в кого».

**3. Запис матеріалу й партії.** Сертифікат на матеріал, номер партії / плавки і, якщо є, протокол термічної обробки. Він закриває запитання «з якого матеріалу».

**4. Запис якості.** Протокол вимірювань, аркуш невідповідності й запис про коригувальну дію. Він закриває запитання «чи перевіряли і чи була проблема».

Разом ці чотири відповідають на запитання про деталь з однієї справи. Якщо одного немає, відповідь скочується до здогаду.

## Чому одного замало

- З **одним замовленням** ви знаєте, що це за деталь, але не її матеріал.
- З **одним сертифікатом** ви знаєте матеріал, але не в яку деталь він пішов.
- З **одним протоколом вимірювань** ви знаєте відповідність, але не до якої партії вона належить.

Простежуваність створює **зв'язок між записами**, і цей зв'язок іде через номер партії та номер замовлення.

## Скільки зберігати

Строк зберігання залежить від строку служби деталі та від договору із замовником. Два правила:

- **Правило йде з договору.** Якщо договір задає строк зберігання, діє він. Тому умови договору читають раніше за політику архівування.
- **Правило йде зі строку служби деталі.** Про деталь можуть запитати, поки вона стоїть в експлуатації на платформі. Малий розхідник і велика несуча деталь зберігаються не однаково.

Цей текст не пропонує строку: строк записаний у договорі замовника і у вашій власній політиці якості.

## Три деталі, які роблять записи корисними

1. **Читабельність.** Скан, якого ніхто не може прочитати, — це відсутній документ.
2. **Збіг.** Номер партії має бути записаний у тій самій формі, що й на деталі.
3. **Доступ.** Той, хто шукає запис, має знайти його, не обходячи цех.

## Простий початок

Перш ніж ставити складну програму, заведіть одну теку на кожне відправлення: замовлення, сертифікат, протокол вимірювань, фото. Назвіть теку позначенням і номером партії. Ця звичка створює основну частину простежуваності; програма потім додасть швидкість.

> Простежуваність — не система, а звичка: залишати за кожною деталлю справу.`,
    },
  },
];

async function main() {
  const [category] = await db
    .select({ id: blogCategories.id })
    .from(blogCategories)
    .where(eq(blogCategories.slug, "kalite"))
    .limit(1);
  if (!category) {
    console.error("Rubrique « kalite » introuvable — migration 0052 non appliquée ?");
    process.exit(1);
  }

  let inserted = 0;
  for (const a of ARTICLES) {
    const existing = await db.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, a.slug)).limit(1);
    if (existing.length) {
      console.log("déjà présent :", a.slug);
      continue;
    }
    await db.insert(blogPosts).values({
      slug: a.slug,
      categoryId: category.id,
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
    console.log("publié :", a.slug);
  }
  console.log(inserted, "article(s) ajouté(s)");
  process.exit(0);
}

main().catch((e) => {
  console.error("Échec :", e instanceof Error ? e.message : e);
  process.exit(1);
});
