/**
 * Série « Réglementation et normes » — trois articles, chacun dans les six langues.
 *
 *   1. `yedek-parca-uygunluk-belgesi`   — quels documents accompagner une pièce
 *      de rechange, et ce que chacun atteste.
 *   2. `ithalatta-gumruk-ve-belge-kontrolu` — préparer un dossier d'importation
 *      et éviter les blocages documentaires.
 *   3. `muadil-parca-ne-zaman-uygun`    — quand une pièce équivalente est
 *      acceptable, et à quelles conditions elle cesse de l'être.
 *
 * Règle de rédaction : aucune norme, aucun texte de loi et aucun taux de douane
 * inventés. Le texte nomme les catégories de documents et de normes, et renvoie
 * systématiquement au cahier des charges du client et à la réglementation en
 * vigueur pour les valeurs et les obligations exactes.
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
  // ── 1. Documents d'une pièce de rechange ──────────────────────────────────
  {
    slug: "yedek-parca-uygunluk-belgesi",
    category: "mevzuat",
    cover: "/images/components.jpg",
    tags: "belge, uygunluk, standart, kalite",
    readingMinutes: 6,
    tr: {
      title: "Yedek parçayla hangi belgeler gelir, her belge neyi gösterir",
      excerpt:
        "Aynı kutuda gelen üç belge birbirinin yerine geçmez. Hangisinin neyi gösterdiğini ve hangi durumda hangisinin istendiğini ayırıyoruz.",
      body: `Bir parça teslim edildiğinde kutuyla birlikte gelen belgeler çoğu zaman tek bir dosya gibi görülür. Oysa her belge farklı bir soruya cevap verir. Hangi sorunun hangi belgeyle cevaplandığını bilmek, eksik evrakla karşılaşmayı önler.

## Önce soruyu netleştirin

Belge talebi, cevaplanacak soruya göre değişir:

- « Bu parça neyden yapıldı? » → malzeme belgesi.
- « Bu parça ölçülerine uygun mu? » → ölçü raporu.
- « Bu parça onaylanmış bir süreçle mi üretildi? » → süreç ve kalite kayıtları.
- « Bu parça hangi siparişe ve hangi müşteriye ait? » → sevk ve sipariş belgeleri.

Tek bir « uygunluk belgesi » bu dört sorunun hepsini cevaplamaz.

## Belge aileleri

**1. Malzeme ve süreç belgeleri.** Malzeme sertifikası, ısıl işlem raporu, yüzey işlem kaydı. Malzemenin ve uygulanan süreçlerin standarda uygunluğunu gösterir.

**2. Muayene ve test belgeleri.** Ölçü raporu, tahribatsız muayene raporu, basınç veya fonksiyon testi kaydı. Parçanın belirtilen özellikleri karşıladığını gösterir.

**3. Kalite sistemi belgeleri.** Kalite yönetim sistemi sertifikası, kapsam beyanı. Kuruluşun süreçlerinin belirli bir standarda göre yönetildiğini gösterir — tek bir parçayı değil.

**4. Ticari ve lojistik belgeler.** Fatura, çeki listesi, menşe belgesi, taşıma belgesi. Parçanın kimliğini, kime gittiğini ve nereden geldiğini gösterir.

Bu dört aile birlikte tam bir dosya oluşturur. Biri eksikse, eksik olan soru cevapsız kalır.

## Kalite sistemi sertifikası neyi göstermez

Sık karıştırılan nokta şudur: bir kalite yönetim sistemi sertifikası, **kuruluşun süreçlerinin** belirli bir standarda göre yürütüldüğünü gösterir. Belirli bir parçanın ölçülerine uyduğunu veya belirli bir malzemeden yapıldığını göstermez. Bu yüzden sertifika tek başına gönderilmez; parçaya ait kayıtlarla birlikte anlam kazanır.

Aynı şekilde, sertifikanın **kapsamı** okunmalıdır: hangi faaliyetler, hangi ürün grupları ve hangi lokasyonlar kapsam içinde. Kapsam dışı bir ürün için sertifika sunmak, belge sunmak değil, belge karıştırmaktır.

## Dosyayı tamamlayan ayrıntılar

- **Parça numarası ve lot numarası** her belgede aynı olmalı.
- **Revizyon numarası**: teknik resim ve rapor aynı revizyona atıf yapmalı.
- **Tarih ve imza**: belgeyi kimin, ne zaman düzenlediği okunabilir olmalı.
- **Dil**: müşteri sözleşmesi belirli bir dil istiyorsa, çeviri de dosyaya girer.

## Son adım

Belgeleri sipariş dosyasına eklerken tek bir soru sorun: « bu dosya, parça hakkında sorulacak bir soruyu üretimi tekrar etmeden cevaplayabilir mi? » Cevap evet ise, dosya tamamdır.

> Belge, sorulan soruya cevap verdiği ölçüde değerlidir; çokluğu değil, uygunluğu önemlidir.`,
    },
    fr: {
      title: "Quels documents accompagnent une pièce de rechange, et ce que chacun atteste",
      excerpt:
        "Trois documents livrés dans le même carton ne se remplacent pas l’un l’autre. Nous séparons ce que chacun atteste et dans quel cas il est demandé.",
      body: `À la livraison d’une pièce, les documents qui accompagnent le carton ressemblent souvent à un seul dossier. Or chaque document répond à une question différente. Savoir quelle question appelle quel document évite d’arriver à un dossier incomplet.

## D’abord, nommer la question

La demande de document dépend de la question à laquelle il faut répondre :

- « En quoi cette pièce est-elle faite ? » → le document matière.
- « Cette pièce respecte-t-elle ses dimensions ? » → le rapport de mesure.
- « Cette pièce a-t-elle été produite selon un processus maîtrisé ? » → les enregistrements de processus et de qualité.
- « À quelle commande et à quel client appartient cette pièce ? » → les documents d’expédition et de commande.

Un unique « certificat de conformité » ne répond pas à ces quatre questions.

## Les familles de documents

**1. Documents matière et processus.** Certificat matière, rapport de traitement thermique, fiche de traitement de surface. Ils attestent la conformité de la matière et des processus appliqués à la norme.

**2. Documents d’inspection et d’essai.** Rapport de mesure, rapport de contrôle non destructif, procès-verbal d’essai de pression ou de fonctionnement. Ils attestent que la pièce satisfait les caractéristiques demandées.

**3. Documents de système qualité.** Certificat de système de management de la qualité, déclaration de périmètre. Ils attestent que les processus de l’organisme sont gérés selon une norme donnée — pas une pièce en particulier.

**4. Documents commerciaux et logistiques.** Facture, liste de colisage, certificat d’origine, document de transport. Ils attestent l’identité de la pièce, sa destination et sa provenance.

Ces quatre familles forment ensemble un dossier complet. Si l’une manque, la question qu’elle portait reste sans réponse.

## Ce qu’un certificat de système qualité n’atteste pas

Le point souvent confondu : un certificat de système de management de la qualité atteste que **les processus de l’organisme** sont conduits selon une norme donnée. Il n’atteste pas qu’une pièce précise respecte ses dimensions, ni qu’elle est faite d’une matière précise. C’est pourquoi il ne s’envoie pas seul : il prend son sens avec les enregistrements propres à la pièce.

De la même manière, il faut lire le **périmètre** du certificat : quelles activités, quels groupes de produits et quels sites sont couverts. Présenter un certificat pour un produit hors périmètre, ce n’est pas fournir un document, c’est mélanger les documents.

## Les détails qui complètent le dossier

- **Numéro de pièce et numéro de lot** identiques sur chaque document.
- **Numéro de révision** : le plan technique et le rapport doivent citer la même révision.
- **Date et signature** : on doit pouvoir lire qui a établi le document et quand.
- **Langue** : si le contrat client impose une langue, la traduction fait partie du dossier.

## Le dernier contrôle

En ajoutant les documents au dossier de commande, posez une seule question : « ce dossier peut-il répondre à une question sur la pièce sans relancer la production ? » Si la réponse est oui, le dossier est complet.

> Un document vaut par la question à laquelle il répond ; son abondance compte moins que sa pertinence.`,
    },
    en: {
      title: "Which documents come with a spare part, and what each one attests",
      excerpt:
        "Three documents in the same carton do not replace one another. We separate what each attests and when it is asked for.",
      body: `When a part is delivered, the documents in the carton often look like one file. Yet each document answers a different question. Knowing which question calls for which document avoids arriving with an incomplete dossier.

## First, name the question

The document request depends on the question that has to be answered:

- "What is this part made from?" → the material document.
- "Does this part meet its dimensions?" → the measurement report.
- "Was this part produced under a controlled process?" → process and quality records.
- "Which order and which customer does this part belong to?" → shipping and order documents.

A single "certificate of conformity" does not answer those four questions.

## The document families

**1. Material and process documents.** Material certificate, heat treatment report, surface treatment record. They attest the conformity of the material and of the applied processes to the standard.

**2. Inspection and test documents.** Measurement report, non-destructive testing report, pressure or function test record. They attest that the part meets the required characteristics.

**3. Quality system documents.** Quality management system certificate, scope statement. They attest that the organisation's processes are managed to a given standard — not one particular part.

**4. Commercial and logistics documents.** Invoice, packing list, certificate of origin, transport document. They attest the part's identity, where it went and where it came from.

Together those four families make a complete dossier. If one is missing, the question it carried stays unanswered.

## What a quality system certificate does not attest

The often-confused point: a quality management system certificate attests that **the organisation's processes** are run to a given standard. It does not attest that a specific part meets its dimensions, nor that it is made of a specific material. That is why it is never sent alone: it gains meaning with the records specific to the part.

In the same way, the certificate's **scope** must be read: which activities, which product groups and which sites are covered. Presenting a certificate for a product outside its scope is not providing a document, it is mixing documents up.

## The details that complete the dossier

- **Part number and lot number** identical on every document.
- **Revision number**: the technical drawing and the report must cite the same revision.
- **Date and signature**: one must be able to read who issued the document and when.
- **Language**: if the customer contract imposes one, the translation is part of the dossier.

## The final check

When adding documents to the order file, ask one question: "can this file answer a question about the part without restarting production?" If the answer is yes, the dossier is complete.

> A document is worth the question it answers; its abundance matters less than its relevance.`,
    },
    ar: {
      title: "أي مستندات ترافق قطعة الغيار، وماذا يُثبت كل منها",
      excerpt:
        "ثلاثة مستندات في الصندوق نفسه لا تحل إحداها محل الأخرى. نفصل ما يُثبته كل منها ومتى يُطلب.",
      body: `عند تسليم قطعة، تبدو المستندات المرافقة للصندوق كملف واحد. لكن كل مستند يجيب عن سؤال مختلف. ومعرفة أي سؤال يتطلب أي مستند تمنع الوصول بملف ناقص.

## أولًا: سمِّ السؤال

يعتمد طلب المستند على السؤال الذي يجب الإجابة عنه:

- «من أي مادة صُنعت هذه القطعة؟» ← مستند المادة.
- «هل تطابق هذه القطعة أبعادها؟» ← تقرير القياس.
- «هل أُنتجت هذه القطعة بعملية مضبوطة؟» ← سجلات العملية والجودة.
- «إلى أي طلب وأي عميل تعود هذه القطعة؟» ← مستندات الشحن والطلب.

وشهادة مطابقة واحدة لا تجيب عن هذه الأسئلة الأربعة.

## عائلات المستندات

**1. مستندات المادة والعملية.** شهادة المادة، وتقرير المعالجة الحرارية، وسجل معالجة السطح. وتُثبت مطابقة المادة والعمليات المطبقة للمعيار.

**2. مستندات الفحص والاختبار.** تقرير القياس، وتقرير الفحص غير الإتلافي، وسجل اختبار الضغط أو التشغيل. وتُثبت أن القطعة تحقق الخصائص المطلوبة.

**3. مستندات نظام الجودة.** شهادة نظام إدارة الجودة، وبيان النطاق. وتُثبت أن عمليات المؤسسة تُدار وفق معيار معين — لا قطعة بعينها.

**4. المستندات التجارية واللوجستية.** الفاتورة، وقائمة التعبئة، وشهادة المنشأ، ومستند النقل. وتُثبت هوية القطعة ووجهتها ومصدرها.

وهذه العائلات الأربع تصنع معًا ملفًا كاملًا. وإن غابت إحداها بقي سؤالها بلا جواب.

## ما لا تُثبته شهادة نظام الجودة

النقطة التي يُخطئ فيها كثيرون: شهادة نظام إدارة الجودة تُثبت أن **عمليات المؤسسة** تُدار وفق معيار معين. ولا تُثبت أن قطعة محددة تطابق أبعادها، ولا أنها من مادة محددة. ولذلك لا تُرسل وحدها؛ بل تأخذ معناها مع السجلات الخاصة بالقطعة.

وبالمثل يجب قراءة **نطاق** الشهادة: أي الأنشطة وأي مجموعات المنتجات وأي المواقع مشمولة. وتقديم شهادة لمنتج خارج نطاقها ليس تقديم مستند، بل خلط للمستندات.

## تفاصيل تُكمل الملف

- **رقم القطعة ورقم الدفعة** متطابقان في كل مستند.
- **رقم المراجعة**: يجب أن يشير الرسم الفني والتقرير إلى المراجعة نفسها.
- **التاريخ والتوقيع**: يجب أن يُقرأ من أصدر المستند ومتى.
- **اللغة**: إذا فرض عقد العميل لغة معينة، فالترجمة جزء من الملف.

## الفحص الأخير

عند إضافة المستندات إلى ملف الطلب، اطرح سؤالًا واحدًا: «هل يمكن لهذا الملف أن يجيب عن سؤال بشأن القطعة دون إعادة الإنتاج؟» فإن كان الجواب نعم، فالملف كامل.

> المستند قيمته في السؤال الذي يجيب عنه؛ وليس كثرته بل ملاءمته هي المهمة.`,
    },
    ru: {
      title: "Какие документы идут с запасной деталью и что каждый подтверждает",
      excerpt:
        "Три документа в одной коробке не заменяют друг друга. Разделяем, что подтверждает каждый и когда его запрашивают.",
      body: `При поставке детали документы в коробке часто выглядят как одно дело. Но каждый документ отвечает на свой вопрос. Понимание, какой вопрос требует какого документа, не даёт прийти с неполным комплектом.

## Сначала назовите вопрос

Запрос документа зависит от вопроса, на который нужно ответить:

- «Из чего сделана эта деталь?» → документ на материал.
- «Соответствует ли деталь своим размерам?» → протокол измерений.
- «Изготовлена ли деталь по управляемому процессу?» → записи процесса и качества.
- «К какому заказу и какому заказчику относится деталь?» → отгрузочные и заказные документы.

Один «сертификат соответствия» не отвечает на эти четыре вопроса.

## Семейства документов

**1. Документы материала и процесса.** Сертификат на материал, протокол термической обработки, запись обработки поверхности. Подтверждают соответствие материала и применённых процессов стандарту.

**2. Документы контроля и испытаний.** Протокол измерений, протокол неразрушающего контроля, запись испытания давлением или функционированием. Подтверждают, что деталь отвечает требуемым характеристикам.

**3. Документы системы качества.** Сертификат системы менеджмента качества, заявление об области. Подтверждают, что **процессы организации** ведутся по заданному стандарту, а не конкретная деталь.

**4. Коммерческие и логистические документы.** Счёт, упаковочный лист, сертификат происхождения, транспортный документ. Подтверждают идентичность детали, куда она ушла и откуда пришла.

Вместе эти четыре семейства составляют полный комплект. Если одного нет, его вопрос остаётся без ответа.

## Чего не подтверждает сертификат системы качества

Часто путаемый момент: сертификат системы менеджмента качества подтверждает, что **процессы организации** ведутся по заданному стандарту. Он не подтверждает, что конкретная деталь отвечает своим размерам, и не подтверждает, что она из конкретного материала. Поэтому его не отправляют один: он обретает смысл вместе с записями по детали.

Так же нужно читать **область** сертификата: какие виды деятельности, группы продукции и площадки охвачены. Предъявлять сертификат на продукцию вне его области — не значит предоставить документ, а значит перепутать документы.

## Детали, которые дополняют комплект

- **Номер детали и номер партии** одинаковые в каждом документе.
- **Номер редакции**: чертёж и протокол должны ссылаться на одну редакцию.
- **Дата и подпись**: должно быть читаемо, кто и когда выпустил документ.
- **Язык**: если договор требует определённый язык, перевод входит в комплект.

## Последняя проверка

Добавляя документы в дело заказа, задайте один вопрос: «может ли это дело ответить на вопрос о детали, не запуская производство заново?» Если да, комплект полный.

> Документ ценен вопросом, на который отвечает; важна не его многочисленность, а уместность.`,
    },
    uk: {
      title: "Які документи йдуть із запасной деталлю і що кожен засвідчує",
      excerpt:
        "Три документи в одній коробці не замінюють один одного. Розділяємо, що засвідчує кожен і коли його запитують.",
      body: `Під час постачання деталі документи в коробці часто виглядають як одна справа. Але кожен документ відповідає на своє запитання. Розуміння, яке запитання потребує якого документа, не дає прийти з неповним комплектом.

## Спершу назвіть запитання

Запит документа залежить від запитання, на яке треба відповісти:

- «З чого зроблена ця деталь?» → документ на матеріал.
- «Чи відповідає деталь своїм розмірам?» → протокол вимірювань.
- «Чи виготовлена деталь за керованим процесом?» → записи процесу й якості.
- «До якого замовлення й якого замовника належить деталь?» → відвантажувальні й замовні документи.

Один «сертифікат відповідності» не відповідає на ці чотири запитання.

## Родини документів

**1. Документи матеріалу й процесу.** Сертифікат на матеріал, протокол термічної обробки, запис обробки поверхні. Засвідчують відповідність матеріалу й застосованих процесів стандарту.

**2. Документи контролю та випробувань.** Протокол вимірювань, протокол неруйнівного контролю, запис випробування тиском або функціонуванням. Засвідчують, що деталь відповідає потрібним характеристикам.

**3. Документи системи якості.** Сертифікат системи управління якістю, заява про область. Засвідчують, що **процеси організації** ведуться за заданим стандартом, а не конкретна деталь.

**4. Комерційні та логістичні документи.** Рахунок, пакувальний лист, сертифікат походження, транспортний документ. Засвідчують ідентичність деталі, куди вона пішла і звідки прийшла.

Разом ці чотири родини складають повний комплект. Якщо однієї немає, її запитання лишається без відповіді.

## Чого не засвідчує сертифікат системи якості

Часто плутаний момент: сертифікат системи управління якістю засвідчує, що **процеси організації** ведуться за заданим стандартом. Він не засвідчує, що конкретна деталь відповідає своїм розмірам, і не засвідчує, що вона з конкретного матеріалу. Тому його не надсилають окремо: він набуває сенсу разом із записами щодо деталі.

Так само треба читати **область** сертифіката: які види діяльності, групи продукції та майданчики охоплено. Подавати сертифікат на продукцію поза його областю — не означає надати документ, а означає переплутати документи.

## Деталі, що доповнюють комплект

- **Номер деталі й номер партії** однакові в кожному документі.
- **Номер редакції**: креслення й протокол мають посилатися на ту саму редакцію.
- **Дата й підпис**: має бути читабельно, хто і коли випустив документ.
- **Мова**: якщо договір вимагає певну мову, переклад входить до комплекту.

## Остання перевірка

Додаючи документи до справи замовлення, поставте одне запитання: «чи може ця справа відповісти на запитання про деталь, не запускаючи виробництво заново?» Якщо так, комплект повний.

> Документ цінний запитанням, на яке відповідає; важлива не його численність, а доречність.`,
    },
  },
  // ── 2. Dossier d'importation ──────────────────────────────────────────────
  {
    slug: "ithalatta-gumruk-ve-belge-kontrolu",
    category: "mevzuat",
    cover: "/images/truck-m939.jpg",
    tags: "ithalat, gümrük, belge, lojistik",
    readingMinutes: 5,
    tr: {
      title: "İthalatta belge kontrolü: gümrükte gecikmeyi önleyen dosya",
      excerpt:
        "Gümrükte bekleme çoğu zaman taşımadan değil, eksik veya tutarsız belgeden kaynaklanır. Sevkiyattan önce tamamlanması gereken dosyayı sıralıyoruz.",
      body: `Yurt dışından gelen bir parçanın toplam süresinin önemli bir kısmı gümrük aşamasında geçer. Bu sürenin uzamasının en yaygın nedeni taşıma değil, belgedir. Belge kontrolü sevkiyattan önce yapıldığında, bekleme süresi öngörülebilir hale gelir.

## Önce süreci anlayın

İthalat, birbirini izleyen adımlardan oluşur: sipariş, üretim, sevkiyat, taşıma, gümrük işlemleri, teslim. Her adımın kendi belgesi vardır ve bir adımın belgesi eksikse sonraki adım durur. Bu yüzden belge kontrolü tek bir adımda değil, **her adımda** yapılır.

## Dört belge grubu

**1. Ticari belgeler.** Fatura, çeki listesi, satış sözleşmesi veya sipariş onayı. Parçanın ne olduğunu, kime ait olduğunu ve hangi bedelle alındığını gösterir.

**2. Menşe ve dolaşım belgeleri.** Eşyanın nerede üretildiğini gösteren belgeler. Menşe, gümrük vergisi ve tercihli rejim açısından belirleyicidir; bu yüzden ayrı ve dikkatle kontrol edilir.

**3. Taşıma belgeleri.** Hava, deniz veya kara taşıma belgesi. Taşıyıcı, güzergâh ve teslim noktası bilgilerini taşır.

**4. Teknik ve düzenleyici belgeler.** Ürünün tabi olduğu mevzuata göre istenen belgeler: malzeme sertifikası, test raporu, uygunluk beyanı, izin veya lisans. Bu grup ülkeye ve ürün grubuna göre değişir; bu yüzden her sevkiyattan önce güncel gereklilikler kontrol edilir.

## Tutarlılık: en sık gecikme nedeni

Belgelerin tek tek doğru olması yetmez; birbirleriyle **tutarlı** olmaları gerekir. En sık karşılaşılan tutarsızlıklar:

- Faturadaki parça tanımı ile çeki listesindeki tanımın farklı olması.
- Miktarların fatura, çeki listesi ve taşıma belgesi arasında uyuşmaması.
- Ağırlık ve hacim bilgilerinin taşıma belgesiyle farklı olması.
- Menşe belgesindeki üretici bilgisi ile faturadaki satıcı bilgisinin karışması.
- Teknik belgede bir revizyon numarası varken, faturada başka bir tanımın kullanılması.

Bu farkların her biri, gümrük aşamasında açıklama talebi üretir; her talep zaman ekler.

## Sevkiyattan önce kontrol listesi

- Ticari belgeler tamam ve birbiriyle tutarlı mı?
- Menşe belgesi var mı, üzerindeki bilgiler faturayla uyumlu mu?
- Taşıma belgesi düzenlendi mi, teslim noktası doğru mu?
- Ürün grubuna özgü izin veya uygunluk belgesi tamam mı?
- Parça numarası ve lot numarası belgelerde tutarlı mı?
- Düzenleme tarihleri ve imzalar okunabilir mi?

## Kendi tarafınızda yapabileceğiniz üç şey

1. **Belge paketini standart hale getirin.** Her sevkiyat için aynı sırayla aynı belgeleri isteyin.
2. **Tek bir sorumlu belirleyin.** Belgelerin bütünlüğünü kontrol eden tek bir kişi, dağınık kontrolü ortadan kaldırır.
3. **Revizyon takibi yapın.** Ürün tanımı değiştiyse, belgeler de değişmelidir.

> Gümrükte en pahalı belge, olmayan belgedir; ikinci en pahalısı ise birbiriyle uyuşmayan belgedir.`,
    },
    fr: {
      title: "Contrôle documentaire à l’importation : le dossier qui évite l’attente en douane",
      excerpt:
        "L’attente en douane vient rarement du transport et souvent d’un document manquant ou incohérent. Voici le dossier à compléter avant l’expédition.",
      body: `Une part importante du délai total d’une pièce venue de l’étranger se passe à l’étape douanière. La cause la plus fréquente de prolongation n’est pas le transport, mais le document. Fait avant l’expédition, le contrôle documentaire rend le délai prévisible.

## Comprendre le processus d’abord

Une importation est une suite d’étapes : commande, production, expédition, transport, formalités douanières, livraison. Chaque étape a son document, et si celui d’une étape manque, l’étape suivante s’arrête. Le contrôle documentaire ne se fait donc pas en un point, mais **à chaque étape**.

## Les quatre groupes de documents

**1. Documents commerciaux.** Facture, liste de colisage, contrat de vente ou confirmation de commande. Ils disent ce qu’est la pièce, à qui elle appartient et à quel prix elle a été achetée.

**2. Documents d’origine et de circulation.** Les documents qui indiquent où la marchandise a été produite. L’origine est déterminante pour les droits de douane et les régimes préférentiels ; elle se contrôle donc à part et avec attention.

**3. Documents de transport.** Document aérien, maritime ou routier. Il porte le transporteur, l’itinéraire et le point de livraison.

**4. Documents techniques et réglementaires.** Les documents exigés par la réglementation applicable au produit : certificat matière, rapport d’essai, déclaration de conformité, autorisation ou licence. Ce groupe varie selon le pays et la famille de produits ; les exigences en vigueur sont donc vérifiées avant chaque expédition.

## La cohérence : la première cause de retard

Il ne suffit pas que chaque document soit juste ; ils doivent être **cohérents entre eux**. Les incohérences les plus fréquentes :

- Une désignation de pièce différente entre la facture et la liste de colisage.
- Des quantités qui ne concordent pas entre facture, liste de colisage et document de transport.
- Des poids et volumes différents de ceux du document de transport.
- Une confusion entre le producteur du certificat d’origine et le vendeur de la facture.
- Un numéro de révision sur le document technique et une autre désignation sur la facture.

Chacun de ces écarts produit une demande d’explication à l’étape douanière ; chaque demande ajoute du temps.

## Liste à vérifier avant l’expédition

- Les documents commerciaux sont-ils complets et cohérents entre eux ?
- Le certificat d’origine est-il présent, et ses informations concordent-elles avec la facture ?
- Le document de transport est-il établi, avec le bon point de livraison ?
- L’autorisation ou l’attestation de conformité propre à la famille de produits est-elle complète ?
- Le numéro de pièce et le numéro de lot sont-ils cohérents dans les documents ?
- Les dates d’établissement et les signatures sont-elles lisibles ?

## Trois choses que vous pouvez faire de votre côté

1. **Standardiser le jeu de documents.** Pour chaque expédition, demandez les mêmes documents dans le même ordre.
2. **Désigner une seule personne responsable.** Un seul contrôleur de l’intégrité documentaire remplace un contrôle dispersé.
3. **Suivre les révisions.** Si la désignation du produit change, les documents doivent changer aussi.

> En douane, le document le plus cher est celui qui manque ; le deuxième plus cher est celui qui ne concorde pas.`,
    },
    en: {
      title: "Import document control: the dossier that avoids waiting at customs",
      excerpt:
        "Waiting at customs rarely comes from transport and often from a missing or inconsistent document. Here is the dossier to complete before shipment.",
      body: `A significant part of the total lead time for a part from abroad is spent at the customs stage. The most frequent cause of delay is not transport but a document. Done before shipment, document control makes the lead time predictable.

## Understand the process first

An import is a sequence of steps: order, production, shipment, transport, customs formalities, delivery. Each step has its document, and if one step's document is missing, the next step stops. Document control therefore does not happen at one point but **at every step**.

## The four document groups

**1. Commercial documents.** Invoice, packing list, sales contract or order confirmation. They say what the part is, who owns it and at what price it was bought.

**2. Origin and movement documents.** The documents stating where the goods were produced. Origin is decisive for customs duties and preferential regimes, so it is checked separately and carefully.

**3. Transport documents.** Air, sea or road document. It carries the carrier, the route and the delivery point.

**4. Technical and regulatory documents.** The documents required by the regulation applicable to the product: material certificate, test report, declaration of conformity, permit or licence. This group varies with the country and the product family, so the requirements in force are checked before each shipment.

## Consistency: the first cause of delay

It is not enough for each document to be right; they must be **consistent with each other**. The most frequent inconsistencies:

- A part designation differing between the invoice and the packing list.
- Quantities that do not agree between invoice, packing list and transport document.
- Weights and volumes differing from those on the transport document.
- A confusion between the producer on the certificate of origin and the seller on the invoice.
- A revision number on the technical document and a different designation on the invoice.

Each of these gaps produces a request for explanation at the customs stage; each request adds time.

## Checklist before shipment

- Are the commercial documents complete and consistent with each other?
- Is the certificate of origin present, and do its details match the invoice?
- Is the transport document issued, with the correct delivery point?
- Is the permit or conformity attestation specific to the product family complete?
- Are the part number and lot number consistent across the documents?
- Are the issue dates and signatures legible?

## Three things you can do on your side

1. **Standardise the document set.** For every shipment, ask for the same documents in the same order.
2. **Appoint a single responsible person.** One controller of document integrity replaces a scattered check.
3. **Track revisions.** If the product designation changes, the documents must change too.

> At customs, the most expensive document is the missing one; the second most expensive is the one that does not match.`,
    },
    ar: {
      title: "مراقبة المستندات عند الاستيراد: الملف الذي يمنع الانتظار في الجمارك",
      excerpt:
        "الانتظار في الجمارك نادرًا ما يكون بسبب النقل، وغالبًا بسبب مستند ناقص أو غير متسق. إليك الملف الذي يُستكمل قبل الشحن.",
      body: `تمر نسبة مهمة من المدة الإجمالية لقطعة قادمة من الخارج في مرحلة التخليص الجمركي. والسبب الأكثر شيوعًا للتأخير ليس النقل بل المستند. وعندما تُجرى مراقبة المستندات قبل الشحن، تصبح المدة متوقعة.

## افهم العملية أولًا

الاستيراد سلسلة خطوات: الطلب، والإنتاج، والشحن، والنقل، والإجراءات الجمركية، والتسليم. ولكل خطوة مستندها، وإذا غاب مستند خطوة توقفت الخطوة التالية. لذلك لا تُجرى مراقبة المستندات في نقطة واحدة بل **في كل خطوة**.

## مجموعات المستندات الأربع

**1. المستندات التجارية.** الفاتورة، وقائمة التعبئة، وعقد البيع أو تأكيد الطلب. وتقول ما هي القطعة، ولمن تعود، وبأي ثمن اشتُريت.

**2. مستندات المنشأ والحركة.** المستندات التي تبيّن أين أُنتجت البضاعة. والمنشأ حاسم في الرسوم الجمركية والأنظمة التفضيلية؛ ولذلك يُتحقق منه على حدة وبعناية.

**3. مستندات النقل.** مستند جوي أو بحري أو بري. ويحمل الناقل والمسار ونقطة التسليم.

**4. المستندات الفنية والتنظيمية.** المستندات التي تطلبها اللوائح المطبقة على المنتج: شهادة المادة، وتقرير الاختبار، وإقرار المطابقة، والتصريح أو الرخصة. وتختلف هذه المجموعة بحسب البلد وعائلة المنتج؛ لذلك تُراجع المتطلبات السارية قبل كل شحنة.

## الاتساق: السبب الأول للتأخير

لا يكفي أن يكون كل مستند صحيحًا؛ بل يجب أن تكون **متسقة بينها**. وأكثر حالات عدم الاتساق شيوعًا:

- اختلاف تعريف القطعة بين الفاتورة وقائمة التعبئة.
- عدم توافق الكميات بين الفاتورة وقائمة التعبئة ومستند النقل.
- اختلاف الأوزان والأحجام عن مستند النقل.
- خلط بين المنتج في شهادة المنشأ والبائع في الفاتورة.
- رقم مراجعة في المستند الفني وتعريف مختلف في الفاتورة.

وكل فرق من هذه يُنتج طلب توضيح في المرحلة الجمركية، وكل طلب يضيف وقتًا.

## قائمة تحقق قبل الشحن

- هل المستندات التجارية كاملة ومتسقة بينها؟
- هل شهادة المنشأ موجودة، وهل بياناتها متوافقة مع الفاتورة؟
- هل صدر مستند النقل، وهل نقطة التسليم صحيحة؟
- هل التصريح أو شهادة المطابقة الخاصة بعائلة المنتج كاملة؟
- هل رقم القطعة ورقم الدفعة متسقان في المستندات؟
- هل تواريخ الإصدار والتوقيعات مقروءة؟

## ثلاثة أمور يمكنكم فعلها من جانبكم

1. **توحيد حزمة المستندات.** لكل شحنة، اطلبوا المستندات نفسها بالترتيب نفسه.
2. **تحديد مسؤول واحد.** مسؤول واحد عن سلامة المستندات يُغني عن مراقبة مشتتة.
3. **متابعة المراجعات.** إذا تغيّر تعريف المنتج، وجب أن تتغير المستندات أيضًا.

> أغلى مستند في الجمارك هو المستند الغائب؛ وثاني أغلاها هو المستند غير المتوافق.`,
    },
    ru: {
      title: "Документальный контроль при импорте: комплект, который снимает ожидание на таможне",
      excerpt:
        "Ожидание на таможне редко из-за перевозки и часто из-за отсутствующего или несогласованного документа. Вот комплект, который готовят до отправки.",
      body: `Значительная часть общего срока детали из-за рубежа проходит на таможенном этапе. Самая частая причина задержки — не перевозка, а документ. Сделанный до отправки документальный контроль делает срок предсказуемым.

## Сначала понять процесс

Импорт — это последовательность этапов: заказ, производство, отправка, перевозка, таможенные формальности, доставка. У каждого этапа свой документ, и если документа этапа нет, следующий этап останавливается. Поэтому документальный контроль идёт не в одной точке, а **на каждом этапе**.

## Четыре группы документов

**1. Коммерческие документы.** Счёт, упаковочный лист, договор продажи или подтверждение заказа. Они говорят, что это за деталь, кому она принадлежит и по какой цене куплена.

**2. Документы происхождения и обращения.** Документы, указывающие, где товар произведён. Происхождение определяет пошлины и преференциальные режимы, поэтому его проверяют отдельно и внимательно.

**3. Транспортные документы.** Авиа-, морской или автомобильный документ. В нём перевозчик, маршрут и пункт доставки.

**4. Технические и регуляторные документы.** Документы, требуемые применимыми к продукции нормативами: сертификат на материал, протокол испытаний, декларация соответствия, разрешение или лицензия. Эта группа зависит от страны и семейства продукции, поэтому действующие требования проверяют перед каждой отправкой.

## Согласованность: первая причина задержки

Недостаточно, чтобы каждый документ был верным; они должны быть **согласованы между собой**. Самые частые расхождения:

- Разное наименование детали в счёте и упаковочном листе.
- Количества не совпадают между счётом, упаковочным листом и транспортным документом.
- Вес и объём отличаются от указанных в транспортном документе.
- Путаница между изготовителем в сертификате происхождения и продавцом в счёте.
- Номер редакции в техническом документе и другое наименование в счёте.

Каждое такое расхождение порождает запрос пояснений на таможенном этапе; каждый запрос добавляет время.

## Контрольный список перед отправкой

- Коммерческие документы полны и согласованы между собой?
- Есть ли сертификат происхождения и совпадают ли его данные со счётом?
- Оформлен ли транспортный документ с верным пунктом доставки?
- Полны ли разрешение или подтверждение соответствия для данного семейства продукции?
- Согласованы ли номер детали и номер партии в документах?
- Читаемы ли даты выдачи и подписи?

## Три вещи, которые можно сделать у себя

1. **Стандартизировать набор документов.** На каждую отправку запрашивайте те же документы в том же порядке.
2. **Назначить одного ответственного.** Один контролёр целостности документов заменяет разрозненную проверку.
3. **Следить за редакциями.** Если изменилось наименование продукции, должны измениться и документы.

> На таможне самый дорогой документ — отсутствующий; второй по стоимости — тот, что не совпадает.`,
    },
    uk: {
      title: "Документальний контроль під час імпорту: комплект, що знімає очікування на митниці",
      excerpt:
        "Очікування на митниці рідко через перевезення і часто через відсутній або неузгоджений документ. Ось комплект, який готують до відправлення.",
      body: `Значна частина загального строку деталі з-за кордону проходить на митному етапі. Найчастіша причина затримки — не перевезення, а документ. Зроблений до відправлення документальний контроль робить строк передбачуваним.

## Спершу зрозуміти процес

Імпорт — це послідовність етапів: замовлення, виробництво, відправлення, перевезення, митні формальності, доставка. У кожного етапу свій документ, і якщо документа етапу немає, наступний етап зупиняється. Тому документальний контроль іде не в одній точці, а **на кожному етапі**.

## Чотири групи документів

**1. Комерційні документи.** Рахунок, пакувальний лист, договір продажу або підтвердження замовлення. Вони кажуть, що це за деталь, кому вона належить і за якою ціною куплена.

**2. Документи походження й обігу.** Документи, що вказують, де товар вироблено. Походження визначає мита й преференційні режими, тому його перевіряють окремо й уважно.

**3. Транспортні документи.** Авіа-, морський або автомобільний документ. У ньому перевізник, маршрут і пункт доставки.

**4. Технічні та регуляторні документи.** Документи, яких вимагають застосовні до продукції нормативи: сертифікат на матеріал, протокол випробувань, декларація відповідності, дозвіл або ліцензія. Ця група залежить від країни й родини продукції, тому чинні вимоги перевіряють перед кожним відправленням.

## Узгодженість: перша причина затримки

Недостатньо, щоб кожен документ був правильний; вони мають бути **узгоджені між собою**. Найчастіші розбіжності:

- Різна назва деталі в рахунку й пакувальному листі.
- Кількості не збігаються між рахунком, пакувальним листом і транспортним документом.
- Вага й об'єм відрізняються від зазначених у транспортному документі.
- Плутанина між виробником у сертифікаті походження і продавцем у рахунку.
- Номер редакції в технічному документі й інша назва в рахунку.

Кожна така розбіжність породжує запит пояснень на митному етапі; кожен запит додає час.

## Контрольний список перед відправленням

- Комерційні документи повні й узгоджені між собою?
- Чи є сертифікат походження і чи збігаються його дані з рахунком?
- Чи оформлено транспортний документ із правильним пунктом доставки?
- Чи повні дозвіл або підтвердження відповідності для цієї родини продукції?
- Чи узгоджені номер деталі й номер партії в документах?
- Чи читабельні дати видачі та підписи?

## Три речі, які можна зробити у себе

1. **Стандартизувати набір документів.** На кожне відправлення запитуйте ті самі документи в тому самому порядку.
2. **Призначити одного відповідального.** Один контролер цілісності документів замінює розпорошену перевірку.
3. **Стежити за редакціями.** Якщо змінилася назва продукції, мають змінитися й документи.

> На митниці найдорожчий документ — відсутній; другий за вартістю — той, що не збігається.`,
    },
  },
  // ── 3. Pièce équivalente ──────────────────────────────────────────────────
  {
    slug: "muadil-parca-ne-zaman-uygun",
    category: "mevzuat",
    cover: "/images/hydraulic-assembly.jpg",
    tags: "muadil, eşdeğer, onay, teknik dosya",
    readingMinutes: 5,
    tr: {
      title: "Muadil parça ne zaman uygundur, ne zaman değildir",
      excerpt:
        "Muadil, « benzer » demek değildir. Uygunluk; teknik eşdeğerlik, onay ve belge üçlüsüne bağlıdır. Bu üçünden biri yoksa, muadil öneri değil varsayımdır.",
      body: `Muadil parça, tedarik zincirinin en pratik araçlarından biri ve en riskli olanlarından biri. Fark, muadilin nasıl tanımlandığında ortaya çıkar: teknik olarak eşdeğer mi, onaylanmış mı, belgelenmiş mi?

## Önce tanım: muadil ne demektir

Muadil parça, **belirli bir işlevi, belirli bir sistemde, aynı arayüz ve aynı performans sınırlarıyla** yerine getirebilen parçadır. « Benzer görünüyor » veya « aynı işi yapıyor » ifadeleri muadil tanımı değildir; çünkü ölçülebilir değildir.

## Üç şart

**1. Teknik eşdeğerlik.** Parça, kullanıldığı yerdeki tüm kritik özellikleri karşılamalıdır: ölçüler, malzeme, yük ve basınç değerleri, sıcaklık aralığı, bağlantı arayüzleri, dönüş yönü gibi. Bu özellikler teknik dosyada karşılaştırılır.

**2. Onay.** Muadil, parçanın kullanıldığı platformun veya sistemin sahibi tarafından kabul edilmiş olmalıdır. Onay yoksa, teknik eşdeğerlik tek başına yeterli değildir.

**3. Belge.** Karşılaştırma, test sonuçları ve onay kaydı yazılı olmalıdır. Yazılı olmayan bir muadil, bir sonraki bakımda yeniden tartışılır.

## Muadilin uygun olmadığı durumlar

- **Güvenlik işlevi taşıyan parçalar.** Fren, yangın söndürme, yakıt ve basınç sistemleri gibi alanlarda onaysız muadil kullanılmaz.
- **Kritik yapısal parçalar.** Yük taşıyan parçalarda malzeme ve ısıl işlem farkı, tasarım varsayımlarını geçersiz kılabilir.
- **Kalibrasyon ve doğrulama gerektiren sistemler.** Muadil parça, sistemin doğrulanmış davranışını değiştirebilir.
- **Sözleşmenin açıkça yasakladığı durumlar.** Müşteri sözleşmesi orijinal parça şartı koyuyorsa, muadil öneri sunulmaz.

## Bir muadil önerisi nasıl hazırlanır

1. **Kullanım yerini yazın.** Hangi araç, sistem, alt sistem ve hangi işlev.
2. **Kritik özellikleri listeleyin.** Orijinal parçanın teknik dosyasından çıkarın.
3. **Karşılaştırma tablosu kurun.** Özellik, orijinal değer, muadil değer, fark. Farklar varsa görünür olsun.
4. **Test ihtiyacını belirleyin.** Hangi özellik test edilmeden kabul edilemez?
5. **Onay merciini belirtin.** Kimin onayı gerekiyor ve hangi belgeyle?
6. **Belgeyi arşivleyin.** Onay ve karşılaştırma, parçanın kaydına eklenir.

## Sık yapılan üç hata

- **Yalnızca ölçüye bakmak.** Ölçü uyuyorsa parça uygundur sanılır; malzeme ve performans sınırları atlanır.
- **Onayı sonraya bırakmak.** Parça takıldıktan sonra onay aramak, geri dönüşü en pahalı yoldur.
- **Belgeyi kaybetmemek için hiç yazmamak.** Sözlü kabul edilen muadil, sonraki adımda yeniden sorgulanır.

> Muadil, benzerlik değil eşdeğerliktir; eşdeğerlik de yazıyla kanıtlanır.`,
    },
    fr: {
      title: "Quand une pièce équivalente est acceptable — et quand elle ne l’est plus",
      excerpt:
        "Équivalent ne veut pas dire « similaire ». L’acceptabilité tient à trois choses : équivalence technique, approbation, document. Sans l’une des trois, ce n’est plus une proposition mais une supposition.",
      body: `La pièce équivalente est l’un des outils les plus pratiques de la chaîne d’approvisionnement, et l’un des plus risqués. La différence apparaît dans la façon dont elle est définie : est-elle techniquement équivalente, approuvée, documentée ?

## D’abord la définition

Une pièce équivalente remplit **une fonction donnée, dans un système donné, avec la même interface et les mêmes limites de performance**. « Ça ressemble » ou « ça fait le même travail » ne sont pas des définitions : ce ne sont pas des critères mesurables.

## Les trois conditions

**1. L’équivalence technique.** La pièce doit satisfaire toutes les caractéristiques critiques de son emploi : dimensions, matière, valeurs de charge et de pression, plage de température, interfaces de raccordement, sens de rotation. Ces caractéristiques se comparent dans un dossier technique.

**2. L’approbation.** L’équivalent doit être accepté par le propriétaire de la plateforme ou du système où la pièce sert. Sans approbation, l’équivalence technique ne suffit pas.

**3. Le document.** La comparaison, les résultats d’essai et l’enregistrement de l’approbation doivent être écrits. Un équivalent non écrit se rediscute à la maintenance suivante.

## Les cas où l’équivalent n’est pas acceptable

- **Les pièces portant une fonction de sécurité.** Freinage, extinction, carburant et circuits sous pression : pas d’équivalent sans approbation.
- **Les pièces structurelles critiques.** Sur une pièce qui reprend des charges, une différence de matière ou de traitement thermique peut invalider les hypothèses de conception.
- **Les systèmes exigeant étalonnage et validation.** Une pièce équivalente peut modifier le comportement validé du système.
- **Les cas explicitement interdits par le contrat.** Si le contrat client impose la pièce d’origine, on ne propose pas d’équivalent.

## Comment se prépare une proposition d’équivalent

1. **Écrire l’usage.** Quel véhicule, quel système, quel sous-ensemble et quelle fonction.
2. **Lister les caractéristiques critiques.** Les extraire du dossier technique de la pièce d’origine.
3. **Construire un tableau comparatif.** Caractéristique, valeur d’origine, valeur de l’équivalent, écart. Les écarts doivent être visibles.
4. **Définir le besoin d’essai.** Quelle caractéristique ne peut pas être acceptée sans essai ?
5. **Nommer l’autorité d’approbation.** Quelle approbation est requise, et sous quelle forme ?
6. **Archiver le document.** L’approbation et la comparaison rejoignent le dossier de la pièce.

## Les trois erreurs fréquentes

- **Ne regarder que les dimensions.** On croit la pièce acceptable parce qu’elle s’ajuste ; la matière et les limites de performance sont sautées.
- **Remettre l’approbation à plus tard.** Chercher l’approbation après le montage est la voie la plus coûteuse.
- **Ne rien écrire pour ne pas perdre le document.** Un équivalent accepté oralement est remis en question à l’étape suivante.

> Un équivalent n’est pas une ressemblance, c’est une équivalence ; et l’équivalence se prouve par écrit.`,
    },
    en: {
      title: "When an equivalent part is acceptable — and when it is not",
      excerpt:
        "Equivalent does not mean similar. Acceptability rests on three things: technical equivalence, approval, document. Without one of the three, it is a supposition, not a proposal.",
      body: `The equivalent part is one of the most practical tools in the supply chain, and one of the riskiest. The difference shows in how it is defined: is it technically equivalent, approved, documented?

## The definition first

An equivalent part performs **a given function, in a given system, with the same interface and the same performance limits**. "It looks similar" or "it does the same job" are not definitions: they are not measurable criteria.

## The three conditions

**1. Technical equivalence.** The part must meet every critical characteristic of its use: dimensions, material, load and pressure values, temperature range, connection interfaces, direction of rotation. Those characteristics are compared in a technical dossier.

**2. Approval.** The equivalent must be accepted by the owner of the platform or system where the part serves. Without approval, technical equivalence alone is not enough.

**3. The document.** The comparison, the test results and the approval record must be written. An unwritten equivalent is argued again at the next maintenance.

## Where an equivalent is not acceptable

- **Parts carrying a safety function.** Braking, fire suppression, fuel and pressure systems: no equivalent without approval.
- **Critical structural parts.** On a part that carries loads, a difference in material or heat treatment can invalidate the design assumptions.
- **Systems requiring calibration and validation.** An equivalent part may change the system's validated behaviour.
- **Cases the contract explicitly forbids.** If the customer contract requires the original part, no equivalent is proposed.

## How an equivalent proposal is prepared

1. **Write the application.** Which vehicle, which system, which sub-assembly and which function.
2. **List the critical characteristics.** Take them from the original part's technical dossier.
3. **Build a comparison table.** Characteristic, original value, equivalent value, gap. The gaps must be visible.
4. **Define the test need.** Which characteristic cannot be accepted without a test?
5. **Name the approving authority.** Which approval is required, and in what form?
6. **Archive the document.** The approval and the comparison join the part's record.

## The three frequent mistakes

- **Looking only at dimensions.** The part is thought acceptable because it fits; material and performance limits are skipped.
- **Leaving approval for later.** Seeking approval after fitting is the most expensive route.
- **Writing nothing so as not to lose the document.** An orally accepted equivalent is questioned at the next step.

> An equivalent is not a resemblance, it is an equivalence; and equivalence is proven in writing.`,
    },
    ar: {
      title: "متى تكون القطعة المكافئة مقبولة — ومتى لا تكون",
      excerpt:
        "المكافئة لا تعني «مشابهة». القبول يقوم على ثلاثة: التكافؤ الفني، والموافقة، والمستند. وبغياب أحدها يصبح الأمر افتراضًا لا اقتراحًا.",
      body: `القطعة المكافئة من أعمق أدوات سلسلة التوريد فائدةً ومن أكثرها خطرًا. والفرق يظهر في طريقة تعريفها: هل هي مكافئة فنيًا، ومُعتمدة، وموثقة؟

## التعريف أولًا

القطعة المكافئة تؤدي **وظيفة محددة، في نظام محدد، بالواجهة نفسها وحدود الأداء نفسها**. وعبارات مثل «تشبه» أو «تؤدي العمل نفسه» ليست تعريفًا، لأنها غير قابلة للقياس.

## الشروط الثلاثة

**1. التكافؤ الفني.** يجب أن تحقق القطعة كل الخصائص الحرجة في موضع استخدامها: الأبعاد، والمادة، وقيم الحمل والضغط، ونطاق الحرارة، وواجهات التوصيل، واتجاه الدوران. وتُقارن هذه الخصائص في ملف فني.

**2. الموافقة.** يجب أن تكون المكافئة مقبولة من مالك المنصة أو النظام الذي تخدمه القطعة. وبلا موافقة، لا يكفي التكافؤ الفني وحده.

**3. المستند.** يجب كتابة المقارنة ونتائج الاختبار وسجل الموافقة. والمكافئة غير المكتوبة تُعاد مناقشتها في الصيانة التالية.

## حالات لا تكون فيها المكافئة مقبولة

- **القطع ذات الوظيفة الأمنية.** الفرامل والإطفاء والوقود وأنظمة الضغط: لا مكافئة بلا موافقة.
- **القطع الإنشائية الحرجة.** في قطعة تحمل أحمالًا، قد يُبطل اختلاف المادة أو المعالجة الحرارية افتراضات التصميم.
- **الأنظمة التي تتطلب معايرة وتحققًا.** قد تُغيّر القطعة المكافئة السلوك المتحقق منه للنظام.
- **الحالات التي يحظرها العقد صراحة.** إذا اشترط عقد العميل القطعة الأصلية، لا تُقدَّم مكافئة.

## كيف يُعدّ اقتراح المكافئة

1. **اكتب مكان الاستخدام.** أي مركبة، وأي نظام، وأي مجموعة فرعية، وأي وظيفة.
2. **اسرد الخصائص الحرجة.** مأخوذة من الملف الفني للقطعة الأصلية.
3. **أنشئ جدول مقارنة.** الخاصية، والقيمة الأصلية، وقيمة المكافئة، والفرق. ويجب أن تكون الفروق ظاهرة.
4. **حدد الحاجة إلى اختبار.** أي خاصية لا يمكن قبولها بلا اختبار؟
5. **سمِّ جهة الموافقة.** أي موافقة تلزم، وبأي شكل؟
6. **أرشف المستند.** تُضاف الموافقة والمقارنة إلى سجل القطعة.

## الأخطاء الثلاثة الشائعة

- **النظر إلى الأبعاد وحدها.** تُعدّ القطعة مقبولة لأنها تركب، وتُهمل المادة وحدود الأداء.
- **تأجيل الموافقة.** طلب الموافقة بعد التركيب هو الطريق الأغلى.
- **عدم الكتابة خوفًا على المستند.** المكافئة المقبولة شفويًا تُشكَّك في الخطوة التالية.

> المكافئة ليست تشابهًا بل تكافؤًا؛ والتكافؤ يُثبت كتابةً.`,
    },
    ru: {
      title: "Когда эквивалентная деталь допустима — и когда уже нет",
      excerpt:
        "Эквивалент не означает «похожий». Допустимость держится на трёх вещах: техническая эквивалентность, одобрение, документ. Без одного из трёх это не предложение, а предположение.",
      body: `Эквивалентная деталь — один из самых практичных инструментов цепочки поставок и один из самых рискованных. Разница видна в том, как она определена: технически эквивалентна, одобрена, задокументирована?

## Сначала определение

Эквивалентная деталь выполняет **заданную функцию, в заданной системе, с тем же интерфейсом и теми же пределами характеристик**. «Похожа» или «делает то же самое» — не определения: это неизмеримые критерии.

## Три условия

**1. Техническая эквивалентность.** Деталь должна отвечать всем критическим характеристикам своего применения: размеры, материал, значения нагрузки и давления, диапазон температур, присоединительные интерфейсы, направление вращения. Эти характеристики сравнивают в техническом деле.

**2. Одобрение.** Эквивалент должен быть принят владельцем платформы или системы, где служит деталь. Без одобрения одной технической эквивалентности недостаточно.

**3. Документ.** Сравнение, результаты испытаний и запись об одобрении должны быть письменными. Неписаный эквивалент снова обсуждают на следующем обслуживании.

## Когда эквивалент недопустим

- **Детали с функцией безопасности.** Тормоза, пожаротушение, топливо и системы под давлением: без одобрения эквивалент не применяют.
- **Критические несущие детали.** На детали, воспринимающей нагрузки, разница в материале или термической обработке может обесценить расчётные допущения.
- **Системы, требующие калибровки и валидации.** Эквивалентная деталь может изменить подтверждённое поведение системы.
- **Случаи, прямо запрещённые договором.** Если договор требует оригинальную деталь, эквивалент не предлагают.

## Как готовят предложение эквивалента

1. **Записать применение.** Какая машина, какая система, какой узел и какая функция.
2. **Перечислить критические характеристики.** Взять из технического дела оригинальной детали.
3. **Построить таблицу сравнения.** Характеристика, исходное значение, значение эквивалента, расхождение. Расхождения должны быть видны.
4. **Определить потребность в испытании.** Какую характеристику нельзя принять без испытания?
5. **Назвать утверждающий орган.** Какое одобрение нужно и в какой форме?
6. **Архивировать документ.** Одобрение и сравнение добавляются в запись детали.

## Три частые ошибки

- **Смотреть только на размеры.** Деталь считают пригодной, потому что она подходит; материал и пределы характеристик пропускают.
- **Откладывать одобрение.** Искать одобрение после установки — самый дорогой путь.
- **Ничего не писать, чтобы не потерять документ.** Устно принятый эквивалент ставят под вопрос на следующем шаге.

> Эквивалент — не сходство, а эквивалентность; и эквивалентность доказывается письменно.`,
    },
    uk: {
      title: "Коли еквівалентна деталь прийнятна — і коли вже ні",
      excerpt:
        "Еквівалент не означає «схожий». Прийнятність тримається на трьох речах: технічна еквівалентність, схвалення, документ. Без одного з трьох це не пропозиція, а припущення.",
      body: `Еквівалентна деталь — один із найпрактичніших інструментів ланцюга постачання і один із найризикованіших. Різниця видна в тому, як її визначено: технічно еквівалентна, схвалена, задокументована?

## Спершу визначення

Еквівалентна деталь виконує **задану функцію, у заданій системі, з тим самим інтерфейсом і тими самими межами характеристик**. «Схожа» або «робить те саме» — не визначення: це невимірювані критерії.

## Три умови

**1. Технічна еквівалентність.** Деталь має відповідати всім критичним характеристикам свого застосування: розміри, матеріал, значення навантаження й тиску, діапазон температур, приєднувальні інтерфейси, напрямок обертання. Ці характеристики порівнюють у технічній справі.

**2. Схвалення.** Еквівалент має бути прийнятий власником платформи або системи, де служить деталь. Без схвалення самої технічної еквівалентності недостатньо.

**3. Документ.** Порівняння, результати випробувань і запис про схвалення мають бути письмовими. Неписаний еквівалент знову обговорюють на наступному обслуговуванні.

## Коли еквівалент неприйнятний

- **Деталі з функцією безпеки.** Гальма, пожежогасіння, паливо й системи під тиском: без схвалення еквівалент не застосовують.
- **Критичні несучі деталі.** На деталі, що сприймає навантаження, різниця в матеріалі чи термічній обробці може знецінити розрахункові припущення.
- **Системи, що потребують калібрування й валідації.** Еквівалентна деталь може змінити підтверджену поведінку системи.
- **Випадки, прямо заборонені договором.** Якщо договір вимагає оригінальну деталь, еквівалент не пропонують.

## Як готують пропозицію еквівалента

1. **Записати застосування.** Яка машина, яка система, який вузол і яка функція.
2. **Перелічити критичні характеристики.** Взяти з технічної справи оригінальної деталі.
3. **Побудувати таблицю порівняння.** Характеристика, початкове значення, значення еквівалента, розбіжність. Розбіжності мають бути видні.
4. **Визначити потребу у випробуванні.** Яку характеристику не можна прийняти без випробування?
5. **Назвати орган, що схвалює.** Яке схвалення потрібне і в якій формі?
6. **Архівувати документ.** Схвалення й порівняння додають до запису деталі.

## Три часті помилки

- **Дивитися лише на розміри.** Деталь вважають придатною, бо вона підходить; матеріал і межі характеристик пропускають.
- **Відкладати схвалення.** Шукати схвалення після встановлення — найдорожчий шлях.
- **Нічого не писати, щоб не загубити документ.** Усно прийнятий еквівалент ставлять під сумнів на наступному кроці.

> Еквівалент — не схожість, а еквівалентність; і еквівалентність доводять письмово.`,
    },
  },
];

async function main() {
  const [category] = await db
    .select({ id: blogCategories.id })
    .from(blogCategories)
    .where(eq(blogCategories.slug, "mevzuat"))
    .limit(1);
  if (!category) {
    console.error("Rubrique « mevzuat » introuvable — migration 0052 non appliquée ?");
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
