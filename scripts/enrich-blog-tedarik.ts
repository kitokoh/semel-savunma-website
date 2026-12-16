/**
 * Enrichit l'article « Réduire le délai de livraison d'une pièce critique »
 * (slug `tedarik-zinciri-ve-teslim`) dans les six langues.
 *
 * Motif : cet article de démarrage tenait en quatre sections courtes et
 * annonçait « le stock de sécurité » sans jamais dire comment le dimensionner —
 * alors que l'article voisin le fait désormais. On garde la même idée
 * directrice (trois durées, mesurer avant d'agir) et on ajoute ce qui manque,
 * sans jamais avancer de chiffre ni de durée : chaque valeur renvoie à
 * l'historique du client.
 *
 * Seul le contenu éditorial change : slug, catégorie, couverture et tags sont
 * conservés, donc l'adresse et les liens existants restent valables.
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { blogPosts } from "../drizzle/schema";
import { eq } from "drizzle-orm";

const SLUG = "tedarik-zinciri-ve-teslim";

const CONTENT = {
  tr: {
    title: "Kritik parçada teslim süresi nasıl kısalır?",
    excerpt:
      "Teslim süresi üç ayrı süreden oluşur ve yalnızca biri kısaltılarak toplam süre düşmez. Ölçüm, doğru emniyet stoğu ve erken uyarı ile süreci birlikte kurguluyoruz.",
    body: `Bir parçanın teslim süresi üç ayrı süreden oluşur: tedarikçide üretim, nakliye ve gümrük. Yalnızca birini kısaltmak, toplam süreyi beklendiği kadar düşürmez. Bu yüzden iyileştirme tek bir adımda değil, üç sürenin birlikte ele alınmasıyla başlar.

## Önce ölçün

Her kritik referans için son on iki aydaki gerçek teslim sürelerini kaydedin. Ortalama değil, **en kötü durum** planlanır: ortalamaya göre kurulan bir plan, dalgalanmanın yüksek olduğu dönemlerde yetersiz kalır.

Ölçüm sırasında üç soru sorulur:

- Sipariş verildiği andan parçanın kullanılabilir hâle geldiği ana kadar kaç gün geçti?
- Bu sürenin ne kadarı üretimde, ne kadarı nakliyede, ne kadarı gümrükte geçti?
- Süre en çok hangi aşamada ve hangi nedenle uzadı?

## Üç süreyi ayrı ayrı ele alın

**Üretim süresi.** Tedarikçinin üretim takvimi, malzeme tedariki ve kalite kontrolü bu süreyi belirler. Buradaki iyileştirme, siparişin önceden planlanması ve teknik dosyanın eksiksiz olmasıyla gelir; eksik dosya her seferinde ek süre üretir.

**Nakliye süresi.** Taşıma modu ve güzergâh seçimi süreyi belirler. Hız her zaman gerekli değildir: acil olmayan sevkiyatta daha uzun ama öngörülebilir bir güzergâh, kısa ama değişken bir güzergâhtan daha iyidir.

**Gümrük süresi.** Bu süre, belgenin tam ve tutarlı olmasıyla en çok kısalabilen aşamadır. Belge eksikliği, taşımadan bağımsız bir bekleme üretir.

## Emniyet stoğu bir sigortadır, maliyet değil

Emniyet stoğu, tüketim hızına ve teslim süresinin dalgalanmasına göre hesaplanır. Fazla stok sermaye bağlar, az stok üretimi durdurur. Doğru seviye, iki riskin toplamını en aza indiren seviyedir — ve bu seviye tahminle değil, tüketim ve süre kayıtlarıyla belirlenir.

Stoğun kime ait olacağı da bir karardır: sizde, tedarikçide veya konsinye olarak. Her model riski farklı dağıtır.

## Erken uyarı

Basit bir eşik — stok sipariş noktasına yaklaştığında uyaran bir uyarı — acil taleplerin çoğunu ortadan kaldırır. Uyarının işe yaraması için iki şart vardır: eşik güncel tüketime göre belirlenmeli ve uyarıyı gören kişi ne yapacağını bilmelidir.

## Tedarikçiyi ölçün

Teslim süresi tek başına tedarikçi performansını göstermez. Birlikte bakılması gerekenler:

- Söz verilen tarihe uyum.
- Teslim edilen parçanın kalite kayıtlarındaki durumu.
- Sorulara cevap süresi.

Bu üç veri düzenli tutulduğunda, tedarikçiyle yapılan görüşme tahmin üzerine değil, kayıt üzerine kurulur.

## Kontrol listesi

- Kritik referansların son on iki aylık gerçek süreleri kayıtlı mı?
- Süre, üretim / nakliye / gümrük olarak ayrıştırıldı mı?
- Emniyet stoğu tüketim ve dalgalanmaya göre mi hesaplandı?
- Yeniden sipariş noktası güncel mi?
- Tedarikçi performansı düzenli ölçülüyor mu?
- Belge paketi standart hâle getirildi mi?

> Süre, tek bir kararla değil, ölçülen üç sürenin birlikte yönetilmesiyle kısalır.`,
  },
  fr: {
    title: "Réduire le délai de livraison d’une pièce critique",
    excerpt:
      "Le délai se compose de trois durées, et en raccourcir une seule ne réduit pas le total. Mesure, stock de sécurité correctement dimensionné et alerte précoce : comment organiser le flux.",
    body: `Le délai d’une pièce se compose de trois durées : fabrication chez le fournisseur, transport et douane. En raccourcir une seule ne réduit pas le total autant qu’espéré. L’amélioration ne part donc pas d’un seul geste, mais de la prise en compte conjointe des trois.

## D’abord mesurer

Enregistrez les délais réels des douze derniers mois pour chaque référence critique. On planifie le **pire cas**, pas la moyenne : un plan bâti sur la moyenne devient insuffisant dès que la variation est forte.

Trois questions pendant la mesure :

- Combien de jours entre la commande et le moment où la pièce est utilisable ?
- Quelle part revient à la fabrication, au transport et à la douane ?
- À quelle étape et pour quelle raison le délai s’allonge-t-il le plus ?

## Traiter les trois durées séparément

**Le délai de fabrication.** Le calendrier du fournisseur, l’approvisionnement matière et le contrôle qualité le déterminent. Le gain vient de la planification anticipée de la commande et d’un dossier technique complet : un dossier incomplet produit du délai à chaque fois.

**Le délai de transport.** Le mode et l’itinéraire le déterminent. La vitesse n’est pas toujours nécessaire : sur une expédition non urgente, un itinéraire plus long mais prévisible vaut mieux qu’un itinéraire court mais variable.

**Le délai de douane.** C’est l’étape qui se raccourcit le plus par un document complet et cohérent. Un document manquant produit une attente indépendante du transport.

## Le stock de sécurité est une assurance, pas un coût

Le stock de sécurité se calcule selon la vitesse de consommation et la variabilité du délai. Trop de stock immobilise du capital, trop peu arrête la production. Le bon niveau minimise la somme des deux risques — et ce niveau se détermine par les enregistrements de consommation et de délai, pas par une estimation.

Qui porte le stock est aussi une décision : chez vous, chez le fournisseur, ou en consignation. Chaque modèle répartit le risque différemment.

## L’alerte précoce

Un simple seuil — une alerte quand le stock approche du point de commande — supprime la plupart des demandes urgentes. Deux conditions pour qu’elle serve : le seuil doit être fixé sur la consommation actuelle, et la personne qui reçoit l’alerte doit savoir quoi faire.

## Mesurer le fournisseur

Le délai seul ne dit pas la performance d’un fournisseur. À regarder ensemble :

- Le respect de la date promise.
- L’état de la pièce livrée dans les enregistrements qualité.
- Le délai de réponse aux questions.

Tenues régulièrement, ces trois données font que l’entretien avec le fournisseur repose sur des enregistrements, non sur une impression.

## Liste de contrôle

- Les délais réels des douze derniers mois sont-ils enregistrés pour les références critiques ?
- Le délai est-il décomposé en fabrication / transport / douane ?
- Le stock de sécurité est-il calculé sur la consommation et la variabilité ?
- Le point de commande est-il à jour ?
- La performance des fournisseurs est-elle mesurée régulièrement ?
- Le jeu de documents a-t-il été standardisé ?

> Le délai ne se réduit pas par une décision unique, mais en pilotant ensemble trois durées mesurées.`,
  },
  en: {
    title: "Cutting lead time on a critical part",
    excerpt:
      "Lead time is made of three durations, and shortening one does not cut the total. Measurement, a correctly sized safety stock and early warning: how to organise the flow.",
    body: `A part's lead time is made of three durations: manufacturing at the supplier, transport and customs. Shortening only one does not cut the total as much as expected. Improvement therefore does not start with a single move, but with the three handled together.

## Measure first

Record actual lead times over the last twelve months for each critical reference. Plan the **worst case**, not the average: a plan built on the average falls short as soon as variation is high.

Three questions while measuring:

- How many days between the order and the moment the part is usable?
- Which share goes to manufacturing, transport and customs?
- At which stage and for which reason does the delay grow most?

## Handle the three durations separately

**Manufacturing lead time.** The supplier's schedule, material sourcing and quality control determine it. The gain comes from planning the order ahead and from a complete technical dossier: an incomplete dossier produces delay every time.

**Transport lead time.** Mode and route determine it. Speed is not always necessary: on a non-urgent shipment, a longer but predictable route beats a short but variable one.

**Customs lead time.** This is the stage that shortens most through a complete and consistent document. A missing document produces a wait independent of transport.

## Safety stock is insurance, not a cost

Safety stock is calculated from the rate of consumption and the variability of the lead time. Too much stock ties up capital, too little stops production. The right level minimises the sum of both risks — and that level is set by consumption and lead-time records, not by an estimate.

Who carries the stock is also a decision: at your site, at the supplier, or on consignment. Each model spreads the risk differently.

## Early warning

A simple threshold — an alert when stock approaches the reorder point — removes most urgent requests. Two conditions for it to serve: the threshold must be set on current consumption, and the person who receives the alert must know what to do.

## Measure the supplier

Lead time alone does not show a supplier's performance. Look at these together:

- Adherence to the promised date.
- The state of the delivered part in the quality records.
- The time taken to answer questions.

Kept regularly, those three data make the conversation with a supplier rest on records, not on an impression.

## Checklist

- Are the actual lead times of the last twelve months recorded for critical references?
- Is the lead time broken down into manufacturing / transport / customs?
- Is the safety stock calculated on consumption and variability?
- Is the reorder point up to date?
- Is supplier performance measured regularly?
- Has the document set been standardised?

> Lead time is not cut by a single decision, but by steering three measured durations together.`,
  },
  ar: {
    title: "كيف تُقصَّر مدة التسليم للقطعة الحرجة؟",
    excerpt:
      "تتكوّن مدة التسليم من ثلاث مدد، وتقصير واحدة لا يقلل الإجمالي. القياس، ومخزون الأمان المحسوب صحيحًا، والإنذار المبكر: كيف يُنظَّم التدفق.",
    body: `تتكوّن مدة تسليم القطعة من ثلاث مدد: التصنيع لدى المورّد، والنقل، والتخليص الجمركي. وتقصير واحدة فقط لا يقلل الإجمالي كما هو متوقع. لذلك لا يبدأ التحسين بخطوة واحدة، بل بمعالجة المدد الثلاث معًا.

## القياس أولًا

سجّل مدد التسليم الفعلية خلال آخر اثني عشر شهرًا لكل مرجع حرج. ويُخطَّط لـ**أسوأ الحالات** لا للمتوسط: فالخطة المبنية على المتوسط تقصر حين يكون التذبذب كبيرًا.

وثلاثة أسئلة أثناء القياس:

- كم يومًا بين الطلب واللحظة التي تصبح فيها القطعة قابلة للاستخدام؟
- أي حصة تعود للتصنيع، وأيها للنقل، وأيها للتخليص؟
- في أي مرحلة ولأي سبب تطول المدة أكثر؟

## معالجة المدد الثلاث منفصلة

**مدة التصنيع.** يحددها جدول المورّد وتوريد المادة ومراقبة الجودة. والمكسب يأتي من التخطيط المسبق للطلب ومن ملف فني كامل؛ فالملف الناقص يُنتج وقتًا إضافيًا في كل مرة.

**مدة النقل.** يحددها نمط النقل والمسار. والسرعة ليست ضرورية دائمًا: في شحنة غير عاجلة، مسار أطول لكنه متوقع أفضل من مسار قصير لكنه متغيّر.

**مدة التخليص الجمركي.** هذه المرحلة هي التي تُقصَّر أكثر بمستند كامل ومتسق. فالمستند الناقص يُنتج انتظارًا مستقلًا عن النقل.

## مخزون الأمان تأمين لا كلفة

يُحسب مخزون الأمان بحسب سرعة الاستهلاك وتغيّر مدة التسليم. فالمخزون الزائد يجمّد رأس المال، والقليل يوقف الإنتاج. والمستوى الصحيح يقلّل مجموع الخطرين — ويُحدَّد هذا المستوى بسجلات الاستهلاك والمدة، لا بالتقدير.

ومن يحمل المخزون قرار آخر: عندكم، أم عند المورّد، أم أمانة. وكل نموذج يوزّع الخطر بشكل مختلف.

## الإنذار المبكر

حدّ بسيط — تنبيه عندما يقترب المخزون من نقطة الطلب — يُلغي معظم الطلبات العاجلة. ولينفع التنبيه يلزم أمران: أن يُحدَّد الحد بحسب الاستهلاك الحالي، وأن يعرف من يستلم التنبيه ما يجب فعله.

## قياس المورّد

المدة وحدها لا تُظهر أداء المورّد. ويُنظر إلى هذه معًا:

- الالتزام بالتاريخ الموعود.
- حالة القطعة المسلَّمة في سجلات الجودة.
- مدة الرد على الأسئلة.

وهذه البيانات الثلاث، إذا حُفظت بانتظام، تجعل الحديث مع المورّد يقوم على السجلات لا على الانطباع.

## قائمة تحقق

- هل مدد التسليم الفعلية للأشهر الاثني عشر الأخيرة مسجلة للمراجع الحرجة؟
- هل المدة مقسّمة إلى تصنيع / نقل / تخليص؟
- هل مخزون الأمان محسوب على الاستهلاك والتغيّر؟
- هل نقطة إعادة الطلب محدَّثة؟
- هل أداء المورّد يُقاس بانتظام؟
- هل حزمة المستندات موحَّدة؟

> المدة لا تُقصَّر بقرار واحد، بل بإدارة ثلاث مدد مقيسة معًا.`,
  },
  ru: {
    title: "Как сократить срок поставки критичной детали",
    excerpt:
      "Срок поставки складывается из трёх отрезков, и сокращение одного не уменьшает итог. Измерение, правильно рассчитанный страховой запас и раннее предупреждение: как выстроить поток.",
    body: `Срок поставки детали складывается из трёх отрезков: изготовление у поставщика, перевозка и таможня. Сокращение только одного не уменьшает итог так, как ожидается. Поэтому улучшение начинается не с одного шага, а с совместной работы с тремя.

## Сначала измерить

Фиксируйте фактические сроки за последние двенадцать месяцев по каждому критическому обозначению. Планируют **худший случай**, а не среднее: план, построенный на среднем, перестаёт работать, как только разброс велик.

Три вопроса при измерении:

- Сколько дней между заказом и моментом, когда деталь пригодна к использованию?
- Какая доля приходится на изготовление, перевозку и таможню?
- На каком этапе и по какой причине срок растёт больше всего?

## Три отрезка разбирать отдельно

**Срок изготовления.** Его определяют график поставщика, закупка материала и контроль качества. Выигрыш даёт заблаговременное планирование заказа и полное техническое дело: неполное дело каждый раз производит задержку.

**Срок перевозки.** Его определяют вид транспорта и маршрут. Скорость нужна не всегда: на несрочной отправке более длинный, но предсказуемый маршрут лучше короткого, но изменчивого.

**Срок таможни.** Это этап, который сокращается сильнее всего за счёт полного и согласованного документа. Отсутствующий документ создаёт ожидание, не зависящее от перевозки.

## Страховой запас — страхование, а не затраты

Страховой запас рассчитывают по скорости потребления и изменчивости срока. Избыток запаса связывает капитал, недостаток останавливает производство. Правильный уровень минимизирует сумму обоих рисков — и этот уровень задаётся записями потребления и сроков, а не прикидкой.

Кто держит запас — тоже решение: у вас, у поставщика или на консигнации. Каждая модель распределяет риск по-своему.

## Раннее предупреждение

Простой порог — оповещение, когда запас приближается к точке заказа, — снимает большинство срочных заявок. Чтобы он служил, нужны два условия: порог задан по текущему потреблению, а получивший оповещение знает, что делать.

## Измерять поставщика

Один срок не показывает работу поставщика. Смотреть вместе:

- Соблюдение обещанной даты.
- Состояние поставленной детали в записях качества.
- Время ответа на вопросы.

Если эти три данные ведутся регулярно, разговор с поставщиком опирается на записи, а не на впечатление.

## Контрольный список

- Записаны ли фактические сроки за двенадцать месяцев по критическим обозначениям?
- Разложен ли срок на изготовление / перевозку / таможню?
- Рассчитан ли страховой запас по потреблению и изменчивости?
- Актуальна ли точка повторного заказа?
- Измеряется ли работа поставщика регулярно?
- Стандартизирован ли набор документов?

> Срок сокращают не одним решением, а совместным управлением тремя измеренными отрезками.`,
  },
  uk: {
    title: "Як скоротити строк постачання критичної деталі",
    excerpt:
      "Строк постачання складається з трьох відрізків, і скорочення одного не зменшує підсумок. Вимірювання, правильно розрахований страховий запас і раннє попередження: як вибудувати потік.",
    body: `Строк постачання деталі складається з трьох відрізків: виготовлення у постачальника, перевезення й митниця. Скорочення лише одного не зменшує підсумок так, як очікується. Тому покращення починається не з одного кроку, а зі спільної роботи з трьома.

## Спершу виміряти

Фіксуйте фактичні строки за останні дванадцять місяців за кожним критичним позначенням. Планують **найгірший випадок**, а не середнє: план, побудований на середньому, перестає працювати, щойно розкид великий.

Три запитання під час вимірювання:

- Скільки днів між замовленням і моментом, коли деталь придатна до використання?
- Яка частка припадає на виготовлення, перевезення й митницю?
- На якому етапі і з якої причини строк зростає найбільше?

## Три відрізки розбирати окремо

**Строк виготовлення.** Його визначають графік постачальника, закупівля матеріалу й контроль якості. Виграш дає завчасне планування замовлення і повна технічна справа: неповна справа щоразу створює затримку.

**Строк перевезення.** Його визначають вид транспорту й маршрут. Швидкість потрібна не завжди: на несрочному відправленні довший, але передбачуваний маршрут кращий за короткий, але мінливий.

**Строк митниці.** Це етап, який скорочується найбільше завдяки повному й узгодженому документу. Відсутній документ створює очікування, незалежне від перевезення.

## Страховий запас — страхування, а не витрати

Страховий запас розраховують за швидкістю споживання й мінливістю строку. Надлишок запасу зв'язує капітал, брак зупиняє виробництво. Правильний рівень мінімізує суму обох ризиків — і цей рівень задають записи споживання й строків, а не прикидка.

Хто тримає запас — теж рішення: у вас, у постачальника або на консигнації. Кожна модель розподіляє ризик по-своєму.

## Раннє попередження

Простий поріг — оповіщення, коли запас наближається до точки замовлення, — знімає більшість срочних заявок. Щоб він служив, потрібні дві умови: поріг заданий за поточним споживанням, а той, хто отримав оповіщення, знає, що робити.

## Вимірювати постачальника

Один строк не показує роботу постачальника. Дивитися разом:

- Дотримання обіцяної дати.
- Стан поставленої деталі в записах якості.
- Час відповіді на запитання.

Якщо ці три дані ведуть регулярно, розмова з постачальником спирається на записи, а не на враження.

## Контрольний список

- Чи записані фактичні строки за дванадцять місяців за критичними позначеннями?
- Чи розкладено строк на виготовлення / перевезення / митницю?
- Чи розраховано страховий запас за споживанням і мінливістю?
- Чи актуальна точка повторного замовлення?
- Чи вимірюють роботу постачальника регулярно?
- Чи стандартизовано набір документів?

> Строк скорочують не одним рішенням, а спільним керуванням трьома виміряними відрізками.`,
  },
} as const;

async function main() {
  const [row] = await db.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, SLUG)).limit(1);
  if (!row) {
    console.error("Article introuvable :", SLUG);
    process.exit(1);
  }
  await db
    .update(blogPosts)
    .set({
      titleTr: CONTENT.tr.title,
      titleFr: CONTENT.fr.title,
      titleEn: CONTENT.en.title,
      titleAr: CONTENT.ar.title,
      titleRu: CONTENT.ru.title,
      titleUk: CONTENT.uk.title,
      excerptTr: CONTENT.tr.excerpt,
      excerptFr: CONTENT.fr.excerpt,
      excerptEn: CONTENT.en.excerpt,
      excerptAr: CONTENT.ar.excerpt,
      excerptRu: CONTENT.ru.excerpt,
      excerptUk: CONTENT.uk.excerpt,
      bodyTr: CONTENT.tr.body,
      bodyFr: CONTENT.fr.body,
      bodyEn: CONTENT.en.body,
      bodyAr: CONTENT.ar.body,
      bodyRu: CONTENT.ru.body,
      bodyUk: CONTENT.uk.body,
      seoTitleTr: CONTENT.tr.title,
      seoTitleFr: CONTENT.fr.title,
      seoTitleEn: CONTENT.en.title,
      seoTitleAr: CONTENT.ar.title,
      seoTitleRu: CONTENT.ru.title,
      seoTitleUk: CONTENT.uk.title,
      seoDescTr: CONTENT.tr.excerpt,
      seoDescFr: CONTENT.fr.excerpt,
      seoDescEn: CONTENT.en.excerpt,
      seoDescAr: CONTENT.ar.excerpt,
      seoDescRu: CONTENT.ru.excerpt,
      seoDescUk: CONTENT.uk.excerpt,
      readingMinutes: 6,
      updatedAt: new Date(),
    })
    .where(eq(blogPosts.id, row.id));
  console.log("enrichi :", SLUG, "| 6 langues | 6 min");
  process.exit(0);
}

main().catch((e) => {
  console.error("Échec :", e instanceof Error ? e.message : e);
  process.exit(1);
});
