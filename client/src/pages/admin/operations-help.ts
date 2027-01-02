// ── Aide des écrans d’opérations ─────────────────────────────────────────────
// Quatre écrans se ressemblent : demandes de devis, offres et suivi, commandes
// du portail, commandes saisies en interne. Ce module tient la seule source de
// vérité de leur différence (d'où vient la donnée, où elle vit, ce qu'on y
// fait) et la préférence d'affichage propre au compte connecté.
//
// Aucune écriture ici : la préférence est un simple booléen local, et les
// données montrées dans les tests sont des fixtures anonymes.

import type { Locale } from "@/i18n/dictionary";

/** Identifiant stable de chaque écran, utilisé comme clé de préférence. */
export type OperationsScreenId = "quotes" | "flow" | "customerOrders" | "internalOrders";

export type OperationsCopy = {
  /** Libellé du panneau d'aide, aussi le nom de l'écran dans les repères. */
  helpTitle: string;
  /** Une phrase : ce que l'écran montre et ce qu'on y fait. */
  helpAction: string;
  /** Où la donnée est stockée, dit en clair. */
  source: string;
  /** Lien vers l'écran recommandé quand ce n'est pas ici. */
  entryHint: string;
  hide: string;
  show: string;
  /** Rappel affiché après masquage : l'aide reste retrouvable. */
  hiddenNotice: string;
};

export type OperationsScreen = {
  id: OperationsScreenId;
  /** Route de l'écran. */
  href: string;
  /** Clé de traduction du libellé de menu existant (le menu reste à DK). */
  labelKey: "adm.quotes" | "adm.commercialFlow" | "adm.customerOrders" | "adm.orders";
  /**
   * Action prioritaire de l'onglet, dite sans déplier l'aide. Locale à ce
   * module : aucune clé globale de traduction n'est ajoutée.
   */
  first: Record<Locale, string>;
  copy: Record<Locale, OperationsCopy>;
};

/**
 * Les quatre écrans, dans l'ordre du parcours commercial : une demande arrive,
 * devient une offre suivie, puis une commande du portail, et les commandes
 * saisies en interne restent hors portail.
 */
export const OPERATIONS_SCREENS: readonly OperationsScreen[] = [
  {
    id: "quotes",
    href: "/admin/talepler",
    labelKey: "adm.quotes",
    first: {
      fr: "À faire d’abord : ouvrir la demande, puis envoyer le devis chiffré.",
      tr: "Önce bunu yapın: talebi açın, ardından fiyatlandırılmış teklifi gönderin.",
      en: "Do this first: open the request, then send the priced quotation.",
      ar: "ابدأ بهذا: افتح الطلب ثم أرسل عرض السعر محدّد الثمن.",
      ru: "Сначала это: откройте запрос, затем отправьте предложение с ценой.",
      uk: "Спочатку це: відкрийте запит, потім надішліть пропозицію з ціною.",
    },
    copy: {
      fr: {
        helpTitle: "Demandes de devis",
        helpAction: "Vous lisez ici les demandes de devis reçues du site, vous y répondez et vous chiffrez.",
        source: "Origine : formulaire de contact et demande de devis, table des demandes.",
        entryHint: "Pour une demande reçue du site, sans offre à suivre : cet écran.",
        hide: "Masquer l’aide",
        show: "Afficher l’aide",
        hiddenNotice: "Aide masquée pour ce compte. Le bouton « Afficher l’aide » la rouvre à tout moment.",
      },
      tr: {
        helpTitle: "Teklif talepleri",
        helpAction: "Burada siteden gelen teklif taleplerini okur, yanıtlar ve fiyatlandırırsınız.",
        source: "Kaynak: iletişim formu ve teklif talebi, talepler tablosu.",
        entryHint: "Siteden gelen ve takip edilecek teklifi olmayan bir talep için: bu ekran.",
        hide: "Yardımı gizle",
        show: "Yardımı göster",
        hiddenNotice: "Yardım bu hesap için gizlendi. « Yardımı göster » düğmesi her zaman geri açar.",
      },
      en: {
        helpTitle: "Quotation requests",
        helpAction: "Here you read quotation requests received from the site, reply to them and price them.",
        source: "Origin: contact form and quote request, request table.",
        entryHint: "For a request received from the site with no offer to follow: this screen.",
        hide: "Hide help",
        show: "Show help",
        hiddenNotice: "Help hidden for this account. The “Show help” button brings it back at any time.",
      },
      ar: {
        helpTitle: "طلبات عروض الأسعار",
        helpAction: "تقرأ هنا طلبات عروض الأسعار الواردة من الموقع، وتردّ عليها وتحدّد أسعارها.",
        source: "المصدر: نموذج الاتصال وطلب العرض، جدول الطلبات.",
        entryHint: "لطلب وارد من الموقع بلا عرض للمتابعة: هذه الشاشة.",
        hide: "إخفاء المساعدة",
        show: "إظهار المساعدة",
        hiddenNotice: "أُخفيت المساعدة لهذا الحساب. زر «إظهار المساعدة» يعيدها في أي وقت.",
      },
      ru: {
        helpTitle: "Запросы предложений",
        helpAction: "Здесь вы читаете запросы предложений с сайта, отвечаете на них и назначаете цену.",
        source: "Источник: форма обратной связи и запрос предложения, таблица запросов.",
        entryHint: "Для запроса с сайта без предложения для сопровождения: этот экран.",
        hide: "Скрыть справку",
        show: "Показать справку",
        hiddenNotice: "Справка скрыта для этой учётной записи. Кнопка «Показать справку» вернёт её в любой момент.",
      },
      uk: {
        helpTitle: "Запити пропозицій",
        helpAction: "Тут ви читаєте запити пропозицій із сайту, відповідаєте на них і визначаєте ціну.",
        source: "Джерело: форма зв’язку та запит пропозиції, таблиця запитів.",
        entryHint: "Для запиту із сайту без пропозиції для супроводу: цей екран.",
        hide: "Приховати довідку",
        show: "Показати довідку",
        hiddenNotice: "Довідку приховано для цього облікового запису. Кнопка «Показати довідку» поверне її будь-коли.",
      },
    },
  },
  {
    id: "flow",
    href: "/admin/parcours-commercial",
    labelKey: "adm.commercialFlow",
    first: {
      fr: "À faire d’abord : ouvrir un dossier, puis renseigner et enregistrer les prix.",
      tr: "Önce bunu yapın: bir dosya açın, ardından fiyatları girip kaydedin.",
      en: "Do this first: open a file, then enter and save the prices.",
      ar: "ابدأ بهذا: افتح ملفًا ثم أدخل الأسعار واحفظها.",
      ru: "Сначала это: откройте дело, затем укажите и сохраните цены.",
      uk: "Спочатку це: відкрийте справу, потім вкажіть і збережіть ціни.",
    },
    copy: {
      fr: {
        helpTitle: "Offres et suivi",
        helpAction: "Vous suivez ici les dossiers d’offre : versions, envoi, acceptation, proforma, expédition et après-vente.",
        source: "Origine : dossiers commerciaux, offres versionnées et commandes du dossier.",
        entryHint: "Pour une offre à versionner, envoyer et faire accepter : cet écran.",
        hide: "Masquer l’aide",
        show: "Afficher l’aide",
        hiddenNotice: "Aide masquée pour ce compte. Le bouton « Afficher l’aide » la rouvre à tout moment.",
      },
      tr: {
        helpTitle: "Teklifler ve takip",
        helpAction: "Burada teklif dosyalarını izlersiniz: sürümler, gönderim, kabul, proforma, sevkiyat ve satış sonrası.",
        source: "Kaynak: ticari dosyalar, sürümlenmiş teklifler ve dosyanın siparişleri.",
        entryHint: "Sürümlenecek, gönderilecek ve kabul edilecek bir teklif için: bu ekran.",
        hide: "Yardımı gizle",
        show: "Yardımı göster",
        hiddenNotice: "Yardım bu hesap için gizlendi. « Yardımı göster » düğmesi her zaman geri açar.",
      },
      en: {
        helpTitle: "Offers and follow-up",
        helpAction: "Here you follow offer files: versions, sending, acceptance, proforma, shipment and after-sales.",
        source: "Origin: commercial files, versioned offers and the file’s orders.",
        entryHint: "For an offer to version, send and have accepted: this screen.",
        hide: "Hide help",
        show: "Show help",
        hiddenNotice: "Help hidden for this account. The “Show help” button brings it back at any time.",
      },
      ar: {
        helpTitle: "العروض والمتابعة",
        helpAction: "تتابع هنا ملفات العروض: الإصدارات والإرسال والقبول والفاتورة المبدئية والشحن وخدمة ما بعد البيع.",
        source: "المصدر: الملفات التجارية والعروض المرقّمة وطلبات الملف.",
        entryHint: "لعرض يحتاج إصدارًا وإرسالًا وقبولًا: هذه الشاشة.",
        hide: "إخفاء المساعدة",
        show: "إظهار المساعدة",
        hiddenNotice: "أُخفيت المساعدة لهذا الحساب. زر «إظهار المساعدة» يعيدها في أي وقت.",
      },
      ru: {
        helpTitle: "Предложения и сопровождение",
        helpAction: "Здесь вы ведёте коммерческие дела: версии предложения, отправка, согласие, проформа, отгрузка и послепродажное обслуживание.",
        source: "Источник: коммерческие дела, версионированные предложения и заказы дела.",
        entryHint: "Для предложения, которое нужно версионировать, отправить и согласовать: этот экран.",
        hide: "Скрыть справку",
        show: "Показать справку",
        hiddenNotice: "Справка скрыта для этой учётной записи. Кнопка «Показать справку» вернёт её в любой момент.",
      },
      uk: {
        helpTitle: "Пропозиції та супровід",
        helpAction: "Тут ви ведете комерційні справи: версії пропозиції, надсилання, згода, проформа, відправлення та післяпродажне обслуговування.",
        source: "Джерело: комерційні справи, версійовані пропозиції та замовлення справи.",
        entryHint: "Для пропозиції, яку треба версіонувати, надіслати й погодити: цей екран.",
        hide: "Приховати довідку",
        show: "Показати довідку",
        hiddenNotice: "Довідку приховано для цього облікового запису. Кнопка «Показати довідку» поверне її будь-коли.",
      },
    },
  },
  {
    id: "customerOrders",
    href: "/admin/commandes-clients",
    labelKey: "adm.customerOrders",
    first: {
      fr: "À faire d’abord : ouvrir une commande et suivre l’étape indiquée à son statut.",
      tr: "Önce bunu yapın: bir sipariş açın ve durumunun gösterdiği adımı izleyin.",
      en: "Do this first: open an order and follow the step shown by its status.",
      ar: "ابدأ بهذا: افتح طلبًا واتبع الخطوة التي تظهرها حالته.",
      ru: "Сначала это: откройте заказ и следуйте шагу, который показывает его статус.",
      uk: "Спочатку це: відкрийте замовлення й дотримуйтесь кроку, який показує його статус.",
    },
    copy: {
      fr: {
        helpTitle: "Commandes du portail",
        helpAction: "Vous préparez ici les commandes saisies par le portail ou l’administration : offre, proforma, facture e-Fatura, packing list.",
        source: "Origine : commandes clients créées au portail ou saisies par un administrateur.",
        entryHint: "Pour une commande portail à facturer ou à documenter : cet écran.",
        hide: "Masquer l’aide",
        show: "Afficher l’aide",
        hiddenNotice: "Aide masquée pour ce compte. Le bouton « Afficher l’aide » la rouvre à tout moment.",
      },
      tr: {
        helpTitle: "Portal siparişleri",
        helpAction: "Burada portaldan veya yönetimden girilen siparişleri hazırlarsınız: teklif, proforma, e-Fatura, paketleme listesi.",
        source: "Kaynak: portalda oluşturulan veya yönetici tarafından girilen müşteri siparişleri.",
        entryHint: "Faturalandırılacak veya belgelendirilecek bir portal siparişi için: bu ekran.",
        hide: "Yardımı gizle",
        show: "Yardımı göster",
        hiddenNotice: "Yardım bu hesap için gizlendi. « Yardımı göster » düğmesi her zaman geri açar.",
      },
      en: {
        helpTitle: "Portal orders",
        helpAction: "Here you prepare orders entered through the portal or the admin: offer, proforma, e-Fatura invoice, packing list.",
        source: "Origin: customer orders created in the portal or entered by an administrator.",
        entryHint: "For a portal order to invoice or document: this screen.",
        hide: "Hide help",
        show: "Show help",
        hiddenNotice: "Help hidden for this account. The “Show help” button brings it back at any time.",
      },
      ar: {
        helpTitle: "طلبات البوابة",
        helpAction: "تجهّز هنا الطلبات المدخلة من البوابة أو من الإدارة: العرض والفاتورة المبدئية وفاتورة e-Fatura وقائمة التعبئة.",
        source: "المصدر: طلبات العملاء المنشأة في البوابة أو المدخلة من مسؤول.",
        entryHint: "لطلب بوابة يحتاج إلى فوترة أو مستندات: هذه الشاشة.",
        hide: "إخفاء المساعدة",
        show: "إظهار المساعدة",
        hiddenNotice: "أُخفيت المساعدة لهذا الحساب. زر «إظهار المساعدة» يعيدها في أي وقت.",
      },
      ru: {
        helpTitle: "Заказы портала",
        helpAction: "Здесь вы готовите заказы, созданные в портале или внесённые администратором: предложение, проформа, счёт e-Fatura, упаковочный лист.",
        source: "Источник: заказы клиентов, созданные в портале или внесённые администратором.",
        entryHint: "Для заказа портала, который нужно выставить или задокументировать: этот экран.",
        hide: "Скрыть справку",
        show: "Показать справку",
        hiddenNotice: "Справка скрыта для этой учётной записи. Кнопка «Показать справку» вернёт её в любой момент.",
      },
      uk: {
        helpTitle: "Замовлення порталу",
        helpAction: "Тут ви готуєте замовлення, створені в порталі або внесені адміністратором: пропозиція, проформа, рахунок e-Fatura, пакувальний лист.",
        source: "Джерело: замовлення клієнтів, створені в порталі або внесені адміністратором.",
        entryHint: "Для замовлення порталу, яке треба виставити або задокументувати: цей екран.",
        hide: "Приховати довідку",
        show: "Показати довідку",
        hiddenNotice: "Довідку приховано для цього облікового запису. Кнопка «Показати довідку» поверне її будь-коли.",
      },
    },
  },
  {
    id: "internalOrders",
    href: "/admin/siparisler",
    labelKey: "adm.orders",
    first: {
      fr: "À faire d’abord : ouvrir une commande et changer son statut vers l’étape suivante.",
      tr: "Önce bunu yapın: bir sipariş açın ve durumunu sonraki adıma ilerletin.",
      en: "Do this first: open an order and move its status to the next step.",
      ar: "ابدأ بهذا: افتح طلبًا وانقل حالته إلى الخطوة التالية.",
      ru: "Сначала это: откройте заказ и переведите его статус на следующий шаг.",
      uk: "Спочатку це: відкрийте замовлення й переведіть його статус на наступний крок.",
    },
    copy: {
      fr: {
        helpTitle: "Commandes saisies en interne",
        helpAction: "Vous suivez ici les commandes enregistrées par l’équipe, de la réception à la livraison, avec photos et documents.",
        source: "Origine : commandes créées hors portail, avec leur historique de statuts.",
        entryHint: "Pour une commande créée par l’équipe et suivie à la main : cet écran.",
        hide: "Masquer l’aide",
        show: "Afficher l’aide",
        hiddenNotice: "Aide masquée pour ce compte. Le bouton « Afficher l’aide » la rouvre à tout moment.",
      },
      tr: {
        helpTitle: "Dahili girilen siparişler",
        helpAction: "Burada ekibin kaydettiği siparişleri kabulden teslimata kadar, fotoğraf ve belgelerle izlersiniz.",
        source: "Kaynak: portal dışında oluşturulan siparişler ve durum geçmişleri.",
        entryHint: "Ekip tarafından oluşturulan ve elle izlenen bir sipariş için: bu ekran.",
        hide: "Yardımı gizle",
        show: "Yardımı göster",
        hiddenNotice: "Yardım bu hesap için gizlendi. « Yardımı göster » düğmesi her zaman geri açar.",
      },
      en: {
        helpTitle: "Internally entered orders",
        helpAction: "Here you follow orders recorded by the team, from receipt to delivery, with photos and documents.",
        source: "Origin: orders created outside the portal, with their status history.",
        entryHint: "For an order created by the team and followed by hand: this screen.",
        hide: "Hide help",
        show: "Show help",
        hiddenNotice: "Help hidden for this account. The “Show help” button brings it back at any time.",
      },
      ar: {
        helpTitle: "الطلبات المدخلة داخليًا",
        helpAction: "تتابع هنا الطلبات التي سجّلها الفريق، من الاستلام إلى التسليم، مع الصور والمستندات.",
        source: "المصدر: طلبات أُنشئت خارج البوابة، مع سجل حالاتها.",
        entryHint: "لطلب أنشأه الفريق ويُتابع يدويًا: هذه الشاشة.",
        hide: "إخفاء المساعدة",
        show: "إظهار المساعدة",
        hiddenNotice: "أُخفيت المساعدة لهذا الحساب. زر «إظهار المساعدة» يعيدها في أي وقت.",
      },
      ru: {
        helpTitle: "Заказы, внесённые внутри",
        helpAction: "Здесь вы ведёте заказы, записанные командой, от получения до доставки, с фотографиями и документами.",
        source: "Источник: заказы, созданные вне портала, с историей статусов.",
        entryHint: "Для заказа, созданного командой и ведущегося вручную: этот экран.",
        hide: "Скрыть справку",
        show: "Показать справку",
        hiddenNotice: "Справка скрыта для этой учётной записи. Кнопка «Показать справку» вернёт её в любой момент.",
      },
      uk: {
        helpTitle: "Замовлення, внесені всередині",
        helpAction: "Тут ви ведете замовлення, записані командою, від отримання до доставки, з фотографіями та документами.",
        source: "Джерело: замовлення, створені поза порталом, з історією статусів.",
        entryHint: "Для замовлення, створеного командою і яке ведеться вручну: цей екран.",
        hide: "Приховати довідку",
        show: "Показати довідку",
        hiddenNotice: "Довідку приховано для цього облікового запису. Кнопка «Показати довідку» поверне її будь-коли.",
      },
    },
  },
] as const;

export const OPERATIONS_STORAGE_PREFIX = "semel.admin.operations-help.v1:";

/** L’écran décrit par son identifiant ; `undefined` si l’identifiant est inconnu. */
export function operationsScreen(id: OperationsScreenId): OperationsScreen {
  const found = OPERATIONS_SCREENS.find((screen) => screen.id === id);
  if (!found) throw new Error(`Écran d’opérations inconnu : ${id}`);
  return found;
}

/**
 * Clé de préférence : le compte d’abord, puis l’écran. Sans compte identifié,
 * aucune clé n’est produite — une session absente ne laisse pas la préférence
 * du compte précédent à l’écran.
 */
export function operationsPreferenceKey(accountId: string | null | undefined, id: OperationsScreenId): string | null {
  const account = typeof accountId === "string" ? accountId.trim() : "";
  if (!account) return null;
  return OPERATIONS_STORAGE_PREFIX + encodeURIComponent(account) + ":" + id;
}

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

/** L’aide est-elle masquée pour ce compte sur cet écran ? Par défaut : visible. */
export function readOperationsHelpHidden(
  storage: PreferenceStorage | null | undefined,
  accountId: string | null | undefined,
  id: OperationsScreenId,
): boolean {
  const key = operationsPreferenceKey(accountId, id);
  if (!key || !storage) return false;
  try {
    return storage.getItem(key) === "hidden";
  } catch {
    return false;
  }
}

/** Enregistre le choix du compte pour cet écran ; renvoie false si rien n’a pu être écrit. */
export function writeOperationsHelpHidden(
  storage: PreferenceStorage | null | undefined,
  accountId: string | null | undefined,
  id: OperationsScreenId,
  hidden: boolean,
): boolean {
  const key = operationsPreferenceKey(accountId, id);
  if (!key || !storage) return false;
  try {
    storage.setItem(key, hidden ? "hidden" : "shown");
    return true;
  } catch {
    return false;
  }
}

/** Le stockage local du navigateur, ou null s’il est inaccessible (mode privé). */
export function browserOperationsStorage(): PreferenceStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
