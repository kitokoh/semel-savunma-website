/**
 * Guide de prospection : contenus des sept étapes, traduits dans les six
 * langues. Aucun appel réseau, aucune écriture : ce module ne fournit que du
 * texte, l'écran décide de l'afficher ou de le masquer.
 */
import type { Locale } from "@/i18n/dictionary";

export const PROSPECTION_GUIDE_KEYS = [
  "campaign",
  "import",
  "preview",
  "dedupe",
  "validation",
  "tracking",
  "exclusions",
  "limit",
] as const;

export type ProspectionGuideKey = (typeof PROSPECTION_GUIDE_KEYS)[number];

type GuideCopy = Readonly<{
  title: string;
  toggleShow: string;
  toggleHide: string;
  demoTitle: string;
  demoStart: string;
  demoStop: string;
  demoNote: string;
  demoExample: string;
  demoKept: string;
  demoDuplicate: string;
  demoLimitTitle: string;
  demoLimitInput: string;
  demoLimitResult: string;
  demoNothing: string;
  steps: Readonly<Record<ProspectionGuideKey, Readonly<{ title: string; body: string }>>>;
}>;

const GUIDE: Record<Locale, GuideCopy> = {
  fr: {
    title: "Guide de la prospection",
    toggleShow: "Afficher le guide",
    toggleHide: "Masquer le guide",
    demoTitle: "Parcours découverte (sans envoi)",
    demoStart: "Essayer avec un exemple fictif",
    demoStop: "Quitter la démonstration",
    demoNote: "Démonstration locale : aucune adresse réelle, aucun courriel, aucun appel IA, aucun import et aucune écriture serveur.",
    demoExample: "Exemple d'import (fichier fictif)",
    demoKept: "Adresse retenue",
    demoDuplicate: "Doublon écarté",
    demoLimitTitle: "Plafond quotidien de la démonstration",
    demoLimitInput: "Envois déjà comptés aujourd’hui",
    demoLimitResult: "partiraient aujourd’hui",
    demoNothing: "Rien ne partirait : le plafond du jour est atteint.",
    steps: {
      campaign: { title: "Campagne", body: "Une campagne regroupe des contacts et un objectif. Créez-la, choisissez-la, puis travaillez ses contacts. Aucun message ne part sans votre action." },
      import: { title: "Import", body: "Déposez un CSV ou XLSX (2 Mo, 5 000 lignes). Les colonnes reconnues sont e-mail, propriétaire, domaine d’intérêt et qualification." },
      preview: { title: "Aperçu", body: "L’aperçu montre les lignes retenues, les lignes écartées et leur motif. Décochez une ligne pour l’exclure avant l’import." },
      dedupe: { title: "Dédoublonnage", body: "Deux lignes qui désignent la même boîte (casse ou point turc près) ne deviennent qu’un contact ; la seconde est écartée et signalée." },
      validation: { title: "Validation", body: "Vous relisez chaque brouillon puis validez. Rien n’est envoyé avant cette validation, contact par contact." },
      tracking: { title: "Suivi", body: "Le suivi liste les états (brouillon, validé, envoyé, échec) et permet de noter une réponse ou une désinscription." },
      exclusions: { title: "Exclusions", body: "Les clients, contacts en cours, désinscrits et « ne pas contacter » sont bloqués et visibles dans la revue." },
      limit: { title: "Plafond", body: "Chaque campagne a un plafond quotidien (1 à 5 000). Au-delà, les contacts restent validés et repartent le lendemain." },
    },
  },
  en: {
    title: "Prospecting guide",
    toggleShow: "Show the guide",
    toggleHide: "Hide the guide",
    demoTitle: "Discovery walkthrough (no sending)",
    demoStart: "Try with a fictional example",
    demoStop: "Leave the demonstration",
    demoNote: "Local demonstration: no real address, no email, no AI call, no import and no server write.",
    demoExample: "Import example (fictional file)",
    demoKept: "Address kept",
    demoDuplicate: "Duplicate skipped",
    demoLimitTitle: "Daily limit of the demonstration",
    demoLimitInput: "Sends already counted today",
    demoLimitResult: "would go out today",
    demoNothing: "Nothing would go out: today's limit is reached.",
    steps: {
      campaign: { title: "Campaign", body: "A campaign gathers contacts and one goal. Create it, select it, then work its contacts. No message leaves without your action." },
      import: { title: "Import", body: "Drop a CSV or XLSX file (2 MB, 5,000 rows). Recognised columns are email, owner, area of interest and qualification." },
      preview: { title: "Preview", body: "The preview shows kept rows, skipped rows and the reason. Untick a row to exclude it before importing." },
      dedupe: { title: "Deduplication", body: "Two rows naming the same mailbox (case or Turkish dot aside) become one contact; the second is skipped and reported." },
      validation: { title: "Approval", body: "You review each draft, then approve it. Nothing is sent before that approval, contact by contact." },
      tracking: { title: "Tracking", body: "Tracking lists the states (draft, approved, sent, failed) and lets you record a reply or an unsubscription." },
      exclusions: { title: "Exclusions", body: "Clients, in-progress contacts, unsubscribed and “do not contact” addresses are blocked and shown in the review." },
      limit: { title: "Daily limit", body: "Each campaign has a daily limit (1 to 5,000). Beyond it, contacts stay approved and go out the next day." },
    },
  },
  tr: {
    title: "Prospeksiyon rehberi",
    toggleShow: "Rehberi göster",
    toggleHide: "Rehberi gizle",
    demoTitle: "Keşif turu (gönderim yok)",
    demoStart: "Kurgusal bir örnekle dene",
    demoStop: "Gösterimden çık",
    demoNote: "Yerel gösterim: gerçek adres yok, e-posta yok, yapay zekâ çağrısı yok, içe aktarma ve sunucuya yazma yok.",
    demoExample: "İçe aktarma örneği (kurgusal dosya)",
    demoKept: "Saklanan adres",
    demoDuplicate: "Yinelenen atlandı",
    demoLimitTitle: "Gösterimin günlük sınırı",
    demoLimitInput: "Bugün sayılan gönderimler",
    demoLimitResult: "bugün giderdi",
    demoNothing: "Hiçbir şey gitmezdi: bugünün sınırına ulaşıldı.",
    steps: {
      campaign: { title: "Kampanya", body: "Bir kampanya kişileri ve tek bir hedefi toplar. Oluşturun, seçin, sonra kişileri üzerinde çalışın. Sizin işleminiz olmadan mesaj gitmez." },
      import: { title: "İçe aktarma", body: "CSV veya XLSX dosyası bırakın (2 MB, 5.000 satır). Tanınan sütunlar: e-posta, sahip, ilgi alanı ve nitelik." },
      preview: { title: "Önizleme", body: "Önizleme saklanan satırları, atlanan satırları ve nedenini gösterir. İçe aktarmadan önce satırın işaretini kaldırarak dışlayın." },
      dedupe: { title: "Yinelenenleri ayıklama", body: "Aynı kutuyu gösteren iki satır (büyük-küçük harf veya Türkçe nokta farkıyla) tek kişi olur; ikincisi atlanır ve bildirilir." },
      validation: { title: "Onay", body: "Her taslağı inceler, sonra onaylarsınız. Bu onaydan önce hiçbir şey gönderilmez, kişi kişi." },
      tracking: { title: "Takip", body: "Takip durumları listeler (taslak, onaylı, gönderildi, başarısız) ve yanıt ya da abonelikten çıkma kaydına izin verir." },
      exclusions: { title: "Dışlamalar", body: "Müşteriler, dönüşümdeki kişiler, abonelikten çıkanlar ve “iletişim kurmayın” adresleri engellenir ve incelemede görünür." },
      limit: { title: "Günlük sınır", body: "Her kampanyanın günlük sınırı vardır (1 ile 5.000). Sınırın ötesindeki kişiler onaylı kalır ve ertesi gün gider." },
    },
  },
  ar: {
    title: "دليل الاستكشاف",
    toggleShow: "إظهار الدليل",
    toggleHide: "إخفاء الدليل",
    demoTitle: "مسار استكشافي (دون إرسال)",
    demoStart: "جرّب بمثال خيالي",
    demoStop: "مغادرة العرض التوضيحي",
    demoNote: "عرض محلي: لا عنوان حقيقي ولا بريد ولا استدعاء للذكاء الاصطناعي ولا استيراد ولا كتابة على الخادم.",
    demoExample: "مثال استيراد (ملف خيالي)",
    demoKept: "العنوان المحتفظ به",
    demoDuplicate: "المكرر المستبعد",
    demoLimitTitle: "الحد اليومي للعرض التوضيحي",
    demoLimitInput: "الإرسالات المحسوبة اليوم",
    demoLimitResult: "كانت ستُرسل اليوم",
    demoNothing: "لن يُرسل شيء: تم بلوغ حد اليوم.",
    steps: {
      campaign: { title: "الحملة", body: "تجمع الحملة جهات الاتصال وهدفًا واحدًا. أنشئها واخترها ثم اعمل على جهات اتصالها. لا رسالة تُرسل دون إجرائك." },
      import: { title: "الاستيراد", body: "أفلِت ملف CSV أو XLSX (2 ميغابايت، 5000 سطر). الأعمدة المعروفة: البريد والمالك ومجال الاهتمام والتصنيف." },
      preview: { title: "المعاينة", body: "تُظهر المعاينة الصفوف المحتفظ بها والمستبعدة وسببها. أزل علامة أي صف لاستبعاده قبل الاستيراد." },
      dedupe: { title: "إزالة التكرار", body: "صفّان يشيران إلى البريد نفسه (مع اختلاف الحالة أو النقطة التركية) يصيران جهة واحدة؛ يُستبعد الثاني ويُبلَّغ عنه." },
      validation: { title: "الموافقة", body: "تراجع كل مسودة ثم توافق عليها. لا شيء يُرسل قبل هذه الموافقة، جهة اتصال بعد أخرى." },
      tracking: { title: "المتابعة", body: "تسرد المتابعة الحالات (مسودة، موافق عليه، أُرسل، فشل) وتتيح تسجيل رد أو إلغاء اشتراك." },
      exclusions: { title: "الاستبعادات", body: "العملاء والجهات قيد التحويل والملغاة اشتراكاتها و«لا تتواصل» محظورة وتظهر في المراجعة." },
      limit: { title: "الحد اليومي", body: "لكل حملة حد يومي (من 1 إلى 5000). فوقه تبقى الجهات موافَقًا عليها وتُرسل في اليوم التالي." },
    },
  },
  ru: {
    title: "Руководство по поиску возможностей",
    toggleShow: "Показать руководство",
    toggleHide: "Скрыть руководство",
    demoTitle: "Ознакомительный проход (без отправки)",
    demoStart: "Попробовать на вымышленном примере",
    demoStop: "Выйти из демонстрации",
    demoNote: "Локальная демонстрация: нет реального адреса, письма, вызова ИИ, импорта и записи на сервер.",
    demoExample: "Пример импорта (вымышленный файл)",
    demoKept: "Сохранённый адрес",
    demoDuplicate: "Дубликат пропущен",
    demoLimitTitle: "Дневной лимит демонстрации",
    demoLimitInput: "Отправок уже учтено сегодня",
    demoLimitResult: "ушли бы сегодня",
    demoNothing: "Ничего бы не ушло: дневной лимит достигнут.",
    steps: {
      campaign: { title: "Кампания", body: "Кампания объединяет контакты и одну цель. Создайте её, выберите, затем работайте с контактами. Без вашего действия письмо не уходит." },
      import: { title: "Импорт", body: "Перетащите файл CSV или XLSX (2 МБ, 5000 строк). Распознаваемые столбцы: почта, владелец, сфера интереса и квалификация." },
      preview: { title: "Предпросмотр", body: "Предпросмотр показывает сохранённые строки, пропущенные строки и причину. Снимите отметку со строки, чтобы исключить её до импорта." },
      dedupe: { title: "Удаление дублей", body: "Две строки на один ящик (с учётом регистра или турецкой точки) дают один контакт; вторая пропускается и отмечается." },
      validation: { title: "Утверждение", body: "Вы просматриваете каждый черновик, затем утверждаете. До этого ничего не отправляется, контакт за контактом." },
      tracking: { title: "Учёт", body: "Учёт перечисляет статусы (черновик, утверждён, отправлен, ошибка) и позволяет отметить ответ или отписку." },
      exclusions: { title: "Исключения", body: "Клиенты, контакты в процессе, отписавшиеся и «не связываться» заблокированы и видны при проверке." },
      limit: { title: "Дневной лимит", body: "У каждой кампании есть дневной лимит (от 1 до 5000). Сверх него контакты остаются утверждёнными и уходят на следующий день." },
    },
  },
  uk: {
    title: "Довідник із пошуку можливостей",
    toggleShow: "Показати довідник",
    toggleHide: "Сховати довідник",
    demoTitle: "Ознайомчий прохід (без надсилання)",
    demoStart: "Спробувати на вигаданому прикладі",
    demoStop: "Вийти з демонстрації",
    demoNote: "Локальна демонстрація: немає справжньої адреси, листа, виклику ШІ, імпорту та запису на сервер.",
    demoExample: "Приклад імпорту (вигаданий файл)",
    demoKept: "Збережена адреса",
    demoDuplicate: "Дублікат пропущено",
    demoLimitTitle: "Денний ліміт демонстрації",
    demoLimitInput: "Надсилань уже враховано сьогодні",
    demoLimitResult: "пішли б сьогодні",
    demoNothing: "Нічого б не пішло: денний ліміт вичерпано.",
    steps: {
      campaign: { title: "Кампанія", body: "Кампанія об'єднує контакти й одну мету. Створіть її, виберіть, потім працюйте з контактами. Без вашої дії лист не йде." },
      import: { title: "Імпорт", body: "Перетягніть файл CSV або XLSX (2 МБ, 5000 рядків). Розпізнавані стовпці: пошта, власник, сфера інтересу та кваліфікація." },
      preview: { title: "Попередній перегляд", body: "Перегляд показує збережені рядки, пропущені рядки та причину. Зніміть позначку з рядка, щоб виключити його до імпорту." },
      dedupe: { title: "Вилучення дублікатів", body: "Два рядки на одну скриньку (з урахуванням регістру чи турецької точки) дають один контакт; другий пропускається й позначається." },
      validation: { title: "Затвердження", body: "Ви переглядаєте кожну чернетку, потім затверджуєте. До цього нічого не надсилається, контакт за контактом." },
      tracking: { title: "Облік", body: "Облік перелічує стани (чернетка, затверджено, надіслано, помилка) і дозволяє зафіксувати відповідь чи відписку." },
      exclusions: { title: "Виключення", body: "Клієнти, контакти в процесі, відписані та «не зв'язуватися» заблоковані й видимі під час перевірки." },
      limit: { title: "Денний ліміт", body: "У кожної кампанії є денний ліміт (від 1 до 5000). Понад нього контакти лишаються затвердженими й ідуть наступного дня." },
    },
  },
};

export function prospectionGuide(locale: Locale): GuideCopy {
  return GUIDE[locale] ?? GUIDE.fr;
}
