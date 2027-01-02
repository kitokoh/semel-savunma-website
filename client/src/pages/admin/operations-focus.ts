// ── Aide courte et repliable des onglets d’opérations ───────────────────────
// Dictionnaire LOCAL au module d’aide : aucune clé globale de traduction n’est
// touchée ici. Chaque écran y décrit le parcours en une phrase par étape
// (demande, offre, acceptation, production, expédition) et nomme l’action
// prioritaire de l’onglet, visible sans déplier l’aide.

import type { Locale } from "@/i18n/dictionary";
import type { OperationsScreenId } from "./operations-help";

/** Étapes du parcours commercial, dans leur ordre. */
export const OPERATIONS_STEPS = ["request", "offer", "acceptance", "production", "shipping"] as const;
export type OperationsStep = (typeof OPERATIONS_STEPS)[number];

/** Libellé court de chaque étape, identique pour les quatre onglets. */
export type OperationsStepLabels = Record<OperationsStep, string>;

export type OperationsFocusCopy = {
  /** Une phrase : ce que l’onglet montre et ce qu’on y fait. */
  what: string;
  /** Origine de la donnée, dite en clair. */
  where: string;
  /** Action prioritaire, lue sans déplier l’aide. */
  first: string;
  /** Une phrase par étape du parcours, propres à cet onglet. */
  steps: Record<OperationsStep, string>;
};

export const OPERATIONS_STEP_LABELS: Record<Locale, OperationsStepLabels> = {
  fr: { request: "Demande", offer: "Offre", acceptance: "Acceptation", production: "Production", shipping: "Expédition" },
  tr: { request: "Talep", offer: "Teklif", acceptance: "Kabul", production: "Üretim", shipping: "Sevkiyat" },
  en: { request: "Request", offer: "Offer", acceptance: "Acceptance", production: "Production", shipping: "Shipping" },
  ar: { request: "الطلب", offer: "العرض", acceptance: "القبول", production: "الإنتاج", shipping: "الشحن" },
  ru: { request: "Запрос", offer: "Предложение", acceptance: "Согласие", production: "Производство", shipping: "Отгрузка" },
  uk: { request: "Запит", offer: "Пропозиція", acceptance: "Згода", production: "Виробництво", shipping: "Відправлення" },
};

export const OPERATIONS_FOCUS: Record<OperationsScreenId, Record<Locale, OperationsFocusCopy>> = {
  quotes: {
    fr: {
      what: "Vous lisez les demandes de devis reçues du site, vous y répondez et vous chiffrez.",
      where: "Origine : formulaire de contact et demande de devis.",
      first: "À faire d’abord : ouvrir la demande, puis envoyer le devis chiffré.",
      steps: {
        request: "Une demande n’est pas encore une commande.",
        offer: "Un devis chiffré part par e-mail ; sans prix, l’envoi reste bloqué.",
        acceptance: "Le client répond à votre devis.",
        production: "Aucune production avant l’acceptation.",
        shipping: "Rien à expédier tant que le devis n’est pas accepté.",
      },
    },
    tr: {
      what: "Siteden gelen teklif taleplerini okur, yanıtlar ve fiyatlandırırsınız.",
      where: "Kaynak: iletişim formu ve teklif talebi.",
      first: "Önce bunu yapın: talebi açın, ardından fiyatlandırılmış teklifi gönderin.",
      steps: {
        request: "Bir talep henüz sipariş değildir.",
        offer: "Fiyatlandırılmış teklif e-postayla gider; fiyat yoksa gönderim engellenir.",
        acceptance: "Müşteri teklifinize yanıt verir.",
        production: "Kabulden önce üretim yoktur.",
        shipping: "Teklif kabul edilmeden sevk edilecek bir şey yoktur.",
      },
    },
    en: {
      what: "You read quotation requests received from the site, reply to them and price them.",
      where: "Origin: contact form and quote request.",
      first: "Do this first: open the request, then send the priced quotation.",
      steps: {
        request: "A request is not an order yet.",
        offer: "A priced quotation goes out by email; without a price, sending stays blocked.",
        acceptance: "The customer answers your quotation.",
        production: "No production before acceptance.",
        shipping: "Nothing to ship until the quotation is accepted.",
      },
    },
    ar: {
      what: "تقرأ طلبات عروض الأسعار الواردة من الموقع، وتردّ عليها وتحدّد أسعارها.",
      where: "المصدر: نموذج الاتصال وطلب العرض.",
      first: "ابدأ بهذا: افتح الطلب ثم أرسل عرض السعر محدّد الثمن.",
      steps: {
        request: "الطلب ليس أمر شراء بعد.",
        offer: "عرض السعر المحدّد يُرسل بالبريد؛ وبلا سعر يبقى الإرسال متوقفًا.",
        acceptance: "العميل يجيب على عرضك.",
        production: "لا إنتاج قبل القبول.",
        shipping: "لا شيء يُشحن قبل قبول العرض.",
      },
    },
    ru: {
      what: "Здесь вы читаете запросы предложений с сайта, отвечаете на них и назначаете цену.",
      where: "Источник: форма обратной связи и запрос предложения.",
      first: "Сначала это: откройте запрос, затем отправьте предложение с ценой.",
      steps: {
        request: "Запрос — ещё не заказ.",
        offer: "Предложение с ценой уходит по почте; без цены отправка заблокирована.",
        acceptance: "Клиент отвечает на ваше предложение.",
        production: "Без согласия производства нет.",
        shipping: "Отгружать нечего, пока предложение не принято.",
      },
    },
    uk: {
      what: "Тут ви читаєте запити пропозицій із сайту, відповідаєте на них і визначаєте ціну.",
      where: "Джерело: форма зв’язку та запит пропозиції.",
      first: "Спочатку це: відкрийте запит, потім надішліть пропозицію з ціною.",
      steps: {
        request: "Запит — ще не замовлення.",
        offer: "Пропозиція з ціною йде поштою; без ціни надсилання заблоковане.",
        acceptance: "Клієнт відповідає на вашу пропозицію.",
        production: "Без згоди виробництва немає.",
        shipping: "Відправляти нічого, доки пропозицію не прийнято.",
      },
    },
  },
  flow: {
    fr: {
      what: "Vous suivez les dossiers d’offre : versions, envoi, acceptation, proforma, expédition et après-vente.",
      where: "Origine : dossiers commerciaux, offres versionnées et commandes du dossier.",
      first: "À faire d’abord : ouvrir un dossier, puis renseigner et enregistrer les prix.",
      steps: {
        request: "Le dossier garde la demande d’origine et ses lignes.",
        offer: "Chaque version est numérotée ; sans tarif sur une ligne, validation et envoi restent bloqués.",
        acceptance: "L’offre acceptée crée la commande du dossier et son PDF signé.",
        production: "La commande suit ses lignes : réservé, préparé, expédié, livré.",
        shipping: "Proforma, packing list et suivi d’expédition se font sur la commande du dossier.",
      },
    },
    tr: {
      what: "Teklif dosyalarını izlersiniz: sürümler, gönderim, kabul, proforma, sevkiyat ve satış sonrası.",
      where: "Kaynak: ticari dosyalar, sürümlenmiş teklifler ve dosyanın siparişleri.",
      first: "Önce bunu yapın: bir dosya açın, ardından fiyatları girip kaydedin.",
      steps: {
        request: "Dosya, asıl talebi ve satırlarını saklar.",
        offer: "Her sürüm numaralandırılır; bir satırda tarife yoksa onay ve gönderim engellenir.",
        acceptance: "Kabul edilen teklif, dosyanın siparişini ve imzalı PDF’ini oluşturur.",
        production: "Sipariş satırlarını izler: ayrılan, hazırlanan, sevk edilen, teslim edilen.",
        shipping: "Proforma, paketleme listesi ve sevkiyat takibi dosyanın siparişinde yapılır.",
      },
    },
    en: {
      what: "You follow offer files: versions, sending, acceptance, proforma, shipment and after-sales.",
      where: "Origin: commercial files, versioned offers and the file’s orders.",
      first: "Do this first: open a file, then enter and save the prices.",
      steps: {
        request: "The file keeps the original request and its lines.",
        offer: "Each version is numbered; without a price on a line, validation and sending stay blocked.",
        acceptance: "The accepted offer creates the file’s order and its signed PDF.",
        production: "The order follows its lines: reserved, packed, shipped, delivered.",
        shipping: "Proforma, packing list and shipment tracking happen on the file’s order.",
      },
    },
    ar: {
      what: "تتابع ملفات العروض: الإصدارات والإرسال والقبول والفاتورة المبدئية والشحن وخدمة ما بعد البيع.",
      where: "المصدر: الملفات التجارية والعروض المرقّمة وطلبات الملف.",
      first: "ابدأ بهذا: افتح ملفًا ثم أدخل الأسعار واحفظها.",
      steps: {
        request: "يحتفظ الملف بالطلب الأصلي وبنوده.",
        offer: "كل إصدار مرقّم؛ وبلا سعر في أحد البنود يبقى الاعتماد والإرسال متوقفين.",
        acceptance: "العرض المقبول يُنشئ طلب الملف وملف PDF الموقّع.",
        production: "يتبع الطلب بنوده: محجوز، مُجهّز، مشحون، مُسلَّم.",
        shipping: "الفاتورة المبدئية وقائمة التعبئة وتتبع الشحن تجري على طلب الملف.",
      },
    },
    ru: {
      what: "Здесь вы ведёте коммерческие дела: версии предложения, отправка, согласие, проформа, отгрузка и послепродажное обслуживание.",
      where: "Источник: коммерческие дела, версионированные предложения и заказы дела.",
      first: "Сначала это: откройте дело, затем укажите и сохраните цены.",
      steps: {
        request: "Дело хранит исходный запрос и его позиции.",
        offer: "Каждая версия нумеруется; без цены в строке утверждение и отправка заблокированы.",
        acceptance: "Принятое предложение создаёт заказ дела и его подписанный PDF.",
        production: "Заказ ведёт свои строки: зарезервировано, упаковано, отгружено, доставлено.",
        shipping: "Проформа, упаковочный лист и отслеживание отгрузки — на заказе дела.",
      },
    },
    uk: {
      what: "Тут ви ведете комерційні справи: версії пропозиції, надсилання, згода, проформа, відправлення та післяпродажне обслуговування.",
      where: "Джерело: комерційні справи, версійовані пропозиції та замовлення справи.",
      first: "Спочатку це: відкрийте справу, потім вкажіть і збережіть ціни.",
      steps: {
        request: "Справа зберігає початковий запит і його позиції.",
        offer: "Кожна версія нумерується; без ціни в рядку затвердження й надсилання заблоковані.",
        acceptance: "Прийнята пропозиція створює замовлення справи та його підписаний PDF.",
        production: "Замовлення веде свої рядки: зарезервовано, упаковано, відправлено, доставлено.",
        shipping: "Проформа, пакувальний лист і відстеження відправлення — на замовленні справи.",
      },
    },
  },
  customerOrders: {
    fr: {
      what: "Vous préparez les commandes saisies par le portail ou l’administration : offre, proforma, facture e-Fatura, packing list.",
      where: "Origine : commandes clients créées au portail ou saisies par un administrateur.",
      first: "À faire d’abord : ouvrir une commande et suivre l’étape indiquée à son statut.",
      steps: {
        request: "Reçue : vérifiez les lignes et les prix, la demande n’est pas encore une commande acceptée.",
        offer: "Offre envoyée : attendez la décision du client ; modifier les lignes invalide l’offre précédente.",
        acceptance: "Offre acceptée : préparez et envoyez la proforma, puis attendez la signature.",
        production: "Proforma signée : émettre la facture e-Fatura.",
        shipping: "Facture émise : renseignez le transport et le packing list, puis marquez-le envoyé.",
      },
    },
    tr: {
      what: "Portaldan veya yönetimden girilen siparişleri hazırlarsınız: teklif, proforma, e-Fatura, paketleme listesi.",
      where: "Kaynak: portalda oluşturulan veya yönetici tarafından girilen müşteri siparişleri.",
      first: "Önce bunu yapın: bir sipariş açın ve durumunun gösterdiği adımı izleyin.",
      steps: {
        request: "Alındı: satırları ve fiyatları kontrol edin; talep henüz kabul edilmiş sipariş değildir.",
        offer: "Teklif gönderildi: müşterinin kararını bekleyin; satırları değiştirmek önceki teklifi geçersiz kılar.",
        acceptance: "Teklif kabul edildi: proformayı hazırlayıp gönderin, sonra imzayı bekleyin.",
        production: "Proforma imzalandı: e-Fatura düzenleyin.",
        shipping: "Fatura düzenlendi: nakliye bilgilerini ve paketleme listesini girin, sonra gönderildi olarak işaretleyin.",
      },
    },
    en: {
      what: "You prepare orders entered through the portal or the admin: offer, proforma, e-Fatura invoice, packing list.",
      where: "Origin: customer orders created in the portal or entered by an administrator.",
      first: "Do this first: open an order and follow the step shown by its status.",
      steps: {
        request: "Received: check lines and prices; the request is not an accepted order yet.",
        offer: "Offer sent: wait for the customer’s decision; editing lines invalidates the previous offer.",
        acceptance: "Offer accepted: prepare and send the proforma, then wait for the signature.",
        production: "Proforma signed: issue the e-Fatura invoice.",
        shipping: "Invoice issued: fill in shipping details and the packing list, then mark it sent.",
      },
    },
    ar: {
      what: "تجهّز الطلبات المدخلة من البوابة أو من الإدارة: العرض والفاتورة المبدئية وفاتورة e-Fatura وقائمة التعبئة.",
      where: "المصدر: طلبات العملاء المنشأة في البوابة أو المدخلة من مسؤول.",
      first: "ابدأ بهذا: افتح طلبًا واتبع الخطوة التي تظهرها حالته.",
      steps: {
        request: "مستلم: راجع البنود والأسعار؛ الطلب ليس أمر شراء مقبولًا بعد.",
        offer: "أُرسل العرض: انتظر قرار العميل؛ تعديل البنود يُبطل العرض السابق.",
        acceptance: "قُبل العرض: أعد الفاتورة المبدئية وأرسلها ثم انتظر التوقيع.",
        production: "وُقّعت الفاتورة المبدئية: أصدر فاتورة e-Fatura.",
        shipping: "أُصدرت الفاتورة: أدخل بيانات الشحن وقائمة التعبئة ثم علّمها مُرسلة.",
      },
    },
    ru: {
      what: "Здесь вы готовите заказы, созданные в портале или внесённые администратором: предложение, проформа, счёт e-Fatura, упаковочный лист.",
      where: "Источник: заказы клиентов, созданные в портале или внесённые администратором.",
      first: "Сначала это: откройте заказ и следуйте шагу, который показывает его статус.",
      steps: {
        request: "Получен: проверьте позиции и цены; запрос ещё не стал принятым заказом.",
        offer: "Предложение отправлено: ждите решения клиента; изменение позиций аннулирует прежнее предложение.",
        acceptance: "Предложение принято: подготовьте и отправьте проформу, затем ждите подпись.",
        production: "Проформа подписана: выставьте счёт e-Fatura.",
        shipping: "Счёт выставлен: укажите перевозку и упаковочный лист, затем отметьте его отправленным.",
      },
    },
    uk: {
      what: "Тут ви готуєте замовлення, створені в порталі або внесені адміністратором: пропозиція, проформа, рахунок e-Fatura, пакувальний лист.",
      where: "Джерело: замовлення клієнтів, створені в порталі або внесені адміністратором.",
      first: "Спочатку це: відкрийте замовлення й дотримуйтесь кроку, який показує його статус.",
      steps: {
        request: "Отримано: перевірте позиції та ціни; запит ще не став прийнятим замовленням.",
        offer: "Пропозицію надіслано: дочекайтеся рішення клієнта; зміна позицій анулює попередню пропозицію.",
        acceptance: "Пропозицію прийнято: підготуйте та надішліть проформу, потім дочекайтеся підпису.",
        production: "Проформу підписано: виставте рахунок e-Fatura.",
        shipping: "Рахунок виставлено: вкажіть перевезення й пакувальний лист, потім позначте його надісланим.",
      },
    },
  },
  internalOrders: {
    fr: {
      what: "Vous suivez les commandes enregistrées par l’équipe, de la réception à la livraison, avec photos et documents.",
      where: "Origine : commandes créées hors portail, avec leur historique de statuts.",
      first: "À faire d’abord : ouvrir une commande et changer son statut vers l’étape suivante.",
      steps: {
        request: "Soumise : une commande est enregistrée par l’équipe, hors portail.",
        offer: "À l’étude : les lignes sont vérifiées avant de passer en production.",
        acceptance: "L’acceptation se suit sur les écrans devis et offres ; ici la commande existe déjà.",
        production: "En production : la commande attend son expédition.",
        shipping: "Expédiée : saisissez les photos et le statut ; livrée clôt le suivi.",
      },
    },
    tr: {
      what: "Ekibin kaydettiği siparişleri kabulden teslimata kadar, fotoğraf ve belgelerle izlersiniz.",
      where: "Kaynak: portal dışında oluşturulan siparişler ve durum geçmişleri.",
      first: "Önce bunu yapın: bir sipariş açın ve durumunu sonraki adıma ilerletin.",
      steps: {
        request: "Gönderildi: sipariş ekibin kaydettiği, portal dışı bir kayıttır.",
        offer: "İncelemede: satırlar üretime geçmeden önce kontrol edilir.",
        acceptance: "Kabul, teklif ve takip ekranlarında izlenir; burada sipariş zaten vardır.",
        production: "Üretimde: sipariş sevkiyatını bekler.",
        shipping: "Sevk edildi: fotoğraf ve durumu girin; teslim edildi takibi kapatır.",
      },
    },
    en: {
      what: "You follow orders recorded by the team, from receipt to delivery, with photos and documents.",
      where: "Origin: orders created outside the portal, with their status history.",
      first: "Do this first: open an order and move its status to the next step.",
      steps: {
        request: "Submitted: the order is recorded by the team, outside the portal.",
        offer: "Under review: lines are checked before production.",
        acceptance: "Acceptance is followed on the quotation and offer screens; here the order already exists.",
        production: "In production: the order waits for shipment.",
        shipping: "Shipped: add photos and status; delivered closes the follow-up.",
      },
    },
    ar: {
      what: "تتابع الطلبات التي سجّلها الفريق، من الاستلام إلى التسليم، مع الصور والمستندات.",
      where: "المصدر: طلبات أُنشئت خارج البوابة، مع سجل حالاتها.",
      first: "ابدأ بهذا: افتح طلبًا وانقل حالته إلى الخطوة التالية.",
      steps: {
        request: "مُرسل: الطلب سجّله الفريق خارج البوابة.",
        offer: "قيد المراجعة: تُراجع البنود قبل الإنتاج.",
        acceptance: "القبول يُتابع في شاشتي الطلبات والعروض؛ هنا الطلب موجود أصلًا.",
        production: "قيد الإنتاج: الطلب ينتظر الشحن.",
        shipping: "مشحون: أضف الصور والحالة؛ مُسلَّم يُغلق المتابعة.",
      },
    },
    ru: {
      what: "Здесь вы ведёте заказы, записанные командой, от получения до доставки, с фотографиями и документами.",
      where: "Источник: заказы, созданные вне портала, с историей статусов.",
      first: "Сначала это: откройте заказ и переведите его статус на следующий шаг.",
      steps: {
        request: "Отправлен: заказ записан командой вне портала.",
        offer: "На проверке: позиции проверяются перед производством.",
        acceptance: "Согласие ведётся на экранах запросов и предложений; здесь заказ уже есть.",
        production: "В производстве: заказ ждёт отгрузки.",
        shipping: "Отгружен: добавьте фото и статус; доставлен закрывает сопровождение.",
      },
    },
    uk: {
      what: "Тут ви ведете замовлення, записані командою, від отримання до доставки, з фотографіями та документами.",
      where: "Джерело: замовлення, створені поза порталом, з історією статусів.",
      first: "Спочатку це: відкрийте замовлення й переведіть його статус на наступний крок.",
      steps: {
        request: "Надіслано: замовлення записане командою поза порталом.",
        offer: "На перевірці: позиції перевіряються перед виробництвом.",
        acceptance: "Згоду ведуть на екранах запитів і пропозицій; тут замовлення вже є.",
        production: "У виробництві: замовлення чекає на відправлення.",
        shipping: "Відправлено: додайте фото й статус; доставлено закриває супровід.",
      },
    },
  },
};

/** Aide courte de l’écran dans la langue demandée, repli français si besoin. */
export function operationsFocus(id: OperationsScreenId, locale: Locale): OperationsFocusCopy {
  const copy = OPERATIONS_FOCUS[id];
  return copy[locale] ?? copy.fr;
}
