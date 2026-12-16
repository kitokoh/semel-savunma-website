/**
 * Série « Catalogue et NSN » — trois articles, chacun rédigé dans les six langues.
 *
 * Sujet : le parcours d'une demande de pièce, du numéro lu sur une plaque à la
 * livraison. Les trois articles se lisent dans l'ordre mais tiennent seuls :
 *
 *   1. `nsn-nasil-okunur`            — lire et vérifier un NSN.
 *   2. `teklif-istegi-nasil-hazirlanir` — composer une demande de devis qui
 *      revient avec le bon prix et le bon délai du premier coup.
 *   3. `yanlis-referansin-maliyeti`  — ce que coûte réellement une référence
 *      erronée, et comment la détecter avant l'expédition.
 *
 * Règle de rédaction : aucun chiffre inventé. Les montants, pourcentages et
 * délais sont présentés comme des ordres de grandeur à mesurer chez le client,
 * jamais comme des statistiques Semel Savunma.
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { blogCategories, blogPosts } from "../drizzle/schema";
import { eq } from "drizzle-orm";

type Article = {
  slug: string;
  category: string;
  cover: string;
  tags: string;
  readingMinutes: number;
  tr: { title: string; excerpt: string; body: string };
  fr: { title: string; excerpt: string; body: string };
  en: { title: string; excerpt: string; body: string };
  ar: { title: string; excerpt: string; body: string };
  ru: { title: string; excerpt: string; body: string };
  uk: { title: string; excerpt: string; body: string };
};

const ARTICLES: Article[] = [
  // ── 1. Lire un NSN ────────────────────────────────────────────────────────
  {
    slug: "nsn-nasil-okunur",
    category: "catalogue",
    cover: "/images/warehouse.jpg",
    tags: "NSN, katalog, referans, FSC, NIIN",
    readingMinutes: 6,
    tr: {
      title: "NSN nasıl okunur: 13 hanenin anlattığı",
      excerpt:
        "NSN yalnızca bir stok numarası değil, bir sözleşmedir: hangi parçanın, hangi sınıfta, hangi ülke envanterinde tanımlandığını söyler. Okumayı adım adım gösteriyoruz.",
      body: `Bir parça talebi çoğu zaman plakadaki bir numarayla başlar. Bu numaranın doğru okunması, tedarik zincirinin en ucuz adımıdır — ve en çok atlananı. NSN'in yapısını bilmek, yanlış parçanın yola çıkmasını daha sipariş aşamasında engeller.

## NSN nedir

NSN (National Stock Number) 13 haneli bir stok numarasıdır. NATO ülkelerinde ortak kullanılır; bu yüzden aynı numaraya farklı ülkelerin kataloglarında rastlayabilirsiniz. Yapısı üç parçadan oluşur:

- **İlk 4 hane — FSC** (Federal Supply Classification): parçanın ait olduğu sınıf. Örneğin 43 sınıfı pompalar ve kompresörlerle, 25 sınıfı araç aksamlarıyla ilgilidir. Sınıf, parçanın ne olduğunu değil, hangi ailede sayıldığını söyler.
- **Sonraki 2 hane — ülke kodu**: numaranın hangi ülkenin stok sisteminde tanımlandığını belirtir. 00 ve 01 ABD sistemini gösterir.
- **Son 9 hane — NIIN** (National Item Identification Number): sınıf içindeki benzersiz numara. Parçanın kimliği buradadır.

Bir NSN'i okurken 4-2-9 gruplamasıyla ayırın: hangi sınıf, hangi ülke, hangi kimlik. Bu üç sorunun cevabı, aradığınızın gerçekten o parça olduğunu doğrulamanın ilk adımıdır.

## NSN ile üretici parça numarası arasındaki fark

İki numara aynı şeyi anlatmaz:

- **Üretici parça numarası (P/N)** üreticinin kendi içinde verdiği koddur. Aynı parça, farklı üreticilerde farklı kodlar taşır; bir üretici de zamanla kodunu değiştirebilir.
- **NSN** parçanın devlet envanterindeki kimliğidir ve birden çok üretici kodunu tek bir referansa bağlar.

Bu yüzden doğru soru «bu parçanın numarası ne?» değil, «bu parça hangi NSN altında tanımlı ve hangi üretici kodlarına karşılık geliyor?» olmalıdır. Elinizde yalnızca P/N varsa, NSN'e geçiş için parçanın kullanım yeri ve teknik tanımı gerekir.

## Adım adım kontrol

1. **Numarayı doğrulayın.** 13 hane olmalı; eksik veya fazla hane, çoğu zaman okuma hatasıdır.
2. **Sınıfı kontrol edin.** FSC, parçanın türüyle uyuşuyor mu? Uyuşmuyorsa numara başka bir parçaya aittir.
3. **Tanımı okuyun.** NSN'in resmî tanımı, parçanın adını ve temel özelliklerini verir. Tanım, kullanım yerinizle örtüşüyor mu?
4. **Platformu doğrulayın.** Aynı parça farklı platformlarda farklı kodlarla görünebilir. Kullanım yerini (araç, sistem, alt sistem) yazın.
5. **Değişebilirliği sorun.** Bir NSN başka bir numarayla değiştirilmiş (superseded) olabilir. Eski numarayla talep ettiğinizde, ikame edilen parçayı alırsınız — bunu bilmek isteyebilirsiniz.
6. **Kaynağı yazın.** Numarayı nereden okuduğunuzu belirtin: plaka, teknik doküman, eski fatura. Kaynak, şüpheli durumda ilk başvurulan yerdir.

## En sık yapılan üç hata

- **P/N ile NSN'i karıştırmak.** 13 hane beklenirken 7 haneli bir üretici kodu yazmak, talebi tanımsız bırakır.
- **Sınıfı atlamak.** Yalnızca numaraya bakıp tanımı okumamak; aynı NSN ailesindeki bir varyantı yanlışlıkla istemek.
- **Kullanım yerini yazmamak.** Numara doğru olsa bile, parçanın hangi sistemde kullanıldığı bilinmeden yedek seçimi doğrulanamaz.

## Elinizde numara yoksa

Bazı durumlarda plaka okunamaz veya numara silinmiştir. O zaman tedarik, şu bilgilerle başlar: parçanın fotoğrafı, ölçüleri, malzemesi, bağlandığı sistem, varsa teknik doküman ve eski sipariş kaydı. Bu bilgilerle NSN eşleştirmesi yapılabilir — ama numara bulunmadan hiçbir teklif kesinleşmez.

> Doğru numara, doğru parça, doğru zaman. Üçü birbirine bağlıdır ve ilk halka her zaman numaradır.`,
    },
    fr: {
      title: "Lire un NSN : ce que racontent ses 13 chiffres",
      excerpt:
        "Un NSN n’est pas qu’un numéro de stock : il dit quelle pièce est identifiée, dans quelle classe et dans l’inventaire de quel pays. Nous montrons comment le lire, étape par étape.",
      body: `Une demande de pièce commence presque toujours par un numéro lu sur une plaque. Lire ce numéro correctement est l’étape la moins chère de la chaîne d’approvisionnement — et la plus souvent sautée. Connaître la structure du NSN évite qu’une mauvaise pièce prenne la route, dès la commande.

## Qu’est-ce qu’un NSN

Un NSN (National Stock Number) est un numéro de stock à 13 chiffres, utilisé en commun par les pays de l’OTAN : le même numéro se retrouve donc dans les catalogues de plusieurs pays. Il se lit en trois parties :

- **Les 4 premiers chiffres — FSC** (Federal Supply Classification) : la classe à laquelle appartient la pièce. La classe 43 regroupe par exemple les pompes et compresseurs, la 25 les organes de véhicules. La classe ne dit pas ce qu’est la pièce, mais dans quelle famille elle est rangée.
- **Les 2 chiffres suivants — code pays** : dans quel système national le numéro a été attribué. 00 et 01 désignent le système américain.
- **Les 9 derniers chiffres — NIIN** (National Item Identification Number) : l’identifiant unique dans la classe. C’est là que se trouve l’identité de la pièce.

Lisez un NSN par groupes 4-2-9 : quelle classe, quel pays, quelle identité. Ces trois réponses sont le premier contrôle que ce que vous cherchez est bien cette pièce.

## NSN et référence constructeur : deux choses différentes

Les deux numéros ne disent pas la même chose :

- **La référence constructeur (P/N)** est le code attribué par un fabricant dans son propre système. La même pièce porte des codes différents chez des fabricants différents, et un fabricant peut changer son code avec le temps.
- **Le NSN** est l’identité de la pièce dans l’inventaire public, et il rattache plusieurs codes constructeur à une seule référence.

La bonne question n’est donc pas « quel est le numéro de cette pièce ? » mais « sous quel NSN cette pièce est-elle identifiée, et à quels codes constructeur correspond-il ? ». Si vous n’avez qu’un P/N, passer au NSN demande l’usage prévu et la description technique de la pièce.

## Le contrôle, étape par étape

1. **Vérifiez le nombre de chiffres.** Il en faut 13 ; un chiffre en trop ou en moins est presque toujours une erreur de lecture.
2. **Contrôlez la classe.** Le FSC correspond-il au type de pièce ? Sinon, le numéro appartient à autre chose.
3. **Lisez la désignation.** La désignation officielle du NSN donne le nom et les caractéristiques principales. Correspond-elle à votre usage ?
4. **Vérifiez la plateforme.** La même pièce peut apparaître sous des codes différents selon la plateforme. Notez l’usage : véhicule, système, sous-ensemble.
5. **Demandez la révision.** Un NSN peut avoir été remplacé par un autre (superseded). Commandé sous l’ancien numéro, vous recevez la pièce de remplacement — mieux vaut le savoir avant.
6. **Notez la source.** Indiquez d’où vient le numéro : plaque, document technique, ancienne facture. En cas de doute, c’est la première chose qu’on vérifie.

## Les trois erreurs les plus fréquentes

- **Confondre P/N et NSN.** Écrire un code constructeur à 7 chiffres là où 13 sont attendus laisse la demande sans référence exploitable.
- **Sauter la classe.** Regarder le seul numéro sans lire la désignation, et demander par erreur une variante de la même famille.
- **Omettre l’usage.** Même avec un numéro juste, le choix de la pièce de rechange ne peut pas être confirmé sans savoir dans quel système elle sert.

## Et si vous n’avez pas le numéro

Il arrive que la plaque soit illisible ou que le numéro ait été effacé. L’approvisionnement part alors des éléments suivants : photo de la pièce, dimensions, matière, système sur lequel elle se monte, document technique et trace d’une commande précédente s’il en existe. Ces éléments permettent de retrouver le NSN — mais aucun devis n’est ferme tant que le numéro n’est pas établi.

> La bonne référence, la bonne pièce, au bon moment. Les trois sont liées, et le premier maillon est toujours le numéro.`,
    },
    en: {
      title: "Reading an NSN: what its 13 digits say",
      excerpt:
        "An NSN is more than a stock number: it says which part is identified, in which class and in whose inventory. Here is how to read it, step by step.",
      body: `A part request almost always starts with a number read off a plate. Reading that number correctly is the cheapest step in the supply chain — and the one most often skipped. Knowing the structure of an NSN stops a wrong part from shipping, right at the order.

## What an NSN is

An NSN (National Stock Number) is a 13-digit stock number shared by NATO countries, so the same number appears in several national catalogues. It reads in three parts:

- **First 4 digits — FSC** (Federal Supply Classification): the class the part belongs to. Class 43 covers pumps and compressors, class 25 vehicle components. The class does not say what the part is, but which family it is filed under.
- **Next 2 digits — country code**: the national stock system that assigned the number. 00 and 01 denote the US system.
- **Last 9 digits — NIIN** (National Item Identification Number): the unique identifier within the class. This is where the part's identity sits.

Read an NSN in 4-2-9 groups: which class, which country, which identity. Those three answers are the first check that what you are looking for is this part.

## NSN and manufacturer part number are not the same

The two numbers do not say the same thing:

- **The manufacturer part number (P/N)** is the code a maker assigns inside its own system. The same part carries different codes at different makers, and a maker may change its code over time.
- **The NSN** is the part's identity in the public inventory, and it ties several manufacturer codes to one reference.

So the right question is not "what is this part's number?" but "under which NSN is this part identified, and which manufacturer codes does it match?". If you only hold a P/N, moving to an NSN needs the intended use and the technical description.

## The check, step by step

1. **Check the digit count.** It must be 13; one too many or too few is nearly always a reading error.
2. **Check the class.** Does the FSC match the kind of part? If not, the number belongs to something else.
3. **Read the designation.** The NSN's official designation gives the name and main characteristics. Does it match your use?
4. **Verify the platform.** The same part may appear under different codes by platform. Note where it is used: vehicle, system, sub-assembly.
5. **Ask about revisions.** An NSN may have been superseded. Ordering under the old number gets you the replacement — better to know beforehand.
6. **Note the source.** Record where the number came from: plate, technical document, old invoice. When something is in doubt, that is checked first.

## The three most common mistakes

- **Mixing up P/N and NSN.** Writing a 7-digit maker code where 13 digits are expected leaves the request with no usable reference.
- **Skipping the class.** Looking at the number alone without reading the designation, and ordering a variant of the same family by mistake.
- **Omitting the application.** Even with a correct number, the choice of spare cannot be confirmed without knowing which system it serves.

## When you have no number

Sometimes the plate is unreadable or the number has worn off. Sourcing then starts from: a photo of the part, its dimensions, its material, the system it mounts on, a technical document, and the trace of a previous order if one exists. Those elements allow the NSN to be matched — but no quotation is firm until the number is established.

> The right reference, the right part, at the right time. The three are linked, and the first link is always the number.`,
    },
    ar: {
      title: "كيف يُقرأ NSN: ماذا تخبرنا خاناته الثلاث عشرة",
      excerpt:
        "NSN ليس مجرد رقم مخزون: يحدد أي قطعة، وفي أي صنف، وفي جرد أي بلد. نوضح كيفية قراءته خطوة بخطوة.",
      body: `يبدأ طلب القطعة غالبًا برقم يُقرأ من لوحة معدنية. وقراءة هذا الرقم بشكل صحيح هي أرخص خطوة في سلسلة التوريد — وأكثرها إغفالًا. ومعرفة بنية NSN تمنع شحن القطعة الخطأ من مرحلة الطلب.

## ما هو NSN

NSN (رقم المخزون الوطني) رقم من 13 خانة تستخدمه دول الناتو بشكل مشترك، لذلك يظهر الرقم نفسه في كتالوجات عدة دول. ويُقرأ على ثلاثة أجزاء:

- **الخانات الأربع الأولى — FSC** (تصنيف التوريد الفدرالي): الصنف الذي تنتمي إليه القطعة. الصنف 43 يشمل المضخات والضواغط، والصنف 25 أجزاء المركبات. والصنف لا يقول ما هي القطعة، بل في أي عائلة تُصنَّف.
- **الخانتان التاليتان — رمز البلد**: نظام المخزون الوطني الذي منح الرقم. 00 و01 تعنيان النظام الأمريكي.
- **التسع خانات الأخيرة — NIIN** (رقم تعريف القطعة الوطني): المعرّف الفريد داخل الصنف. وهنا تكمن هوية القطعة.

اقرأ NSN بمجموعات 4-2-9: أي صنف، أي بلد، أي هوية. وهذه الأجوبة الثلاثة هي أول تحقق من أن ما تبحث عنه هو هذه القطعة.

## NSN ورقم القطعة لدى المصنع ليسا الشيء نفسه

الرقمان لا يقولان الشيء نفسه:

- **رقم القطعة لدى المصنع (P/N)** رمز يمنحه المصنع داخل نظامه. والقطعة نفسها تحمل رموزًا مختلفة عند مصنعين مختلفين، وقد يغيّر المصنع رمزه بمرور الوقت.
- **NSN** هو هوية القطعة في الجرد العام، ويجمع عدة رموز مصنعين في مرجع واحد.

لذلك السؤال الصحيح ليس «ما رقم هذه القطعة؟» بل «تحت أي NSN تُعرَّف هذه القطعة، وأي رموز المصنعين تقابلها؟». وإذا كان لديك P/N فقط، فإن الانتقال إلى NSN يتطلب الاستخدام المقصود والوصف الفني.

## التحقق خطوة بخطوة

1. **تحقق من عدد الخانات.** يجب أن تكون 13؛ وخانة زائدة أو ناقصة غالبًا خطأ في القراءة.
2. **تحقق من الصنف.** هل يتوافق FSC مع نوع القطعة؟ إن لم يكن، فالرقم يخص قطعة أخرى.
3. **اقرأ التعريف.** يعطي التعريف الرسمي لـ NSN اسم القطعة وخصائصها الأساسية. هل يتوافق مع استخدامك؟
4. **تحقق من المنصة.** قد تظهر القطعة نفسها برموز مختلفة حسب المنصة. اذكر مكان الاستخدام: مركبة، نظام، مجموعة فرعية.
5. **اسأل عن الإحلال.** قد يكون NSN قد استُبدل بآخر. والطلب بالرقم القديم يجلب القطعة البديلة — والأفضل معرفة ذلك مسبقًا.
6. **سجّل المصدر.** اذكر من أين قرأت الرقم: لوحة، مستند فني، فاتورة قديمة. والمصدر هو أول ما يُراجع عند الشك.

## الأخطاء الثلاثة الأكثر شيوعًا

- **الخلط بين P/N وNSN.** كتابة رمز مصنع من 7 خانات حيث يُتوقع 13 يترك الطلب دون مرجع قابل للاستخدام.
- **تخطي الصنف.** النظر إلى الرقم وحده دون قراءة التعريف، وطلب نسخة مختلفة من العائلة نفسها بالخطأ.
- **إغفال الاستخدام.** حتى مع رقم صحيح، لا يمكن تأكيد اختيار قطعة الغيار دون معرفة النظام الذي تخدمه.

## إذا لم يكن لديك الرقم

أحيانًا تكون اللوحة غير مقروءة أو الرقم ممحوًا. يبدأ التوريد حينها من: صورة القطعة، وأبعادها، ومادتها، والنظام الذي تُركَّب عليه، ومستند فني، وأثر طلب سابق إن وُجد. هذه العناصر تتيح مطابقة NSN — لكن لا عرض سعر نهائي قبل إثبات الرقم.

> المرجع الصحيح، القطعة الصحيحة، في الوقت الصحيح. الثلاثة مترابطة، والحلقة الأولى هي الرقم دائمًا.`,
    },
    ru: {
      title: "Как читать NSN: что говорят его 13 цифр",
      excerpt:
        "NSN — не просто номер запаса: он говорит, какая деталь определена, в каком классе и в чьей номенклатуре. Разбираем чтение шаг за шагом.",
      body: `Запрос на деталь почти всегда начинается с номера, прочитанного с таблички. Правильно прочитать этот номер — самый дешёвый шаг в цепочке поставок и самый часто пропускаемый. Знание структуры NSN не даёт неверной детали уйти в путь ещё на этапе заказа.

## Что такое NSN

NSN (National Stock Number) — 13-значный номер запаса, общий для стран НАТО, поэтому один и тот же номер встречается в каталогах разных стран. Он читается по трём частям:

- **Первые 4 цифры — FSC** (классификация федерального снабжения): класс, к которому относится деталь. Класс 43 объединяет насосы и компрессоры, класс 25 — узлы транспортных средств. Класс говорит не о том, что это за деталь, а о том, в какое семейство она отнесена.
- **Следующие 2 цифры — код страны**: в какой национальной системе запаса присвоен номер. 00 и 01 означают систему США.
- **Последние 9 цифр — NIIN** (национальный идентификационный номер изделия): уникальный идентификатор внутри класса. Здесь и находится идентичность детали.

Читайте NSN группами 4-2-9: какой класс, какая страна, какая идентичность. Эти три ответа — первая проверка того, что вы ищете именно эту деталь.

## NSN и номер детали у производителя — не одно и то же

Два номера говорят о разном:

- **Номер детали у производителя (P/N)** — код, который производитель присваивает внутри своей системы. Одна и та же деталь у разных производителей имеет разные коды, и производитель может со временем код изменить.
- **NSN** — идентичность детали в общей номенклатуре; он связывает несколько кодов производителей с одним обозначением.

Поэтому правильный вопрос не «какой номер у этой детали?», а «под каким NSN эта деталь определена и каким кодам производителей он соответствует?». Если у вас только P/N, для перехода к NSN нужны назначение и техническое описание детали.

## Проверка по шагам

1. **Проверьте число цифр.** Их должно быть 13; лишняя или недостающая цифра почти всегда ошибка чтения.
2. **Проверьте класс.** Соответствует ли FSC типу детали? Если нет, номер принадлежит другому изделию.
3. **Прочитайте обозначение.** Официальное обозначение NSN даёт название и основные характеристики. Совпадает ли оно с вашим применением?
4. **Уточните платформу.** Одна и та же деталь может встречаться под разными кодами на разных платформах. Укажите место применения: машина, система, узел.
5. **Спросите о замене.** NSN мог быть заменён другим (superseded). Заказывая по старому номеру, вы получите заменяющую деталь — лучше знать об этом заранее.
6. **Запишите источник.** Укажите, откуда прочитан номер: табличка, технический документ, старый счёт. Источник — первое, что проверяют при сомнении.

## Три самые частые ошибки

- **Путать P/N и NSN.** Записать 7-значный код производителя там, где ждут 13 цифр, — значит оставить запрос без пригодного обозначения.
- **Пропустить класс.** Смотреть только на номер, не читая обозначение, и случайно заказать вариант того же семейства.
- **Не указать применение.** Даже при верном номере выбор запасной детали нельзя подтвердить, не зная, в какой системе она работает.

## Если номера нет

Бывает, что табличка нечитаема или номер стёрт. Тогда поставка начинается с: фотографии детали, её размеров, материала, системы, на которую она ставится, технического документа и следа предыдущего заказа, если он есть. Эти данные позволяют подобрать NSN — но ни одно предложение не является твёрдым, пока номер не установлен.

> Верное обозначение, верная деталь, в срок. Три вещи связаны, и первое звено — всегда номер.`,
    },
    uk: {
      title: "Як читати NSN: що кажуть його 13 цифр",
      excerpt:
        "NSN — не просто номер запасу: він каже, яка деталь визначена, у якому класі та в чиїй номенклатурі. Розбираємо читання крок за кроком.",
      body: `Запит на деталь майже завжди починається з номера, прочитаного з таблички. Правильно прочитати цей номер — найдешевший крок у ланцюгу постачання і найчастіше пропущений. Знання структури NSN не дає хибній деталі вирушити в дорогу ще на етапі замовлення.

## Що таке NSN

NSN (National Stock Number) — 13-значний номер запасу, спільний для країн НАТО, тому той самий номер трапляється в каталогах різних країн. Він читається за трьома частинами:

- **Перші 4 цифри — FSC** (класифікація федерального постачання): клас, до якого належить деталь. Клас 43 об'єднує насоси й компресори, клас 25 — вузли транспортних засобів. Клас говорить не про те, що це за деталь, а про те, до якої родини її віднесено.
- **Наступні 2 цифри — код країни**: у якій національній системі запасу присвоєно номер. 00 і 01 означають систему США.
- **Останні 9 цифр — NIIN** (національний ідентифікаційний номер виробу): унікальний ідентифікатор у межах класу. Саме тут міститься ідентичність деталі.

Читайте NSN групами 4-2-9: який клас, яка країна, яка ідентичність. Ці три відповіді — перша перевірка того, що ви шукаєте саме цю деталь.

## NSN і номер деталі у виробника — не те саме

Два номери кажуть про різне:

- **Номер деталі у виробника (P/N)** — код, який виробник присвоює всередині своєї системи. Та сама деталь у різних виробників має різні коди, і виробник може з часом код змінити.
- **NSN** — ідентичність деталі в загальній номенклатурі; він пов'язує кілька кодів виробників з одним позначенням.

Тому правильне запитання не «який номер у цієї деталі?», а «під яким NSN цю деталь визначено і яким кодам виробників він відповідає?». Якщо у вас лише P/N, для переходу до NSN потрібні призначення та технічний опис деталі.

## Перевірка крок за кроком

1. **Перевірте кількість цифр.** Їх має бути 13; зайва або відсутня цифра майже завжди помилка читання.
2. **Перевірте клас.** Чи відповідає FSC типу деталі? Якщо ні, номер належить іншому виробу.
3. **Прочитайте позначення.** Офіційне позначення NSN дає назву й основні характеристики. Чи збігається воно з вашим застосуванням?
4. **Уточніть платформу.** Та сама деталь може траплятися під різними кодами на різних платформах. Укажіть місце застосування: машина, система, вузол.
5. **Запитайте про заміну.** NSN міг бути замінений іншим (superseded). Замовляючи за старим номером, ви отримаєте замінну деталь — краще знати про це заздалегідь.
6. **Запишіть джерело.** Укажіть, звідки прочитано номер: табличка, технічний документ, старий рахунок. Джерело — перше, що перевіряють за сумніву.

## Три найпоширеніші помилки

- **Плутати P/N і NSN.** Записати 7-значний код виробника там, де очікують 13 цифр, — означає залишити запит без придатного позначення.
- **Пропустити клас.** Дивитися лише на номер, не читаючи позначення, і випадково замовити варіант тієї самої родини.
- **Не вказати застосування.** Навіть за правильного номера вибір запасной деталі не можна підтвердити, не знаючи, у якій системі вона працює.

## Якщо номера немає

Буває, що табличка нечитабельна або номер стертий. Тоді постачання починається з: фотографії деталі, її розмірів, матеріалу, системи, на яку вона встановлюється, технічного документа та сліду попереднього замовлення, якщо він є. Ці дані дозволяють підібрати NSN — але жодна пропозиція не є остаточною, поки номер не встановлено.

> Правильне позначення, правильна деталь, у строк. Три речі пов'язані, і перша ланка — завжди номер.`,
    },
  },
  // ── 2. Demande de devis ───────────────────────────────────────────────────
  {
    slug: "teklif-istegi-nasil-hazirlanir",
    category: "catalogue",
    cover: "/images/metrology.jpg",
    tags: "teklif, RFQ, teknik dosya, teslim",
    readingMinutes: 5,
    tr: {
      title: "Teklif isteği nasıl hazırlanır: altı bilgi",
      excerpt:
        "Bir teklifin gecikmesi çoğu zaman fiyat çalışmasından değil, eksik bilgiden kaynaklanır. İyi bir talep altı bilgiyi taşır; hangileri olduğunu ve neden gerektiğini açıklıyoruz.",
      body: `Aynı parça için iki talep gönderildiğini düşünün. Birincisi «1 adet hidrolik pompa», ikincisi numarası, kullanım yeri, teslim adresi ve teknik dokümanıyla yazılmış bir talep. İkincisi neden daha hızlı ve daha doğru cevap alır? Çünkü teklif, bilgiyle yazılır.

## Teklif neden gecikir

Gecikmenin nedeni genellikle fiyat çalışması değildir. Sıralama şöyledir: numara belirsiz, kullanım yeri yazılmamış, adet ve teslim yeri eksik, teknik doküman yok. Her eksik bilgi bir soru üretir; her soru bir gün ekler.

## Altı bilgi

1. **Numara.** NSN, üretici parça numarası veya her ikisi. Numara yoksa parçanın fotoğrafı, ölçüleri ve bağlandığı sistem.
2. **Tanım.** Parçanın adı ve kısa teknik tanımı. Numara ile tanım birbirini doğrular.
3. **Kullanım yeri.** Hangi araç, sistem veya alt sistemde kullanılıyor. Aynı numara farklı platformlarda farklı yedek seçimine yol açabilir.
4. **Adet.** Tek seferlik mi, düzenli mi? Yıllık tüketim bilgisi, fiyat ve tedarik stratejisini doğrudan etkiler.
5. **Teslim.** Teslim adresi, ülke ve istenen tarih. Gümrük ve nakliye süresi toplam sürenin parçasıdır.
6. **Varsa doküman.** Teknik resim, fotoğraf, eski fatura, sertifika şartı. Belge varsa, tahmin yapılmaz.

## Adet ve teslim: fiyatı belirleyen iki bilgi

Bir parçanın fiyatı yalnızca parçanın fiyatı değildir. İçinde sipariş hazırlama, paketleme, nakliye, gümrük ve kalite kontrol vardır. Bu yüzden:

- **Tek adetlik talep** ile **yıllık çerçeve talep** aynı birim fiyatı vermez.
- **Teslim tarihi belirtilmeyen** talep, en hızlı değil en uygun seçeneği getirir; acil ihtiyaçta bu fark önemlidir.
- **Teslim yeri yazılmayan** talep, nakliye kalemi olmadan fiyatlanır ve sonradan değişir.

## Teknik doküman neden istenir

Teknik resim veya veri sayfası varsa, teklif tahmine dayanmaz. Belgede tolerans, malzeme ve yüzey işlemi yazıyorsa, muadil önerilirken bunlar korunur. Belge yoksa, muadil önerisi daha temkinli olur ve doğrulama adımı eklenir.

## Talebi göndermeden önce kontrol listesi

- Numara 13 hane mi (NSN) veya üretici koduyla uyumlu mu?
- Tanım numarayla örtüşüyor mu?
- Kullanım yeri yazıldı mı?
- Adet ve teslim adresi net mi?
- İstenen tarih var mı?
- Varsa doküman eklendi mi?

Altı maddenin hepsi doluysa, teklif genellikle tek turda kesinleşir.

> Eksik bilgi, gecikmenin en pahalı biçimidir: ne stokta görünür ne de faturada.`,
    },
    fr: {
      title: "Préparer une demande de devis : six informations",
      excerpt:
        "Un devis arrive en retard rarement à cause du calcul du prix, souvent à cause d’une information manquante. Une bonne demande en porte six ; voici lesquelles et pourquoi.",
      body: `Imaginez deux demandes pour la même pièce. La première dit « 1 pompe hydraulique ». La seconde donne la référence, l’usage, l’adresse de livraison et le document technique. Pourquoi la seconde obtient-elle une réponse plus rapide et plus juste ? Parce qu’un devis se rédige avec des informations.

## Pourquoi un devis est en retard

La cause n’est généralement pas le calcul du prix. L’ordre réel est : référence incertaine, usage non précisé, quantité et lieu de livraison absents, document technique manquant. Chaque information manquante produit une question ; chaque question ajoute un jour.

## Les six informations

1. **La référence.** NSN, référence constructeur, ou les deux. Sans référence : photo de la pièce, dimensions et système sur lequel elle se monte.
2. **La désignation.** Le nom de la pièce et une description technique courte. La référence et la désignation se vérifient l’une l’autre.
3. **L’usage.** Sur quel véhicule, système ou sous-ensemble la pièce sert. Une même référence peut conduire à des choix de rechange différents selon la plateforme.
4. **La quantité.** Ponctuelle ou récurrente ? La consommation annuelle influence directement le prix et la stratégie d’approvisionnement.
5. **La livraison.** Adresse, pays et date souhaitée. Les délais de douane et de transport font partie du délai total.
6. **Le document, s’il existe.** Plan technique, photo, ancienne facture, exigence de certificat. Quand un document existe, on ne devine pas.

## Quantité et livraison : les deux informations qui font le prix

Le prix d’une pièce n’est pas seulement le prix de la pièce. Il contient la préparation de commande, l’emballage, le transport, la douane et le contrôle qualité. D’où trois conséquences :

- Une demande **à l’unité** et une demande **annuelle cadre** ne donnent pas le même prix unitaire.
- Une demande **sans date** de livraison ramène l’option la moins chère, pas la plus rapide — la différence compte en urgence.
- Une demande **sans lieu** de livraison est chiffrée sans le transport, puis change ensuite.

## Pourquoi le document technique est demandé

Avec un plan ou une fiche technique, le devis ne repose pas sur une estimation. Si le document indique tolérances, matière et traitement de surface, ils sont conservés dans une proposition d’équivalent. Sans document, la proposition d’équivalent est plus prudente et une étape de validation s’ajoute.

## Liste à vérifier avant d’envoyer

- La référence fait-elle 13 chiffres (NSN) ou correspond-elle à un code constructeur ?
- La désignation correspond-elle à la référence ?
- L’usage est-il indiqué ?
- La quantité et l’adresse de livraison sont-elles claires ?
- Une date souhaitée est-elle mentionnée ?
- Le document est-il joint s’il existe ?

Si les six lignes sont remplies, le devis se ferme généralement en un seul échange.

> Une information manquante est la forme la plus coûteuse du retard : elle n’apparaît ni dans le stock, ni sur la facture.`,
    },
    en: {
      title: "Preparing a quotation request: six details",
      excerpt:
        "A quotation is late rarely because of pricing, often because a detail is missing. A good request carries six; here they are, and why each matters.",
      body: `Picture two requests for the same part. The first says "1 hydraulic pump". The second gives the reference, the application, the delivery address and the technical document. Why does the second get a faster and more accurate answer? Because a quotation is written with details.

## Why a quotation is late

The cause is usually not pricing. The real order is: uncertain reference, missing application, no quantity or delivery place, no technical document. Every missing detail produces a question; every question adds a day.

## The six details

1. **The reference.** NSN, manufacturer part number, or both. Without a reference: a photo of the part, its dimensions and the system it mounts on.
2. **The designation.** The part's name and a short technical description. Reference and designation check each other.
3. **The application.** On which vehicle, system or sub-assembly the part serves. The same reference can lead to different spare choices by platform.
4. **The quantity.** One-off or recurring? Annual consumption directly affects price and sourcing strategy.
5. **The delivery.** Address, country and required date. Customs and transport time are part of the total lead time.
6. **The document, if any.** Drawing, photo, previous invoice, certificate requirement. When a document exists, nobody guesses.

## Quantity and delivery: the two details that set the price

A part's price is not only the part's price. It includes order preparation, packing, transport, customs and quality control. Hence three consequences:

- A **single-unit** request and an **annual framework** request do not give the same unit price.
- A request **without a date** brings the cheapest option, not the fastest — the difference matters in an emergency.
- A request **without a delivery place** is priced without transport, then changes.

## Why the technical document is asked for

With a drawing or a data sheet, the quotation does not rest on an estimate. If the document states tolerances, material and surface treatment, they are kept in an equivalent proposal. Without a document, the equivalent proposal is more cautious and a validation step is added.

## Checklist before sending

- Does the reference have 13 digits (NSN), or does it match a manufacturer code?
- Does the designation match the reference?
- Is the application stated?
- Are the quantity and delivery address clear?
- Is a required date mentioned?
- Is the document attached where one exists?

With all six filled, a quotation usually closes in a single exchange.

> A missing detail is the most expensive form of delay: it shows neither in stock nor on the invoice.`,
    },
    ar: {
      title: "كيف تُعدّ طلب عرض سعر: ست معلومات",
      excerpt:
        "يتأخر عرض السعر نادرًا بسبب حساب الثمن، وغالبًا بسبب معلومة ناقصة. الطلب الجيد يحمل ست معلومات؛ نوضحها ولماذا تلزم.",
      body: `تخيّل طلبين للقطعة نفسها. الأول يقول «مضخة هيدروليكية واحدة»، والثاني يذكر المرجع ومكان الاستخدام وعنوان التسليم والمستند الفني. لماذا يحصل الثاني على جواب أسرع وأدق؟ لأن عرض السعر يُكتب بالمعلومات.

## لماذا يتأخر عرض السعر

السبب عادةً ليس حساب الثمن. الترتيب الفعلي هو: مرجع غير مؤكد، مكان استخدام غير مذكور، كمية وعنوان تسليم ناقصان، مستند فني مفقود. كل معلومة ناقصة تُنتج سؤالًا، وكل سؤال يضيف يومًا.

## المعلومات الست

1. **المرجع.** NSN أو رقم القطعة لدى المصنع أو كليهما. وبلا مرجع: صورة القطعة وأبعادها والنظام الذي تُركَّب عليه.
2. **التعريف.** اسم القطعة ووصف فني قصير. والمرجع والتعريف يتحقق أحدهما بالآخر.
3. **مكان الاستخدام.** في أي مركبة أو نظام أو مجموعة فرعية تُستخدم. المرجع نفسه قد يؤدي إلى اختيارات مختلفة لقطعة الغيار حسب المنصة.
4. **الكمية.** مرة واحدة أم متكررة؟ الاستهلاك السنوي يؤثر مباشرة في الثمن واستراتيجية التوريد.
5. **التسليم.** العنوان والبلد والتاريخ المطلوب. ومدة التخليص والنقل جزء من المدة الإجمالية.
6. **المستند إن وُجد.** رسم فني أو صورة أو فاتورة قديمة أو شرط شهادة. فحين يوجد المستند لا يُخمَّن شيء.

## الكمية والتسليم: المعلومتان اللتان تحددان الثمن

ثمن القطعة ليس ثمن القطعة وحده. فيه تحضير الطلب والتغليف والنقل والتخليص ومراقبة الجودة. ومن هنا ثلاث نتائج:

- طلب **لوحدة واحدة** وطلب **إطاري سنوي** لا يعطيان السعر نفسه للوحدة.
- طلب **بلا تاريخ** تسليم يجلب الخيار الأرخص لا الأسرع — والفرق مهم في الحاجة العاجلة.
- طلب **بلا مكان** تسليم يُسعَّر دون النقل ثم يتغير لاحقًا.

## لماذا يُطلب المستند الفني

مع الرسم أو ورقة البيانات لا يقوم العرض على التقدير. وإذا ذكر المستند التفاوتات والمادة ومعالجة السطح، حُفظت في اقتراح البديل. وبلا مستند يكون اقتراح البديل أكثر حذرًا وتُضاف خطوة تحقق.

## قائمة تحقق قبل الإرسال

- هل المرجع من 13 خانة (NSN) أو مطابق لرمز مصنع؟
- هل يتوافق التعريف مع المرجع؟
- هل مكان الاستخدام مذكور؟
- هل الكمية وعنوان التسليم واضحان؟
- هل التاريخ المطلوب مذكور؟
- هل المستند مرفق إن وُجد؟

إذا امتلأت الأسطر الستة، يُقفل عرض السعر عادةً في مراسلة واحدة.

> المعلومة الناقصة هي أغلى صور التأخير: لا تظهر في المخزون ولا في الفاتورة.`,
    },
    ru: {
      title: "Как подготовить запрос предложения: шесть данных",
      excerpt:
        "Предложение опаздывает редко из-за расчёта цены, чаще из-за недостающих данных. Хороший запрос несёт шесть; какие именно и почему — разбираем.",
      body: `Представьте два запроса на одну деталь. Первый: «1 гидравлический насос». Второй: с обозначением, местом применения, адресом доставки и техническим документом. Почему второй получает более быстрый и точный ответ? Потому что предложение пишется из данных.

## Почему предложение опаздывает

Причина обычно не в расчёте цены. Реальный порядок: неясное обозначение, не указано применение, нет количества и места доставки, нет технического документа. Каждый недостающий пункт порождает вопрос; каждый вопрос добавляет день.

## Шесть данных

1. **Обозначение.** NSN, номер детали у производителя или оба. Без номера: фото детали, размеры и система, на которую она ставится.
2. **Наименование.** Название детали и краткое техническое описание. Обозначение и наименование проверяют друг друга.
3. **Применение.** На какой машине, в какой системе или узле служит деталь. Одно обозначение может вести к разным вариантам запасной детали по платформе.
4. **Количество.** Разово или регулярно? Годовое потребление напрямую влияет на цену и стратегию поставок.
5. **Доставка.** Адрес, страна и требуемая дата. Таможня и перевозка — часть общего срока.
6. **Документ, если есть.** Чертёж, фото, старый счёт, требование сертификата. Когда документ есть, никто не гадает.

## Количество и доставка: два пункта, которые делают цену

Цена детали — не только цена детали. В неё входят подготовка заказа, упаковка, перевозка, таможня и контроль качества. Отсюда три следствия:

- Запрос **на одну единицу** и **годовой рамочный** запрос не дают одинаковой цены за единицу.
- Запрос **без даты** приносит самый дешёвый вариант, а не самый быстрый — в срочной ситуации разница важна.
- Запрос **без места** доставки считается без перевозки, а затем меняется.

## Зачем нужен технический документ

С чертежом или паспортом изделия предложение не опирается на оценку. Если в документе указаны допуски, материал и обработка поверхности, они сохраняются в предложении аналога. Без документа предложение аналога осторожнее, и добавляется этап подтверждения.

## Проверка перед отправкой

- Обозначение из 13 цифр (NSN) или соответствует коду производителя?
- Совпадает ли наименование с обозначением?
- Указано ли применение?
- Понятны ли количество и адрес доставки?
- Указана ли желаемая дата?
- Приложен ли документ, если он есть?

Если все шесть строк заполнены, предложение обычно закрывается в один обмен.

> Недостающие данные — самая дорогая форма задержки: их не видно ни на складе, ни в счёте.`,
    },
    uk: {
      title: "Як підготувати запит пропозиції: шість даних",
      excerpt:
        "Пропозиція запізнюється рідко через розрахунок ціни, частіше через брак даних. Добрий запит несе шість; які саме і чому — розбираємо.",
      body: `Уявіть два запити на одну деталь. Перший: «1 гідравлічний насос». Другий: із позначенням, місцем застосування, адресою доставки й технічним документом. Чому другий отримує швидшу й точнішу відповідь? Бо пропозиція пишеться з даних.

## Чому пропозиція запізнюється

Причина зазвичай не в розрахунку ціни. Реальний порядок: неясне позначення, не вказано застосування, немає кількості й місця доставки, немає технічного документа. Кожен відсутній пункт породжує запитання; кожне запитання додає день.

## Шість даних

1. **Позначення.** NSN, номер деталі у виробника або обидва. Без номера: фото деталі, розміри й система, на яку вона встановлюється.
2. **Найменування.** Назва деталі й короткий технічний опис. Позначення й найменування перевіряють одне одного.
3. **Застосування.** На якій машині, у якій системі чи вузлі служить деталь. Одне позначення може вести до різних варіантів запасної деталі за платформою.
4. **Кількість.** Разово чи регулярно? Річне споживання прямо впливає на ціну й стратегію постачання.
5. **Доставка.** Адреса, країна й потрібна дата. Митниця й перевезення — частина загального строку.
6. **Документ, якщо є.** Креслення, фото, старий рахунок, вимога сертифіката. Коли документ є, ніхто не вгадує.

## Кількість і доставка: два пункти, що роблять ціну

Ціна деталі — не лише ціна деталі. У ній підготовка замовлення, пакування, перевезення, митниця й контроль якості. Звідси три наслідки:

- Запит **на одну одиницю** і **річний рамковий** запит не дають однакової ціни за одиницю.
- Запит **без дати** дає найдешевший варіант, а не найшвидший — у терміновій ситуації різниця важлива.
- Запит **без місця** доставки рахується без перевезення, а потім змінюється.

## Навіщо потрібен технічний документ

З кресленням або паспортом виробу пропозиція не спирається на оцінку. Якщо в документі вказані допуски, матеріал і обробка поверхні, вони зберігаються в пропозиції аналога. Без документа пропозиція аналога обережніша, і додається етап підтвердження.

## Перевірка перед відправленням

- Позначення з 13 цифр (NSN) або відповідає коду виробника?
- Чи збігається найменування з позначенням?
- Чи вказано застосування?
- Чи зрозумілі кількість і адреса доставки?
- Чи вказана бажана дата?
- Чи додано документ, якщо він є?

Якщо всі шість рядків заповнені, пропозиція зазвичай закривається в один обмін.

> Відсутні дані — найдорожча форма затримки: їх не видно ні на складі, ні в рахунку.`,
    },
  },
  // ── 3. Coût d'une référence erronée ───────────────────────────────────────
  {
    slug: "yanlis-referansin-maliyeti",
    category: "catalogue",
    cover: "/images/workshop.jpg",
    tags: "referans, hata, iade, duruş",
    readingMinutes: 5,
    tr: {
      title: "Yanlış referansın maliyeti nerede birikir?",
      excerpt:
        "Yanlış numarayla gelen parçanın bedeli faturadaki tutar değildir. Maliyet; iade, duruş, yeniden sipariş ve müşteri güveninde birikir. Nerelerde oluştuğunu ve erken nasıl yakalandığını anlatıyoruz.",
      body: `Yanlış referansla sipariş edilen bir parça, faturadaki tutardan çok daha pahalıya mal olur. Görünen kısım faturanın kendisi; görünmeyen kısım ise hiçbir kalemde durmayan sürelerdir. Bu yazıda maliyetin nerelerde biriktiğini ve hatanın hangi adımda yakalanabileceğini anlatıyoruz.

## Faturanın ötesindeki dört kalem

**1. İade ve yeniden gönderim.** Parçayı geri göndermek, tekrar sipariş etmek, gümrükten yeniden geçirmek — her biri ayrı bir süre. Hata sınır ötesiyse, bu süre haftayla ölçülür ve hiçbir faturada görünmez.

**2. Duruş.** Parçanın takılması bekleyen bir araç veya bir hat her gün bekler. Duruş süresini para birimine çevirmek için şu soruyu sorun: «bu parça takılmadığı sürece günlük kaybı ne?» Cevap, iade maliyetinden büyükse, asıl maliyet iade değildir.

**3. İki kez yapılan iş.** Teklifin yeniden hazırlanması, siparişin yeniden açılması, taşımanın yeniden düzenlenmesi. Bunlar kimsenin durumdan ayrı saymadığı ama tekrarlanan kalemlerdir.

**4. Güven.** Yanlış parça teslim eden bir tedarikçiden sonraki her sipariş farklı ele alınır: ekstra doğrulama, ekstra teyit, ekstra süre. Bu, en çok görünen ve en zor geri kazanılan maliyettir.

## Hata hangi adımda yakalanabilir

Maliyetin büyüklüğü, hatanın yakalandığı yere bağlıdır:

- **Talep aşamasında** numarayı ve tanımı birlikte okumak **en ucuz** düzeltmedir.
- **Teklif aşamasında** numaranın değişilmiş (superseded) olup olmadığını kontrol etmek neredeyse bedavadır.
- **Sipariş onayında** kullanım yeri teyit edilmeden sevk edilirse, yakalama artık kargo aşamasına kalır.
- **Teslimden sonra** geri dönüş süresi en uzundur.

## Bir örnek: hidrolik pompa

Bu, sektörde en sık anlatılan hatadır ve neden böyle olduğu öğreticidir. «Hidrolik pompa» bir sınıftır, bir parça değil. Aynı sınıf ya da aynı isim yüzlerce farklı ürünü kapsar: farklı debi, farklı basınç, farklı bağlantı ölçüsü, farklı dönüş yönü. Bir NSN okunduğundan yanlış okunduysa, tanım aynı görünse bile sonuç farklı çıkar.

## Erken yakalamanın yol haritası

1. **Numarayı 4-2-9 gruplamasıyla** okuyun ve sınıfı kontrol edin.
2. **Tanımı numarayla birlikte** doğrulayın; yalnızca birine güvenmeyin.
3. **Kullanım yerini** her talepte yazın.
4. **Değişim olup olmadığını** sorun.
5. **Belge varsa** ekleyin ve belgeyle karşılaştırın.

Bu beş adım, bir parçanın iki kez yola çıkmasını önler. Sonuç, iade listesinin kısalması ve teslim sürelerinin öngörülebilir olmasıdır.

> En ucuz düzeltme, düzeltme yapmaya hiç gerek kalmayan hatadır.`,
    },
    fr: {
      title: "Où s’accumule le coût d’une référence erronée ?",
      excerpt:
        "Le coût d’une pièce commandée sous une mauvaise référence n’est pas le montant de la facture. Il se cumule dans le retour, l’arrêt, la recommande et la confiance. Voici où, et comment le détecter tôt.",
      body: `Une pièce commandée sous une mauvaise référence coûte bien plus que son montant sur la facture. Ce qui se voit, c’est la facture ; ce qui ne se voit pas, ce sont des délais qui n’apparaissent sur aucune ligne. Voyons où le coût s’accumule et à quelle étape l’erreur peut être rattrapée.

## Les quatre lignes au-delà de la facture

**1. Retour et renvoi.** Renvoyer la pièce, recommander, repasser la douane — chaque étape a sa durée. Si l’erreur franchit une frontière, elle se compte en semaines et n’apparaît sur aucune facture.

**2. L’arrêt.** Un véhicule ou une ligne qui attend la pièce perd du temps chaque jour. Pour convertir un arrêt en argent, posez une question : « que coûte une journée de perte tant que cette pièce n’est pas montée ? ». Si la réponse dépasse le coût du retour, le vrai coût n’est pas le retour.

**3. Le travail fait deux fois.** Refaire le devis, rouvrir la commande, réorganiser le transport. Personne ne les compte séparément, et ils se répètent.

**4. La confiance.** Après un fournisseur qui a livré la mauvaise pièce, chaque commande suivante est traitée différemment : vérification en plus, confirmation en plus, délai en plus. C’est le coût le plus visible et le plus difficile à récupérer.

## À quelle étape l’erreur peut être rattrapée

L’ampleur du coût dépend de l’endroit où l’erreur est détectée :

- **À la demande**, lire la référence et la désignation ensemble est le correctif le moins cher.
- **Au devis**, vérifier si le numéro a été remplacé (superseded) ne coûte presque rien.
- **À la confirmation**, si l’expédition part sans vérifier l’usage, le rattrapage redescend au niveau du transport.
- **Après la livraison**, le délai de retour est le plus long.

## Un exemple : la pompe hydraulique

C’est l’erreur la plus souvent racontée dans le métier, et elle est instructive. « Pompe hydraulique » est une famille, pas une pièce. La même famille ou le même nom couvre des centaines de produits : débits différents, pressions différentes, raccordements différents, sens de rotation différent. Si un NSN a été mal lu, le résultat diffère même quand la désignation semble identique.

## La feuille de route pour détecter tôt

1. **Lire le numéro en groupes 4-2-9** et contrôler la classe.
2. **Vérifier la désignation avec le numéro** ; ne pas se fier à une seule des deux.
3. **Écrire l’usage** sur chaque demande.
4. **Demander s’il y a eu remplacement.**
5. **Joindre le document** s’il existe et le comparer.

Ces cinq gestes évitent qu’une pièce prenne la route deux fois. Ce qui suit : une liste de retours plus courte et des délais prévisibles.

> Le correctif le moins cher est l’erreur qu’on n’a pas eu à corriger.`,
    },
    en: {
      title: "Where the cost of a wrong reference piles up",
      excerpt:
        "A part ordered under a wrong reference costs more than its invoice amount. The cost piles up in returns, stoppage, re-ordering and trust. Here is where, and how to catch it early.",
      body: `A part ordered under a wrong reference costs far more than its invoice amount. What shows is the invoice; what does not show is time that appears on no line. Let us see where the cost piles up and at which step the error can still be caught.

## The four lines beyond the invoice

**1. Return and reship.** Sending the part back, re-ordering, clearing customs again — each has its own duration. If the error crosses a border, it is counted in weeks and appears on no invoice.

**2. Stoppage.** A vehicle or a line waiting for the part loses time every day. To turn a stoppage into money, ask one question: "what does a day of loss cost while this part is not fitted?". If the answer exceeds the cost of the return, the real cost is not the return.

**3. Work done twice.** Re-quoting, reopening the order, reorganising transport. Nobody counts them separately, and they repeat.

**4. Trust.** After a supplier has delivered the wrong part, every following order is handled differently: extra verification, extra confirmation, extra delay. It is the most visible cost and the hardest to recover.

## At which step the error can be caught

The size of the cost depends on where the error is detected:

- **At the request**, reading the reference and the designation together is the cheapest fix.
- **At the quotation**, checking whether the number was superseded costs almost nothing.
- **At the confirmation**, if the shipment leaves without checking the application, catching it falls back to the transport stage.
- **After delivery**, the return lead time is the longest.

## An example: the hydraulic pump

It is the error most often told in the trade, and it teaches a lesson. "Hydraulic pump" is a family, not a part. The same family or the same name covers hundreds of products: different flow, different pressure, different port size, different rotation. If an NSN was misread, the result differs even when the designation looks the same.

## The route to catching it early

1. **Read the number in 4-2-9 groups** and check the class.
2. **Check the designation against the number**; do not trust only one.
3. **Write the application** on every request.
4. **Ask whether there was a replacement.**
5. **Attach the document** if one exists and compare it.

Those five moves stop a part from shipping twice. What follows: a shorter returns list and predictable lead times.

> The cheapest fix is the error you never had to correct.`,
    },
    ar: {
      title: "أين يتراكم ثمن المرجع الخاطئ؟",
      excerpt:
        "ثمن قطعة طُلبت بمرجع خاطئ ليس مبلغ الفاتورة. الثمن يتراكم في الإرجاع والتوقف وإعادة الطلب والثقة. نوضح أين، وكيف يُكتشف الخطأ مبكرًا.",
      body: `القطعة التي تُطلب بمرجع خاطئ تكلّف أكثر بكثير من مبلغ فاتورتها. الذي يظهر هو الفاتورة، والذي لا يظهر مدد لا ترد في أي سطر. لنرَ أين يتراكم الثمن، وفي أي خطوة يمكن استدراك الخطأ.

## أربعة سطور وراء الفاتورة

**1. الإرجاع وإعادة الإرسال.** إعادة القطعة، وطلبها من جديد، وتخليصها جمركيًا مرة أخرى — لكلٍّ منها مدة. وإذا عبر الخطأ حدودًا، تُقاس بالأسابيع ولا تظهر في أي فاتورة.

**2. التوقف.** مركبة أو خطّ ينتظر القطعة يخسر كل يوم. ولتحويل التوقف إلى رقم، اسأل سؤالًا واحدًا: «كم تبلغ خسارة يوم واحد ما دامت القطعة غير مركّبة؟» إن تجاوز الجواب ثمن الإرجاع، فالثمن الحقيقي ليس الإرجاع.

**3. العمل مرتين.** إعادة إعداد العرض، وفتح الطلب من جديد، وإعادة تنظيم النقل. لا أحد يحسبها منفصلة، وهي تتكرر.

**4. الثقة.** بعد مورّد سلّم قطعة خاطئة، يُعامل كل طلب لاحق بشكل مختلف: تحقق إضافي، وتأكيد إضافي، ووقت إضافي. وهو الثمن الأظهر والأصعب في الاستعادة.

## في أي خطوة يمكن استدراك الخطأ

حجم الثمن يعتمد على مكان اكتشاف الخطأ:

- **في مرحلة الطلب**، قراءة المرجع والتعريف معًا هي أرخص تصحيح.
- **في مرحلة العرض**، التحقق مما إذا كان الرقم قد استُبدل لا يكلّف شيئًا تقريبًا.
- **في مرحلة التأكيد**، إن شُحن الطلب دون التحقق من مكان الاستخدام، يعود الاستدراك إلى مرحلة النقل.
- **بعد التسليم**، تكون مدة الإرجاع هي الأطول.

## مثال: المضخة الهيدروليكية

هذا هو الخطأ الأكثر تداولًا في المهنة، وفيه درس. «مضخة هيدروليكية» عائلة لا قطعة. والعائلة نفسها أو الاسم نفسه يشمل مئات المنتجات: تصريف مختلف، وضغط مختلف، ومقاس وصلات مختلف، واتجاه دوران مختلف. وإذا قُرئ NSN قراءة خاطئة، اختلفَت النتيجة وإن بدا التعريف واحدًا.

## خريطة الاكتشاف المبكر

1. **اقرأ الرقم بمجموعات 4-2-9** وتحقق من الصنف.
2. **طابق التعريف مع الرقم**؛ لا تثق بأحدهما وحده.
3. **اكتب مكان الاستخدام** في كل طلب.
4. **اسأل عن وجود إحلال.**
5. **أرفق المستند** إن وُجد وقارنه.

هذه الخطوات الخمس تمنع أن تشحن القطعة مرتين. والنتيجة: قائمة إرجاع أقصر ومدد تسليم متوقعة.

> أرخص تصحيح هو الخطأ الذي لم نُضطر إلى تصحيحه.`,
    },
    ru: {
      title: "Где копится стоимость неверного обозначения",
      excerpt:
        "Деталь, заказанная по неверному обозначению, стоит больше суммы в счёте. Стоимость копится в возврате, простое, повторном заказе и доверии. Где именно и как поймать ошибку рано.",
      body: `Деталь, заказанная по неверному обозначению, стоит гораздо больше суммы в счёте. Видно счёт; не видно сроков, которых нет ни в одной строке. Разберём, где копится стоимость и на каком этапе ошибку ещё можно поймать.

## Четыре строки за пределами счёта

**1. Возврат и повторная отправка.** Вернуть деталь, заказать снова, снова пройти таможню — у каждого своя длительность. Если ошибка пересекает границу, срок считается неделями и не попадает ни в один счёт.

**2. Простой.** Машина или линия, ждущая деталь, теряет время каждый день. Чтобы перевести простой в деньги, задайте один вопрос: «сколько стоит день потерь, пока эта деталь не установлена?». Если ответ больше стоимости возврата, реальная стоимость — не возврат.

**3. Работа дважды.** Заново подготовить предложение, открыть заказ снова, переиграть перевозку. Их никто не считает отдельно, а они повторяются.

**4. Доверие.** После поставщика, который привёз неверную деталь, каждый следующий заказ обрабатывается иначе: лишняя проверка, лишнее подтверждение, лишнее время. Это самая заметная и труднее всего возвращаемая стоимость.

## На каком этапе ловится ошибка

Размер стоимости зависит от того, где ошибка обнаружена:

- **На этапе запроса** читать обозначение и наименование вместе — самое дешёвое исправление.
- **На этапе предложения** проверить, не заменён ли номер (superseded), почти ничего не стоит.
- **На этапе подтверждения** если отправка уходит без проверки применения, ловить ошибку остаётся на этапе перевозки.
- **После поставки** срок возврата самый долгий.

## Пример: гидравлический насос

Это самая часто рассказываемая ошибка в отрасли, и она поучительна. «Гидравлический насос» — семейство, а не деталь. То же семейство или то же название охватывает сотни изделий: разный расход, разное давление, разный размер присоединений, разное направление вращения. Если NSN прочитан неверно, результат будет другим, даже если наименование выглядит тем же.

## Карта раннего обнаружения

1. **Читайте номер группами 4-2-9** и проверяйте класс.
2. **Сверяйте наименование с номером**; не доверяйте только одному.
3. **Указывайте применение** в каждом запросе.
4. **Спрашивайте о замене.**
5. **Прикладывайте документ**, если он есть, и сравнивайте.

Эти пять действий не дают детали уйти дважды. Итог: короче список возвратов и предсказуемее сроки.

> Самое дешёвое исправление — ошибка, которую не пришлось исправлять.`,
    },
    uk: {
      title: "Де накопичується вартість хибного позначення",
      excerpt:
        "Деталь, замовлена за хибним позначенням, коштує більше за суму в рахунку. Вартість накопичується в поверненні, простої, повторному замовленні й довірі. Де саме й як спіймати помилку рано.",
      body: `Деталь, замовлена за хибним позначенням, коштує набагато більше за суму в рахунку. Видно рахунок; не видно строків, яких немає в жодному рядку. Розберемо, де накопичується вартість і на якому етапі помилку ще можна спіймати.

## Чотири рядки за межами рахунку

**1. Повернення й повторне відправлення.** Повернути деталь, замовити знову, ще раз пройти митницю — у кожного своя тривалість. Якщо помилка перетинає кордон, строк рахують тижнями, і він не потрапляє в жоден рахунок.

**2. Простій.** Машина або лінія, що чекає деталь, втрачає час щодня. Щоб перевести простій у гроші, поставте одне запитання: «скільки коштує день втрат, поки цю деталь не встановлено?». Якщо відповідь більша за вартість повернення, справжня вартість — не повернення.

**3. Робота двічі.** Знову підготувати пропозицію, відкрити замовлення знову, переграти перевезення. Їх ніхто не рахує окремо, а вони повторюються.

**4. Довіра.** Після постачальника, який привіз хибну деталь, кожне наступне замовлення обробляють інакше: зайва перевірка, зайве підтвердження, зайвий час. Це найпомітніша й найважче повертана вартість.

## На якому етапі ловиться помилка

Розмір вартості залежить від того, де помилку виявлено:

- **На етапі запиту** читати позначення й найменування разом — найдешевше виправлення.
- **На етапі пропозиції** перевірити, чи не замінено номер (superseded), майже нічого не коштує.
- **На етапі підтвердження**, якщо відправлення йде без перевірки застосування, ловити помилку лишається на етапі перевезення.
- **Після постачання** строк повернення найдовший.

## Приклад: гідравлічний насос

Це найчастіше переказувана помилка в галузі, і вона повчальна. «Гідравлічний насос» — родина, а не деталь. Та сама родина або та сама назва охоплює сотні виробів: різна витрата, різний тиск, різний розмір приєднань, різний напрямок обертання. Якщо NSN прочитано неправильно, результат буде іншим, навіть якщо найменування виглядає тим самим.

## Карта раннього виявлення

1. **Читайте номер групами 4-2-9** і перевіряйте клас.
2. **Звіряйте найменування з номером**; не довіряйте лише одному.
3. **Указуйте застосування** в кожному запиті.
4. **Питайте про заміну.**
5. **Додавайте документ**, якщо він є, і порівнюйте.

Ці п'ять дій не дають деталі вирушити двічі. Підсумок: коротший список повернень і передбачувані строки.

> Найдешевше виправлення — помилка, яку не довелося виправляти.`,
    },
  },
];

async function main() {
  const [category] = await db
    .select({ id: blogCategories.id })
    .from(blogCategories)
    .where(eq(blogCategories.slug, "catalogue"))
    .limit(1);

  let inserted = 0;
  for (const a of ARTICLES) {
    const existing = await db.select({ id: blogPosts.id }).from(blogPosts).where(eq(blogPosts.slug, a.slug)).limit(1);
    if (existing.length) {
      console.log("déjà présent :", a.slug);
      continue;
    }
    await db.insert(blogPosts).values({
      slug: a.slug,
      categoryId: category?.id ?? null,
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
