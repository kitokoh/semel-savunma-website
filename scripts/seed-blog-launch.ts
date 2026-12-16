/**
 * Article de lancement du blog — inséré par script, en six langues.
 *
 * Pourquoi un script plutôt que l'admin : l'article est rédigé ici, relu et
 * versionné avec le code, puis écrit dans la même table que les articles saisis
 * à la main (`blog_posts`). Il reste donc modifiable depuis Admin → Blog.
 *
 * Le contenu est factuel : il ne cite que des capacités décrites ailleurs sur le
 * site (usinage, contrôle, traçabilité, NCAGE) et aucune donnée inventée.
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { blogCategories, blogPosts } from "../drizzle/schema";
import { eq } from "drizzle-orm";

const SLUG = "blog-lansmani-neden-yaziyoruz";

const T = {
  tr: {
    title: "Neden yazıyoruz: Semel Savunma blogu açıldı",
    excerpt:
      "Tedarik, üretim ve kalite zincirinde öğrendiklerimizi düzenli olarak paylaşacağımız blogu açtık. İlk yazıda neyi, neden ve kimin için yazacağımızı anlatıyoruz.",
    body: `Bir parça siparişi çoğu zaman bir katalog numarasıyla başlar, bir teslim tarihiyle biter. Arada kalan kısım — doğru referansın okunması, teknik dosyanın tamamlanması, ölçüm ve izlenebilirlik — sahada en çok soru alan yerdir. Bu blogu tam olarak o kısmı anlatmak için açtık.

## Neden bir blog

Müşterilerimizden gelen sorular tekrar ediyor: «Bu numara doğru mu?», «Bu parçayı yurt içinde üretebilir miyiz?», «Teslim süresini nasıl kısaltırız?». Bu soruların cevaplarını tek tek e-postayla yazmak yerine, herkese açık ve kalıcı bir yerde topluyoruz. Yazıların bir kısmı satın alma ekiplerine, bir kısmı mühendislere, bir kısmı da tedarik yöneticilerine hitap ediyor.

## Neler yazacağız

- **Katalog ve referanslar**: NSN yapısı, üretici parça numarası ile NSN arasındaki ilişki, teklif isteğinde bulunması gereken bilgiler.
- **Üretim**: yerlileştirmenin nereden başladığı, teknik resmin neden eksiksiz olması gerektiği, numune ve doğrulama adımları.
- **Kalite ve izlenebilirlik**: ölçüm raporları, malzeme sertifikaları, parti takibi.
- **Tedarik ve lojistik**: teslim süresinin bileşenleri, emniyet stoğu, erken uyarı eşikleri.
- **Mevzuat ve standartlar**: savunma alımlarında karşılaşılan belge ve uygunluk gereklilikleri.

## Kime yazıyoruz

Satın alma ve tedarik ekiplerine, bakım atölyelerine, mühendislik gruplarına ve tedarik zinciri yöneticilerine. Ortak nokta şu: doğru parçayı, doğru zamanda, belgelenmiş şekilde tedarik etmek. Yazıların hiçbiri ürün tanıtımı değil; her biri sahada karşılaşılan bir sorunun açıklaması.

## Nasıl okuyabilirsiniz

Her yazı altı dilde yayımlanır: Türkçe, Fransızca, İngilizce, Arapça, Rusça ve Ukraynaca. Bir çeviri henüz hazır değilse, yazı o dilde Türkçe metinle görünür ve bunu sayfada açıkça belirtiriz — eksik çeviriyi gizlemeyiz. Yazıların tamamı sitemizin **Blog** bölümünde rubrikalara ayrılmış olarak duruyor.

## Sırada ne var

İlk yazı dizisi katalog ve referans konularına ayrıldı: NSN nasıl okunur, teklif isteğinde hangi bilgiler gerekir, yanlış referansın maliyeti nedir. Ardından yerlileştirme ve teslim süresi üzerine yazılar gelecek.

> Bir konuda yazı görmek isterseniz, iletişim formundan konuyu bize iletin: gelen sorular yazı sırasını belirliyor.`,
  },
  fr: {
    title: "Pourquoi nous écrivons : le blog Semel Savunma ouvre",
    excerpt:
      "Nous ouvrons un blog pour partager régulièrement ce que nous apprenons sur la chaîne approvisionnement, production et qualité. Ce premier article dit quoi, pourquoi et pour qui nous écrivons.",
    body: `Une commande de pièce commence souvent par une référence de catalogue et se termine par une date de livraison. Entre les deux — lire la bonne référence, compléter le dossier technique, mesurer et tracer — se trouve la partie qui suscite le plus de questions sur le terrain. C'est exactement cette partie que ce blog raconte.

## Pourquoi un blog

Les questions de nos clients se répètent : « Cette référence est-elle la bonne ? », « Pouvons-nous fabriquer cette pièce localement ? », « Comment raccourcir le délai de livraison ? ». Plutôt que d'y répondre un par un par e-mail, nous les rassemblons dans un endroit public et durable. Certains articles s'adressent aux équipes achats, d'autres aux ingénieurs, d'autres encore aux responsables de la chaîne d'approvisionnement.

## Ce que nous allons écrire

- **Catalogue et références** : structure du NSN, lien entre la référence constructeur et le NSN, informations à fournir dans une demande de devis.
- **Production** : par où commence la localisation d'une pièce, pourquoi un plan doit être complet, étapes d'échantillon et de validation.
- **Qualité et traçabilité** : rapports de mesure, certificats matière, suivi de lot.
- **Approvisionnement et logistique** : composantes du délai, stock de sécurité, seuils d'alerte précoce.
- **Réglementation et normes** : documents et exigences de conformité rencontrés dans les achats de défense.

## À qui nous écrivons

Aux équipes achats et approvisionnement, aux ateliers de maintenance, aux bureaux d'études et aux responsables de la chaîne d'approvisionnement. Le point commun : fournir la bonne pièce, au bon moment, de façon documentée. Aucun de ces articles n'est un argumentaire produit ; chacun explique un problème rencontré sur le terrain.

## Comment les lire

Chaque article est publié en six langues : turc, français, anglais, arabe, russe et ukrainien. Si une traduction n'est pas encore prête, l'article s'affiche dans cette langue avec le texte turc et la page le dit clairement — nous ne masquons pas une traduction manquante. Tous les articles sont regroupés dans la rubrique **Blog** du site, classés par thème.

## Et ensuite

La première série est consacrée au catalogue et aux références : comment lire un NSN, quelles informations joindre à une demande de devis, ce que coûte une référence erronée. Viendront ensuite des articles sur la localisation et les délais de livraison.

> Si vous voulez voir un sujet traité, envoyez-le nous par le formulaire de contact : les questions reçues décident de l'ordre des articles.`,
  },
  en: {
    title: "Why we write: the Semel Savunma blog is open",
    excerpt:
      "We are opening a blog to share regularly what we learn across supply, manufacturing and quality. This first article says what, why and for whom we write.",
    body: `A part order usually starts with a catalogue reference and ends with a delivery date. In between — reading the right reference, completing the technical file, measuring and tracing — sits the part that draws the most questions in the field. That is exactly what this blog covers.

## Why a blog

Our customers' questions repeat: "Is this reference the right one?", "Can we manufacture this part locally?", "How do we shorten lead time?". Instead of answering them one by one by e-mail, we collect them in a public, lasting place. Some articles speak to purchasing teams, others to engineers, others to supply chain managers.

## What we will write

- **Catalogue and references**: how an NSN is structured, how the manufacturer part number relates to it, what to send with a quotation request.
- **Manufacturing**: where localisation of a part begins, why a drawing must be complete, sample and validation steps.
- **Quality and traceability**: measurement reports, material certificates, batch tracking.
- **Sourcing and logistics**: the components of lead time, safety stock, early-warning thresholds.
- **Regulation and standards**: the documents and conformity requirements met in defence procurement.

## For whom

Purchasing and supply teams, maintenance workshops, engineering offices and supply chain managers. The common ground: supplying the right part, at the right time, documented. None of these articles is a product pitch; each explains a problem met in the field.

## How to read them

Every article is published in six languages: Turkish, French, English, Arabic, Russian and Ukrainian. If a translation is not ready yet, the article shows in that language with the Turkish text and the page says so plainly — we do not hide a missing translation. All articles sit in the site's **Blog** section, sorted by theme.

## What comes next

The first series covers catalogue and references: how to read an NSN, what to send with a quotation request, what a wrong reference costs. Articles on localisation and lead times follow.

> If there is a topic you want covered, send it through the contact form: the questions we receive set the order of the articles.`,
  },
  ar: {
    title: "لماذا نكتب: مدونة سيميل للدفاع تنطلق",
    excerpt:
      "نفتح مدونة لنشارك بانتظام ما نتعلمه في سلسلة التوريد والإنتاج والجودة. يوضح هذا المقال الأول ماذا نكتب، ولماذا، ولمن.",
    body: `غالبًا ما يبدأ طلب القطعة بمرجع من الكتالوج وينتهي بموعد تسليم. وبين الاثنين — قراءة المرجع الصحيح، واستكمال الملف الفني، والقياس والتتبع — يقع الجزء الذي يولّد أكبر عدد من الأسئلة في الميدان. وهذا بالضبط ما تتناوله هذه المدونة.

## لماذا مدونة

تتكرر أسئلة عملائنا: «هل هذا المرجع هو الصحيح؟»، «هل يمكننا تصنيع هذه القطعة محليًا؟»، «كيف نقصّر مدة التسليم؟». وبدل أن نجيب عنها واحدًا واحدًا بالبريد الإلكتروني، نجمعها في مكان عام ودائم. بعض المقالات تخاطب فرق المشتريات، وبعضها المهندسين، وبعضها مديري سلسلة التوريد.

## ماذا سنكتب

- **الكتالوج والمراجع**: بنية NSN، وعلاقة رقم القطعة لدى المصنع به، والمعلومات التي يجب إرسالها مع طلب عرض السعر.
- **الإنتاج**: من أين تبدأ صناعة القطعة محليًا، ولماذا يجب أن يكون الرسم كاملًا، وخطوات العيّنة والتحقق.
- **الجودة والتتبع**: تقارير القياس، وشهادات المادة، وتتبع الدفعة.
- **التوريد واللوجستيات**: مكونات مدة التسليم، والمخزون الاحتياطي، وحدود الإنذار المبكر.
- **اللوائح والمعايير**: المستندات ومتطلبات المطابقة التي تُطلب في مشتريات الدفاع.

## لمن نكتب

لفرق المشتريات والتوريد، وورش الصيانة، والمكاتب الهندسية، ومديري سلسلة التوريد. والقاسم المشترك: توريد القطعة الصحيحة، في الوقت الصحيح، بموثّق. ولا مقال من هذه المقالات عرض منتج؛ كل واحد منها يشرح مشكلة تُواجه في الميدان.

## كيف تقرأها

يُنشر كل مقال بست لغات: التركية والفرنسية والإنجليزية والعربية والروسية والأوكرانية. وإذا لم تكن الترجمة جاهزة بعد، يظهر المقال في تلك اللغة بالنص التركي وتذكر الصفحة ذلك بوضوح — نحن لا نخفي ترجمة ناقصة. وتُجمع كل المقالات في قسم **المدونة** على الموقع، مصنّفة حسب الموضوع.

## ما التالي

السلسلة الأولى مخصّصة للكتالوج والمراجع: كيف يُقرأ NSN، وما يجب إرساله مع طلب عرض السعر، وما تكلفة مرجع خاطئ. وتليها مقالات عن التصنيع المحلي ومدد التسليم.

> إذا أردت موضوعًا معينًا، أرسله إلينا عبر نموذج التواصل: الأسئلة الواردة تحدد ترتيب المقالات.`,
  },
  ru: {
    title: "Зачем мы пишем: блог Semel Savunma открыт",
    excerpt:
      "Мы открываем блог, чтобы регулярно делиться тем, что узнаём в цепочке поставок, производства и качества. Первая статья рассказывает, о чём, зачем и для кого мы пишем.",
    body: `Заказ детали обычно начинается с обозначения из каталога и заканчивается датой поставки. Между ними — правильное чтение обозначения, полное техническое досье, измерения и прослеживаемость — находится то, что вызывает больше всего вопросов на практике. Именно этому и посвящён блог.

## Зачем блог

Вопросы наших клиентов повторяются: «Это верное обозначение?», «Можем ли мы изготовить эту деталь локально?», «Как сократить срок поставки?». Вместо ответов по одному на e-mail мы собираем их в открытом и постоянном месте. Часть статей адресована отделам закупок, часть инженерам, часть руководителям цепочки поставок.

## О чём мы будем писать

- **Каталог и обозначения**: структура NSN, связь номера детали у производителя с NSN, какие данные приложить к запросу предложения.
- **Производство**: с чего начинается локализация детали, почему чертёж должен быть полным, этапы образца и подтверждения.
- **Качество и прослеживаемость**: протоколы измерений, сертификаты материала, прослеживание партии.
- **Поставки и логистика**: из чего складывается срок поставки, страховой запас, пороги раннего предупреждения.
- **Нормативы и стандарты**: документы и требования соответствия в оборонных закупках.

## Для кого

Для отделов закупок и снабжения, ремонтных цехов, инженерных служб и руководителей цепочки поставок. Общее одно: поставить верную деталь, в срок, с документами. Ни одна статья не является рекламой продукта — каждая разбирает проблему, встречающуюся на практике.

## Как читать

Каждая статья публикуется на шести языках: турецком, французском, английском, арабском, русском и украинском. Если перевод ещё не готов, статья показывается на этом языке с турецким текстом, и страница прямо об этом сообщает — мы не скрываем отсутствие перевода. Все статьи собраны в разделе **Блог** на сайте и разложены по темам.

## Что дальше

Первая серия посвящена каталогу и обозначениям: как читать NSN, что приложить к запросу предложения, чего стоит неверное обозначение. Затем — статьи о локализации и сроках поставки.

> Если вы хотите увидеть статью на определённую тему, напишите нам через форму связи: полученные вопросы определяют порядок статей.`,
  },
  uk: {
    title: "Чому ми пишемо: блог Semel Savunma відкрито",
    excerpt:
      "Ми відкриваємо блог, щоб регулярно ділитися тим, що дізнаємося в ланцюгу постачання, виробництва та якості. Перша стаття розповідає, про що, навіщо і для кого ми пишемо.",
    body: `Замовлення деталі зазвичай починається з позначення з каталогу й завершується датою постачання. Між ними — правильне читання позначення, повне технічне досьє, вимірювання та простежуваність — те, що викликає найбільше запитань на практиці. Саме цьому присвячений блог.

## Навіщо блог

Запитання наших клієнтів повторюються: «Це правильне позначення?», «Чи можемо ми виготовити цю деталь локально?», «Як скоротити строк постачання?». Замість відповідей по одній на e-mail ми збираємо їх у відкритому й постійному місці. Частина статей адресована відділам закупівель, частина інженерам, частина керівникам ланцюга постачання.

## Про що ми писатимемо

- **Каталог і позначення**: структура NSN, зв'язок номера деталі у виробника з NSN, які дані додати до запиту пропозиції.
- **Виробництво**: з чого починається локалізація деталі, чому креслення має бути повним, етапи зразка й підтвердження.
- **Якість і простежуваність**: протоколи вимірювань, сертифікати матеріалу, простежування партії.
- **Постачання і логістика**: з чого складається строк постачання, страховий запас, пороги раннього попередження.
- **Нормативи і стандарти**: документи та вимоги відповідності в оборонних закупівлях.

## Для кого

Для відділів закупівель і постачання, ремонтних цехів, інженерних служб і керівників ланцюга постачання. Спільне одне: поставити правильну деталь, у строк, із документами. Жодна стаття не є рекламою продукту — кожна розбирає проблему, що трапляється на практиці.

## Як читати

Кожна стаття публікується шістьма мовами: турецькою, французькою, англійською, арабською, російською та українською. Якщо переклад ще не готовий, стаття показується цією мовою з турецьким текстом, і сторінка прямо про це повідомляє — ми не приховуємо відсутність перекладу. Усі статті зібрані в розділі **Блог** на сайті й розкладені за темами.

## Що далі

Перша серія присвячена каталогу й позначенням: як читати NSN, що додати до запиту пропозиції, чого коштує неправильне позначення. Далі — статті про локалізацію та строки постачання.

> Якщо ви хочете побачити статтю на певну тему, напишіть нам через форму зв'язку: отримані запитання визначають порядок статей.`,
  },
} as const;

async function main() {
  const existing = await db.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, SLUG)).limit(1);
  if (existing.length) {
    console.log("Article déjà présent, rien à faire :", SLUG);
    process.exit(0);
  }

  // Rubrique « Catalogue et NSN » : l'article de lancement parle du blog et de
  // la façon dont nous documentons les références — c'est son terrain.
  const [category] = await db
    .select({ id: blogCategories.id })
    .from(blogCategories)
    .where(eq(blogCategories.slug, "catalogue"))
    .limit(1);

  const reading = (text: string) => Math.max(1, Math.round(text.trim().split(/\s+/).filter(Boolean).length / 200));

  const [row] = await db
    .insert(blogPosts)
    .values({
      slug: SLUG,
      categoryId: category?.id ?? null,
      coverUrl: "/images/workshop.jpg",
      authorName: "Semel Savunma",
      status: "published",
      publishedAt: new Date(),
      featured: true,
      readingMinutes: reading(T.tr.body),
      tags: "blog, tedarik, üretim, kalite",
      titleTr: T.tr.title,
      titleFr: T.fr.title,
      titleEn: T.en.title,
      titleAr: T.ar.title,
      titleRu: T.ru.title,
      titleUk: T.uk.title,
      excerptTr: T.tr.excerpt,
      excerptFr: T.fr.excerpt,
      excerptEn: T.en.excerpt,
      excerptAr: T.ar.excerpt,
      excerptRu: T.ru.excerpt,
      excerptUk: T.uk.excerpt,
      bodyTr: T.tr.body,
      bodyFr: T.fr.body,
      bodyEn: T.en.body,
      bodyAr: T.ar.body,
      bodyRu: T.ru.body,
      bodyUk: T.uk.body,
      seoTitleTr: `${T.tr.title} | Semel Savunma`,
      seoTitleFr: `${T.fr.title} | Semel Savunma`,
      seoTitleEn: `${T.en.title} | Semel Savunma`,
      seoTitleAr: `${T.ar.title} | Semel Savunma`,
      seoTitleRu: `${T.ru.title} | Semel Savunma`,
      seoTitleUk: `${T.uk.title} | Semel Savunma`,
      seoDescTr: T.tr.excerpt,
      seoDescFr: T.fr.excerpt,
      seoDescEn: T.en.excerpt,
      seoDescAr: T.ar.excerpt,
      seoDescRu: T.ru.excerpt,
      seoDescUk: T.uk.excerpt,
    })
    .returning();

  console.log("Article publié :", row.slug, "|", row.readingMinutes, "min de lecture");
  process.exit(0);
}

main().catch((e) => {
  console.error("Échec :", e instanceof Error ? e.message : e);
  process.exit(1);
});
