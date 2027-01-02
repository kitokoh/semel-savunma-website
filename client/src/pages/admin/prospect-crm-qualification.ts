/**
 * Lot #83 — qualification visible dans le CRM de prospection (fichier dédié).
 *
 * Texte de l'écran ProspectCRM, dans les six langues publiées (fr, en, tr,
 * ar, ru, uk). Fichier propre au lot : il ne touche ni le dictionnaire global
 * (`i18n/dictionary.ts`), ni le serveur commun, ni les dépendances partagées.
 *
 * Une qualification (client, en cours, prospect, ne pas contacter) décrit le
 * contact ; elle ne vaut JAMAIS accord pour recevoir les vœux. L'accord
 * explicite est un autre fait, vérifié au moment de la campagne de vœux.
 */
import type { Locale } from "@/i18n/dictionary";

export const qualificationLabels = ["client", "in_progress", "prospect", "do_not_contact"] as const;
export type QualificationLabel = (typeof qualificationLabels)[number];

type Copy = {
  title: string;
  intro: string;
  search: string;
  empty: string;
  claim: string;
  stale: string;
  owner: string;
  colleague: string;
  privateAccess: string;
  share: string;
  revoke: string;
  candidate: string;
  confirmLink: string;
  unlink: string;
  noAccount: string;
  stages: readonly [string, string, string, string];
  activity: string;
  assignment: string;
  sharing: string;
  account: string;
  stage: string;
  error: string;
  linked: string;
  loading: string;
  contact: string;
  qualification: string;
  qualificationHelp: string;
  notConsent: string;
  save: string;
  saved: string;
  same: string;
  notOwner: string;
  unqualified: string;
  values: Record<QualificationLabel, string>;
};

export const prospectCrmCopy: Record<Locale, Copy> = {
  fr: {
    title: "Dossiers partagés",
    intro: "Une seule fiche par adresse, même entre campagnes. Les droits d’envoi restent inchangés.",
    search: "Rechercher un contact",
    empty: "Aucun contact",
    claim: "Prendre en charge",
    stale: "Privé ou indisponible. Actualiser",
    owner: "Responsable",
    colleague: "Collaborateur",
    privateAccess: "Accès privé",
    share: "Partager",
    revoke: "Retirer l’accès",
    candidate: "Compte client de même adresse",
    confirmLink: "Confirmer le rattachement",
    unlink: "Retirer le lien",
    noAccount: "Aucun compte correspondant",
    stages: ["Nouveau", "Vérifié", "À relancer", "Clos"],
    activity: "Activité récente",
    assignment: "Attribution",
    sharing: "Partage",
    account: "Compte client",
    stage: "Étape",
    error: "Un changement est intervenu. Actualisez le dossier.",
    linked: "Compte lié",
    loading: "Chargement…",
    contact: "Contact",
    qualification: "Qualification du contact",
    qualificationHelp: "La qualification décrit ce contact pour l’équipe. Elle ne vaut pas accord pour recevoir les vœux : l’accord explicite reste vérifié séparément avant toute campagne de vœux.",
    notConsent: "Une qualification ne vaut pas accord pour recevoir les vœux.",
    save: "Enregistrer la qualification",
    saved: "Qualification enregistrée.",
    same: "Cette qualification est déjà celle du contact.",
    notOwner: "Seul le responsable peut modifier la qualification.",
    unqualified: "Non qualifié",
    values: { client: "Client", in_progress: "En cours", prospect: "Prospect", do_not_contact: "Ne pas contacter" },
  },
  en: {
    title: "Shared cases",
    intro: "One record per address across campaigns. Sending permissions remain unchanged.",
    search: "Find a contact",
    empty: "No contacts",
    claim: "Take ownership",
    stale: "Private or unavailable. Refresh",
    owner: "Owner",
    colleague: "Collaborator",
    privateAccess: "Private access",
    share: "Share",
    revoke: "Revoke access",
    candidate: "Customer account with matching email",
    confirmLink: "Confirm link",
    unlink: "Unlink",
    noAccount: "No matching account",
    stages: ["New", "Reviewed", "Follow up", "Closed"],
    activity: "Recent activity",
    assignment: "Assignment",
    sharing: "Sharing",
    account: "Customer account",
    stage: "Stage",
    error: "The case changed. Refresh to continue.",
    linked: "Account linked",
    loading: "Loading…",
    contact: "Contact",
    qualification: "Contact qualification",
    qualificationHelp: "The qualification describes this contact for the team. It is not consent to receive greetings: explicit consent is still checked separately before any greetings campaign.",
    notConsent: "A qualification is not consent to receive greetings.",
    save: "Save qualification",
    saved: "Qualification saved.",
    same: "This qualification is already set on the contact.",
    notOwner: "Only the owner can change the qualification.",
    unqualified: "Unqualified",
    values: { client: "Client", in_progress: "In progress", prospect: "Prospect", do_not_contact: "Do not contact" },
  },
  tr: {
    title: "Paylaşılan dosyalar",
    intro: "Kampanyalar arasında her adres için tek kayıt. Gönderim izinleri değişmez.",
    search: "Kişi ara",
    empty: "Kişi yok",
    claim: "Üstlen",
    stale: "Özel veya kullanılamıyor. Yenile",
    owner: "Sorumlu",
    colleague: "İş birliği",
    privateAccess: "Özel erişim",
    share: "Paylaş",
    revoke: "Erişimi kaldır",
    candidate: "Aynı e-postalı müşteri hesabı",
    confirmLink: "Bağlantıyı onayla",
    unlink: "Bağlantıyı kaldır",
    noAccount: "Eşleşen hesap yok",
    stages: ["Yeni", "İncelendi", "Takip edilecek", "Kapalı"],
    activity: "Son işlemler",
    assignment: "Atama",
    sharing: "Paylaşım",
    account: "Müşteri hesabı",
    stage: "Aşama",
    error: "Dosya değişti. Yenileyin.",
    linked: "Hesap bağlı",
    loading: "Yükleniyor…",
    contact: "Kişi",
    qualification: "Kişi niteliği",
    qualificationHelp: "Nitelik, bu kişiyi ekip için tanımlar. Dilek mesajı almaya rıza anlamına gelmez: açık rıza, her dilek kampanyasından önce ayrıca denetlenir.",
    notConsent: "Bir nitelik, dilek mesajı almaya rıza değildir.",
    save: "Nitelyi kaydet",
    saved: "Nitelik kaydedildi.",
    same: "Bu nitelik kişide zaten kayıtlı.",
    notOwner: "Nitelyi yalnızca sorumlu değiştirebilir.",
    unqualified: "Niteliksiz",
    values: { client: "Müşteri", in_progress: "Devam ediyor", prospect: "Aday", do_not_contact: "İletişim kurmayın" },
  },
  ar: {
    title: "الملفات المشتركة",
    intro: "ملف واحد لكل عنوان عبر الحملات. لا تتغير أذونات الإرسال.",
    search: "ابحث عن جهة اتصال",
    empty: "لا توجد جهات اتصال",
    claim: "تولّي الملف",
    stale: "خاص أو غير متاح. تحديث",
    owner: "المسؤول",
    colleague: "المتعاون",
    privateAccess: "وصول خاص",
    share: "مشاركة",
    revoke: "سحب الوصول",
    candidate: "حساب عميل بنفس البريد",
    confirmLink: "تأكيد الربط",
    unlink: "إلغاء الربط",
    noAccount: "لا يوجد حساب مطابق",
    stages: ["جديد", "تمت المراجعة", "للمتابعة", "مغلق"],
    activity: "النشاط الأخير",
    assignment: "تعيين",
    sharing: "مشاركة",
    account: "حساب العميل",
    stage: "المرحلة",
    error: "تغير الملف. حدّث الصفحة.",
    linked: "تم ربط الحساب",
    loading: "جارٍ التحميل…",
    contact: "جهة الاتصال",
    qualification: "تصنيف جهة الاتصال",
    qualificationHelp: "التصنيف يصف جهة الاتصال للفريق. وهو ليس موافقة على تلقي التهاني: تُتحقق الموافقة الصريحة بشكل منفصل قبل أي حملة تهانٍ.",
    notConsent: "التصنيف لا يُعد موافقة على تلقي التهاني.",
    save: "حفظ التصنيف",
    saved: "تم حفظ التصنيف.",
    same: "هذا التصنيف مسجّل على جهة الاتصال بالفعل.",
    notOwner: "المسؤول وحده يستطيع تغيير التصنيف.",
    unqualified: "غير مصنف",
    values: { client: "عميل", in_progress: "قيد التحويل", prospect: "محتمل", do_not_contact: "لا تتواصل" },
  },
  ru: {
    title: "Общие дела",
    intro: "Одна запись для каждого адреса во всех кампаниях. Разрешения на рассылку не меняются.",
    search: "Найти контакт",
    empty: "Нет контактов",
    claim: "Взять в работу",
    stale: "Закрыто или недоступно. Обновить",
    owner: "Ответственный",
    colleague: "Коллега",
    privateAccess: "Личный доступ",
    share: "Поделиться",
    revoke: "Закрыть доступ",
    candidate: "Клиент с таким же адресом",
    confirmLink: "Подтвердить связь",
    unlink: "Отвязать",
    noAccount: "Аккаунт не найден",
    stages: ["Новый", "Проверено", "Связаться", "Закрыто"],
    activity: "Последние действия",
    assignment: "Назначение",
    sharing: "Доступ",
    account: "Клиент",
    stage: "Этап",
    error: "Дело изменилось. Обновите.",
    linked: "Аккаунт привязан",
    loading: "Загрузка…",
    contact: "Контакт",
    qualification: "Квалификация контакта",
    qualificationHelp: "Квалификация описывает контакт для команды. Это не согласие на получение поздравлений: явное согласие проверяется отдельно перед любой кампанией поздравлений.",
    notConsent: "Квалификация не является согласием на получение поздравлений.",
    save: "Сохранить квалификацию",
    saved: "Квалификация сохранена.",
    same: "Эта квалификация уже установлена у контакта.",
    notOwner: "Менять квалификацию может только ответственный.",
    unqualified: "Без квалификации",
    values: { client: "Клиент", in_progress: "В работе", prospect: "Потенциальный", do_not_contact: "Не связываться" },
  },
  uk: {
    title: "Спільні справи",
    intro: "Один запис на адресу в усіх кампаніях. Дозволи на розсилку не змінюються.",
    search: "Знайти контакт",
    empty: "Контактів немає",
    claim: "Взяти в роботу",
    stale: "Приватно або недоступно. Оновити",
    owner: "Відповідальний",
    colleague: "Колега",
    privateAccess: "Приватний доступ",
    share: "Поділитися",
    revoke: "Забрати доступ",
    candidate: "Клієнт із такою самою адресою",
    confirmLink: "Підтвердити зв’язок",
    unlink: "Від’єднати",
    noAccount: "Збігів немає",
    stages: ["Новий", "Перевірено", "Зв’язатися", "Закрито"],
    activity: "Останні дії",
    assignment: "Призначення",
    sharing: "Доступ",
    account: "Клієнт",
    stage: "Етап",
    error: "Справа змінилася. Оновіть.",
    linked: "Обліковий запис прив’язано",
    loading: "Завантаження…",
    contact: "Контакт",
    qualification: "Кваліфікація контакту",
    qualificationHelp: "Кваліфікація описує контакт для команди. Це не згода на отримання привітань: явна згода перевіряється окремо перед будь-якою кампанією привітань.",
    notConsent: "Кваліфікація не є згодою на отримання привітань.",
    save: "Зберегти кваліфікацію",
    saved: "Кваліфікацію збережено.",
    same: "Ця кваліфікація вже встановлена для контакту.",
    notOwner: "Змінювати кваліфікацію може лише відповідальний.",
    unqualified: "Без кваліфікації",
    values: { client: "Клієнт", in_progress: "У роботі", prospect: "Потенційний", do_not_contact: "Не зв'язуватися" },
  },
};

/** Lecture sûre d'une valeur de qualification reçue du serveur ou d'un import. */
export function parseQualificationLabel(raw: unknown): QualificationLabel | null {
  return typeof raw === "string" && (qualificationLabels as readonly string[]).includes(raw)
    ? (raw as QualificationLabel)
    : null;
}

/** Libellé traduit d'une qualification ; `null` pour une valeur inconnue ou vide. */
export function qualificationText(copy: Copy, raw: unknown): string | null {
  const value = parseQualificationLabel(raw);
  return value ? copy.values[value] : null;
}
