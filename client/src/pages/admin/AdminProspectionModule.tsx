import { useMemo, useRef, useState } from "react";
import { Check, Globe, Inbox, Mail, Send, Sparkles, Upload, X } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { trpc } from "@/_core/trpc";
import { AdminShell } from "./AdminDashboard";
import { guessColumns, mapRows, parseSpreadsheet, type ImportRow, type ParsedSheet } from "./prospection-import";

const COPY = {
  fr: {
    title: "Prospection",
    intro: "Importez une liste de contacts, laissez l'IA rédiger un e-mail personnalisé pour chacun, validez, puis envoyez. Vous pouvez aussi laisser le module rechercher des contacts en ligne.",
    campaigns: "Campagnes",
    newCampaign: "Nouvelle campagne",
    campaignName: "Nom de la campagne",
    brief: "Contexte / offre (facultatif)",
    create: "Créer",
    selectCampaign: "Choisissez une campagne pour commencer.",
    tabImport: "Importer un fichier",
    tabDiscover: "Recherche en ligne",
    tabReview: "Brouillons à valider",
    tabSend: "Envoi et suivi",
    dropFile: "Fichier Excel (.xlsx) ou CSV (adresse e-mail, propriétaire, domaine d'intérêt)",
    mapping: "Correspondance des colonnes",
    colEmail: "Colonne e-mail",
    colOwner: "Colonne propriétaire",
    colInterest: "Colonne domaine d'intérêt",
    preview: "Aperçu",
    importBtn: "Importer les contacts",
    imported: "contacts importés",
    invalidRows: "lignes ignorées (e-mail invalide)",
    duplicates: "doublons",
    discoverQuery: "Recherche (ex. « distributeurs pièces industrielles Turquie »)",
    discoverInterest: "Domaine d'intérêt à associer",
    discoverBtn: "Rechercher des contacts",
    discoverHint: "Le module parcourt des pages publiques et extrait les adresses e-mail visibles. Les contacts trouvés arrivent en « candidats » : acceptez-les avant de rédiger.",
    found: "adresses trouvées",
    added: "nouvelles",
    acceptCandidates: "Accepter les candidats",
    accepted: "candidats acceptés",
    generate: "Rédiger les brouillons avec l'IA",
    generating: "Rédaction en cours…",
    drafted: "brouillons rédigés",
    language: "Langue des e-mails",
    noContacts: "Aucun contact pour le moment.",
    status: "Statut",
    subject: "Objet",
    body: "Message",
    save: "Enregistrer",
    approve: "Valider",
    approveAll: "Tout valider",
    reject: "Rejeter",
    sendApproved: "Envoyer les e-mails validés",
    sendHint: "Seuls les contacts au statut « validé » sont envoyés. Rien n'est envoyé sans votre validation.",
    sent: "envoyés",
    attempted: "tentés",
    st_candidate: "Candidat",
    st_pending: "À rédiger",
    st_drafted: "Brouillon",
    st_approved: "Validé",
    st_sent: "Envoyé",
    st_sending: "Envoi en cours",
    st_failed: "Échec",
    st_skipped: "Rejeté",
    owner: "Propriétaire",
    interest: "Domaine",
    source: "Source",
    error: "Erreur",
    loading: "Chargement…",
    errorGeneric: "L'opération a échoué. Réessayez.",
  },
  en: {
    title: "Prospecting",
    intro: "Import a contact list, let AI draft a personalized email for each one, review and approve, then send. You can also let the module find contacts online.",
    campaigns: "Campaigns",
    newCampaign: "New campaign",
    campaignName: "Campaign name",
    brief: "Context / offer (optional)",
    create: "Create",
    selectCampaign: "Choose a campaign to start.",
    tabImport: "Import a file",
    tabDiscover: "Online search",
    tabReview: "Drafts to review",
    tabSend: "Sending & tracking",
    dropFile: "Excel (.xlsx) or CSV file (email, owner, area of interest)",
    mapping: "Column mapping",
    colEmail: "Email column",
    colOwner: "Owner column",
    colInterest: "Interest column",
    preview: "Preview",
    importBtn: "Import contacts",
    imported: "contacts imported",
    invalidRows: "rows skipped (invalid email)",
    duplicates: "duplicates",
    discoverQuery: "Search (e.g. \"industrial parts distributors Turkey\")",
    discoverInterest: "Area of interest to attach",
    discoverBtn: "Find contacts",
    discoverHint: "The module scans public pages and extracts visible email addresses. Found contacts arrive as \"candidates\": accept them before drafting.",
    found: "addresses found",
    added: "new",
    acceptCandidates: "Accept candidates",
    accepted: "candidates accepted",
    generate: "Draft emails with AI",
    generating: "Drafting…",
    drafted: "drafts written",
    language: "Email language",
    noContacts: "No contacts yet.",
    status: "Status",
    subject: "Subject",
    body: "Message",
    save: "Save",
    approve: "Approve",
    approveAll: "Approve all",
    reject: "Reject",
    sendApproved: "Send approved emails",
    sendHint: "Only contacts with status \"approved\" are sent. Nothing is sent without your approval.",
    sent: "sent",
    attempted: "attempted",
    st_candidate: "Candidate",
    st_pending: "To draft",
    st_drafted: "Draft",
    st_approved: "Approved",
    st_sent: "Sent",
    st_sending: "Sending",
    st_failed: "Failed",
    st_skipped: "Rejected",
    owner: "Owner",
    interest: "Area",
    source: "Source",
    error: "Error",
    loading: "Loading…",
    errorGeneric: "The operation failed. Please try again.",
  },
  tr: {
    title: "Prospeksiyon",
    intro: "Kişi listesi içe aktarın, yapay zekâ her biri için kişiselleştirilmiş e-posta hazırlasın, onaylayın ve gönderin. Modül çevrimiçi kişi de bulabilir.",
    campaigns: "Kampanyalar",
    newCampaign: "Yeni kampanya",
    campaignName: "Kampanya adı",
    brief: "Bağlam / teklif (isteğe bağlı)",
    create: "Oluştur",
    selectCampaign: "Başlamak için bir kampanya seçin.",
    tabImport: "Dosya içe aktar",
    tabDiscover: "Çevrimiçi arama",
    tabReview: "İncelenecek taslaklar",
    tabSend: "Gönderim ve takip",
    dropFile: "Excel (.xlsx) veya CSV dosyası (e-posta, sahip, ilgi alanı)",
    mapping: "Sütun eşleme",
    colEmail: "E-posta sütunu",
    colOwner: "Sahip sütunu",
    colInterest: "İlgi alanı sütunu",
    preview: "Önizleme",
    importBtn: "Kişileri içe aktar",
    imported: "kişi içe aktarıldı",
    invalidRows: "satır atlandı (geçersiz e-posta)",
    duplicates: "yinelenen",
    discoverQuery: "Arama (örn. \"endüstriyel parça distribütörleri Türkiye\")",
    discoverInterest: "Eklenecek ilgi alanı",
    discoverBtn: "Kişi bul",
    discoverHint: "Modül herkese açık sayfaları tarar ve görünen e-posta adreslerini çıkarır. Bulunan kişiler \"aday\" olarak gelir: taslak öncesi kabul edin.",
    found: "adres bulundu",
    added: "yeni",
    acceptCandidates: "Adayları kabul et",
    accepted: "aday kabul edildi",
    generate: "Taslakları yapay zekâ ile yaz",
    generating: "Yazılıyor…",
    drafted: "taslak yazıldı",
    language: "E-posta dili",
    noContacts: "Henüz kişi yok.",
    status: "Durum",
    subject: "Konu",
    body: "Mesaj",
    save: "Kaydet",
    approve: "Onayla",
    approveAll: "Tümünü onayla",
    reject: "Reddet",
    sendApproved: "Onaylanan e-postaları gönder",
    sendHint: "Yalnızca \"onaylandı\" durumundaki kişilere gönderilir. Onayınız olmadan hiçbir şey gönderilmez.",
    sent: "gönderildi",
    attempted: "denendi",
    st_candidate: "Aday",
    st_pending: "Yazılacak",
    st_drafted: "Taslak",
    st_approved: "Onaylandı",
    st_sent: "Gönderildi",
    st_sending: "Gönderiliyor",
    st_failed: "Başarısız",
    st_skipped: "Reddedildi",
    owner: "Sahip",
    interest: "Alan",
    source: "Kaynak",
    error: "Hata",
    loading: "Yükleniyor…",
    errorGeneric: "İşlem başarısız oldu. Tekrar deneyin.",
  },
  ar: {
    title: "استكشاف الفرص",
    intro: "استورد قائمة جهات اتصال، ودع الذكاء الاصطناعي يكتب بريدًا مخصصًا لكل منها، ثم راجع ووافق وأرسل. يمكن للموديول أيضًا البحث عن جهات اتصال عبر الإنترنت.",
    campaigns: "الحملات",
    newCampaign: "حملة جديدة",
    campaignName: "اسم الحملة",
    brief: "السياق / العرض (اختياري)",
    create: "إنشاء",
    selectCampaign: "اختر حملة للبدء.",
    tabImport: "استيراد ملف",
    tabDiscover: "بحث عبر الإنترنت",
    tabReview: "مسودات للمراجعة",
    tabSend: "الإرسال والمتابعة",
    dropFile: "ملف Excel (.xlsx) أو CSV (البريد، المالك، مجال الاهتمام)",
    mapping: "مطابقة الأعمدة",
    colEmail: "عمود البريد",
    colOwner: "عمود المالك",
    colInterest: "عمود مجال الاهتمام",
    preview: "معاينة",
    importBtn: "استيراد جهات الاتصال",
    imported: "جهة اتصال مستوردة",
    invalidRows: "صفوف متجاهلة (بريد غير صالح)",
    duplicates: "مكررة",
    discoverQuery: "بحث (مثال: «موزعو قطع صناعية تركيا»)",
    discoverInterest: "مجال الاهتمام المرتبط",
    discoverBtn: "ابحث عن جهات اتصال",
    discoverHint: "يفحص الموديول الصفحات العامة ويستخرج عناوين البريد الظاهرة. تصل النتائج كـ«مرشحين»: اقبلها قبل كتابة المسودات.",
    found: "عنوانًا تم العثور عليه",
    added: "جديد",
    acceptCandidates: "قبول المرشحين",
    accepted: "مرشحًا مقبولًا",
    generate: "اكتب المسودات بالذكاء الاصطناعي",
    generating: "جارٍ الكتابة…",
    drafted: "مسودة مكتوبة",
    language: "لغة البريد",
    noContacts: "لا توجد جهات اتصال بعد.",
    status: "الحالة",
    subject: "الموضوع",
    body: "الرسالة",
    save: "حفظ",
    approve: "موافقة",
    approveAll: "الموافقة على الكل",
    reject: "رفض",
    sendApproved: "إرسال الرسائل الموافق عليها",
    sendHint: "تُرسل فقط جهات الاتصال بحالة «موافق عليه». لا يُرسل شيء دون موافقتك.",
    sent: "أُرسلت",
    attempted: "محاولة",
    st_candidate: "مرشح",
    st_pending: "للكتابة",
    st_drafted: "مسودة",
    st_approved: "موافق عليه",
    st_sent: "أُرسل",
    st_sending: "جارٍ الإرسال",
    st_failed: "فشل",
    st_skipped: "مرفوض",
    owner: "المالك",
    interest: "المجال",
    source: "المصدر",
    error: "خطأ",
    loading: "جارٍ التحميل…",
    errorGeneric: "فشلت العملية. حاول مرة أخرى.",
  },
  ru: {
    title: "Поиск возможностей",
    intro: "Импортируйте список контактов, ИИ подготовит персональное письмо для каждого, проверьте и утвердите, затем отправьте. Модуль также может сам искать контакты в интернете.",
    campaigns: "Кампании",
    newCampaign: "Новая кампания",
    campaignName: "Название кампании",
    brief: "Контекст / предложение (необязательно)",
    create: "Создать",
    selectCampaign: "Выберите кампанию, чтобы начать.",
    tabImport: "Импорт файла",
    tabDiscover: "Поиск в интернете",
    tabReview: "Черновики на проверку",
    tabSend: "Отправка и учёт",
    dropFile: "Файл Excel (.xlsx) или CSV (почта, владелец, сфера интереса)",
    mapping: "Сопоставление столбцов",
    colEmail: "Столбец почты",
    colOwner: "Столбец владельца",
    colInterest: "Столбец сферы интереса",
    preview: "Предпросмотр",
    importBtn: "Импортировать контакты",
    imported: "контактов импортировано",
    invalidRows: "строк пропущено (неверная почта)",
    duplicates: "дубликатов",
    discoverQuery: "Запрос (напр. «дистрибьюторы промышленных деталей Турция»)",
    discoverInterest: "Сфера интереса",
    discoverBtn: "Найти контакты",
    discoverHint: "Модуль просматривает публичные страницы и извлекает видимые адреса почты. Найденные контакты приходят как «кандидаты»: примите их перед подготовкой писем.",
    found: "адресов найдено",
    added: "новых",
    acceptCandidates: "Принять кандидатов",
    accepted: "кандидатов принято",
    generate: "Подготовить черновики с ИИ",
    generating: "Подготовка…",
    drafted: "черновиков готово",
    language: "Язык писем",
    noContacts: "Контактов пока нет.",
    status: "Статус",
    subject: "Тема",
    body: "Сообщение",
    save: "Сохранить",
    approve: "Утвердить",
    approveAll: "Утвердить все",
    reject: "Отклонить",
    sendApproved: "Отправить утверждённые письма",
    sendHint: "Отправляются только контакты со статусом «утверждён». Без вашего утверждения ничего не отправляется.",
    sent: "отправлено",
    attempted: "попыток",
    st_candidate: "Кандидат",
    st_pending: "К подготовке",
    st_drafted: "Черновик",
    st_approved: "Утверждён",
    st_sent: "Отправлен",
    st_sending: "Отправляется",
    st_failed: "Ошибка",
    st_skipped: "Отклонён",
    owner: "Владелец",
    interest: "Сфера",
    source: "Источник",
    error: "Ошибка",
    loading: "Загрузка…",
    errorGeneric: "Операция не удалась. Повторите попытку.",
  },
  uk: {
    title: "Пошук можливостей",
    intro: "Імпортуйте список контактів, ШІ підготує персональний лист для кожного, перевірте й затвердіть, потім надішліть. Модуль також може сам шукати контакти в інтернеті.",
    campaigns: "Кампанії",
    newCampaign: "Нова кампанія",
    campaignName: "Назва кампанії",
    brief: "Контекст / пропозиція (необов'язково)",
    create: "Створити",
    selectCampaign: "Виберіть кампанію, щоб почати.",
    tabImport: "Імпорт файлу",
    tabDiscover: "Пошук в інтернеті",
    tabReview: "Чернетки на перевірку",
    tabSend: "Надсилання та облік",
    dropFile: "Файл Excel (.xlsx) або CSV (пошта, власник, сфера інтересу)",
    mapping: "Зіставлення стовпців",
    colEmail: "Стовпець пошти",
    colOwner: "Стовпець власника",
    colInterest: "Стовпець сфери інтересу",
    preview: "Попередній перегляд",
    importBtn: "Імпортувати контакти",
    imported: "контактів імпортовано",
    invalidRows: "рядків пропущено (недійсна пошта)",
    duplicates: "дублікатів",
    discoverQuery: "Запит (напр. «дистриб'ютори промислових деталей Туреччина»)",
    discoverInterest: "Сфера інтересу",
    discoverBtn: "Знайти контакти",
    discoverHint: "Модуль переглядає публічні сторінки та витягує видимі адреси пошти. Знайдені контакти надходять як «кандидати»: прийміть їх перед підготовкою листів.",
    found: "адрес знайдено",
    added: "нових",
    acceptCandidates: "Прийняти кандидатів",
    accepted: "кандидатів прийнято",
    generate: "Підготувати чернетки з ШІ",
    generating: "Підготовка…",
    drafted: "чернеток готово",
    language: "Мова листів",
    noContacts: "Контактів поки немає.",
    status: "Статус",
    subject: "Тема",
    body: "Повідомлення",
    save: "Зберегти",
    approve: "Затвердити",
    approveAll: "Затвердити всі",
    reject: "Відхилити",
    sendApproved: "Надіслати затверджені листи",
    sendHint: "Надсилаються лише контакти зі статусом «затверджено». Без вашого затвердження нічого не надсилається.",
    sent: "надіслано",
    attempted: "спроб",
    st_candidate: "Кандидат",
    st_pending: "До підготовки",
    st_drafted: "Чернетка",
    st_approved: "Затверджено",
    st_sent: "Надіслано",
    st_sending: "Надсилання",
    st_failed: "Помилка",
    st_skipped: "Відхилено",
    owner: "Власник",
    interest: "Сфера",
    source: "Джерело",
    error: "Помилка",
    loading: "Завантаження…",
    errorGeneric: "Операція не вдалася. Спробуйте ще раз.",
  },
} as const;

const EXTRA = {
  fr: {
    dailyLimit: "Limite d'envoi quotidienne",
    dailyLimitHint: "Nombre maximal d'e-mails envoyés par jour pour cette campagne.",
    sentToday: "envoyés aujourd'hui",
    dailyLimitReached: "Limite quotidienne atteinte : les envois restants reprendront demain.",
    colQualification: "Colonne qualification (client, en cours, prospect, ne pas contacter)",
    qualification: "Qualification",
    q_client: "Client",
    q_in_progress: "En cours",
    q_prospect: "Prospect",
    q_do_not_contact: "Ne pas contacter",
    q_none: "Non qualifié",
    scheduleAt: "Date et heure d'envoi planifiées",
    scheduleHint: "Laissez vide pour envoyer dès validation. Sinon, l'envoi part automatiquement à la date choisie.",
    approveScheduled: "Valider et planifier",
    scheduledFor: "Planifié le",
    reschedule: "Reprogrammer",
    clearSchedule: "Envoyer dès que possible",
    markReply: "Réponse reçue",
    replyInterested: "Intéressé",
    replyNotInterested: "Pas intéressé",
    replyConverted: "Converti en client",
    unsubscribe: "Désinscrire",
    followUp: "Relance",
    step: "Étape",
    blocked: "Bloqué",
    blockedHint: "Les clients, contacts en cours de conversion, désinscrits et contacts déjà joints récemment ne reçoivent aucun message.",
    nextFollowUp: "Prochaine relance",
    replied: "Réponse enregistrée",
    unsubscribed: "Contact désinscrit",
    scheduled: "planifiés",
    qualificationUpdated: "Qualification mise à jour",
  },
  en: {
    dailyLimit: "Daily send limit",
    dailyLimitHint: "Maximum number of emails sent per day for this campaign.",
    sentToday: "sent today",
    dailyLimitReached: "Daily limit reached: remaining sends will resume tomorrow.",
    colQualification: "Qualification column (client, in progress, prospect, do not contact)",
    qualification: "Qualification",
    q_client: "Client",
    q_in_progress: "In progress",
    q_prospect: "Prospect",
    q_do_not_contact: "Do not contact",
    q_none: "Unqualified",
    scheduleAt: "Scheduled send date and time",
    scheduleHint: "Leave empty to send right after approval. Otherwise the email goes out automatically at the chosen time.",
    approveScheduled: "Approve and schedule",
    scheduledFor: "Scheduled for",
    reschedule: "Reschedule",
    clearSchedule: "Send as soon as possible",
    markReply: "Reply received",
    replyInterested: "Interested",
    replyNotInterested: "Not interested",
    replyConverted: "Converted to client",
    unsubscribe: "Unsubscribe",
    followUp: "Follow-up",
    step: "Step",
    blocked: "Blocked",
    blockedHint: "Clients, contacts in conversion, unsubscribed and recently contacted addresses receive no message.",
    nextFollowUp: "Next follow-up",
    replied: "Reply recorded",
    unsubscribed: "Contact unsubscribed",
    scheduled: "scheduled",
    qualificationUpdated: "Qualification updated",
  },
  tr: {
    dailyLimit: "Günlük gönderim sınırı",
    dailyLimitHint: "Bu kampanya için günde gönderilecek en fazla e-posta sayısı.",
    sentToday: "bugün gönderildi",
    dailyLimitReached: "Günlük sınıra ulaşıldı: kalan gönderimler yarın devam edecek.",
    colQualification: "Nitelik sütunu (müşteri, devam eden, aday, iletişim kurmayın)",
    qualification: "Nitelik",
    q_client: "Müşteri",
    q_in_progress: "Devam ediyor",
    q_prospect: "Aday",
    q_do_not_contact: "İletişim kurmayın",
    q_none: "Niteliksiz",
    scheduleAt: "Planlanan gönderim tarihi ve saati",
    scheduleHint: "Onaydan hemen sonra göndermek için boş bırakın. Aksi halde seçilen saatte otomatik gönderilir.",
    approveScheduled: "Onayla ve planla",
    scheduledFor: "Planlandı",
    reschedule: "Yeniden planla",
    clearSchedule: "En kısa sürede gönder",
    markReply: "Yanıt alındı",
    replyInterested: "İlgili",
    replyNotInterested: "İlgilenmiyor",
    replyConverted: "Müşteriye dönüştü",
    unsubscribe: "Abonelikten çıkar",
    followUp: "Takip",
    step: "Adım",
    blocked: "Engellendi",
    blockedHint: "Müşteriler, dönüşümdeki kişiler, abonelikten çıkanlar ve yakın zamanda iletişim kurulanlar mesaj almaz.",
    nextFollowUp: "Sonraki takip",
    replied: "Yanıt kaydedildi",
    unsubscribed: "Kişi abonelikten çıkarıldı",
    scheduled: "planlandı",
    qualificationUpdated: "Nitelik güncellendi",
  },
  ar: {
    dailyLimit: "الحد اليومي للإرسال",
    dailyLimitHint: "الحد الأقصى لعدد الرسائل المرسلة يوميًا لهذه الحملة.",
    sentToday: "أُرسلت اليوم",
    dailyLimitReached: "تم بلوغ الحد اليومي: ستُستأنف الإرسالات المتبقية غدًا.",
    colQualification: "عمود التصنيف (عميل، قيد التحويل، محتمل، لا تتواصل)",
    qualification: "التصنيف",
    q_client: "عميل",
    q_in_progress: "قيد التحويل",
    q_prospect: "محتمل",
    q_do_not_contact: "لا تتواصل",
    q_none: "غير مصنف",
    scheduleAt: "تاريخ ووقت الإرسال المجدول",
    scheduleHint: "اتركه فارغًا للإرسال فور الموافقة. وإلا يُرسل تلقائيًا في الوقت المحدد.",
    approveScheduled: "موافقة وجدولة",
    scheduledFor: "مجدول في",
    reschedule: "إعادة الجدولة",
    clearSchedule: "أرسل في أقرب وقت",
    markReply: "تم استلام رد",
    replyInterested: "مهتم",
    replyNotInterested: "غير مهتم",
    replyConverted: "تحوّل إلى عميل",
    unsubscribe: "إلغاء الاشتراك",
    followUp: "متابعة",
    step: "الخطوة",
    blocked: "محظور",
    blockedHint: "العملاء والجهات قيد التحويل والملغاة اشتراكها والمتواصل معها مؤخرًا لا تتلقى أي رسالة.",
    nextFollowUp: "المتابعة التالية",
    replied: "تم تسجيل الرد",
    unsubscribed: "تم إلغاء اشتراك الجهة",
    scheduled: "مجدول",
    qualificationUpdated: "تم تحديث التصنيف",
  },
  ru: {
    dailyLimit: "Дневной лимит отправки",
    dailyLimitHint: "Максимальное число писем в день для этой кампании.",
    sentToday: "отправлено сегодня",
    dailyLimitReached: "Дневной лимит достигнут: оставшиеся отправки возобновятся завтра.",
    colQualification: "Столбец квалификации (клиент, в работе, потенциальный, не связываться)",
    qualification: "Квалификация",
    q_client: "Клиент",
    q_in_progress: "В работе",
    q_prospect: "Потенциальный",
    q_do_not_contact: "Не связываться",
    q_none: "Без квалификации",
    scheduleAt: "Дата и время запланированной отправки",
    scheduleHint: "Оставьте пустым для отправки сразу после утверждения. Иначе письмо уйдёт автоматически в выбранное время.",
    approveScheduled: "Утвердить и запланировать",
    scheduledFor: "Запланировано на",
    reschedule: "Перенести",
    clearSchedule: "Отправить как можно скорее",
    markReply: "Получен ответ",
    replyInterested: "Заинтересован",
    replyNotInterested: "Не заинтересован",
    replyConverted: "Стал клиентом",
    unsubscribe: "Отписать",
    followUp: "Напоминание",
    step: "Шаг",
    blocked: "Заблокирован",
    blockedHint: "Клиенты, контакты в процессе конверсии, отписавшиеся и недавно получившие письмо не получают сообщений.",
    nextFollowUp: "Следующее напоминание",
    replied: "Ответ записан",
    unsubscribed: "Контакт отписан",
    scheduled: "запланировано",
    qualificationUpdated: "Квалификация обновлена",
  },
  uk: {
    dailyLimit: "Денний ліміт надсилання",
    dailyLimitHint: "Максимальна кількість листів на день для цієї кампанії.",
    sentToday: "надіслано сьогодні",
    dailyLimitReached: "Денний ліміт досягнуто: решта надсилань відновиться завтра.",
    colQualification: "Стовпець кваліфікації (клієнт, у роботі, потенційний, не зв'язуватися)",
    qualification: "Кваліфікація",
    q_client: "Клієнт",
    q_in_progress: "У роботі",
    q_prospect: "Потенційний",
    q_do_not_contact: "Не зв'язуватися",
    q_none: "Без кваліфікації",
    scheduleAt: "Дата й час запланованого надсилання",
    scheduleHint: "Залиште порожнім для надсилання одразу після затвердження. Інакше лист піде автоматично у вибраний час.",
    approveScheduled: "Затвердити й запланувати",
    scheduledFor: "Заплановано на",
    reschedule: "Перенести",
    clearSchedule: "Надіслати якнайшвидше",
    markReply: "Отримано відповідь",
    replyInterested: "Зацікавлений",
    replyNotInterested: "Не зацікавлений",
    replyConverted: "Став клієнтом",
    unsubscribe: "Відписати",
    followUp: "Нагадування",
    step: "Крок",
    blocked: "Заблоковано",
    blockedHint: "Клієнти, контакти в процесі конверсії, відписані та нещодавно отримали лист не отримують повідомлень.",
    nextFollowUp: "Наступне нагадування",
    replied: "Відповідь записано",
    unsubscribed: "Контакт відписано",
    scheduled: "заплановано",
    qualificationUpdated: "Кваліфікацію оновлено",
  },
} as const;

const NEWCOPY = {
  fr: {
    mode: "Type de campagne", modeSales: "Prospection commerciale", modeRecruitment: "Candidature (CV)",
    autoApprove: "Validation automatique des brouillons", autoApproveHint: "Si activé, les brouillons rédigés sont validés sans revue humaine et partent à la date planifiée.",
    cvTitle: "CV du candidat", cvHint: "Déposez un CV (.pdf, .docx, .txt) : le profil est extrait et sert à personnaliser chaque candidature.",
    cvUpload: "Déposer le CV", cvUploaded: "CV enregistré", cvNone: "Aucun CV déposé.",
    cvSkills: "Compétences détectées", cvExperience: "Expérience", cvYears: "ans",
    stockDiscover: "Rechercher des contacts liés au stock", stockScope: "Périmètre",
    stockScopeStock: "Produits en stock", stockScopeOut: "Produits en rupture",
    stockHint: "Le module prend des références du catalogue (NSN / P/N) et cherche en ligne des acheteurs ou distributeurs correspondants.",
    stockResult: "produits analysés", learningTitle: "Apprentissage",
    learningHint: "Consignes de style déduites de vos modifications, validations, rejets et réponses.",
    learningSignals: "signaux", learningEdits: "modifications", learningApprovals: "validations",
    learningRejections: "rejets", learningReplies: "réponses", learningAvg: "longueur moyenne",
    learningNone: "Aucun signal pour le moment : modifiez ou validez des brouillons pour entraîner le style.",
    provider: "Rédigé par", autoApproved: "Validé automatiquement",
  },
  en: {
    mode: "Campaign type", modeSales: "Sales prospecting", modeRecruitment: "Job application (CV)",
    autoApprove: "Automatic draft approval", autoApproveHint: "When enabled, drafted emails are approved without human review and sent at the scheduled date.",
    cvTitle: "Candidate CV", cvHint: "Upload a CV (.pdf, .docx, .txt): the profile is extracted and used to personalize each application.",
    cvUpload: "Upload CV", cvUploaded: "CV saved", cvNone: "No CV uploaded.",
    cvSkills: "Detected skills", cvExperience: "Experience", cvYears: "years",
    stockDiscover: "Find contacts linked to stock", stockScope: "Scope",
    stockScopeStock: "Products in stock", stockScopeOut: "Out-of-stock products",
    stockHint: "The module takes catalogue references (NSN / P/N) and searches online for matching buyers or distributors.",
    stockResult: "products analysed", learningTitle: "Learning",
    learningHint: "Style guidance derived from your edits, approvals, rejections and replies.",
    learningSignals: "signals", learningEdits: "edits", learningApprovals: "approvals",
    learningRejections: "rejections", learningReplies: "replies", learningAvg: "average length",
    learningNone: "No signals yet: edit or approve drafts to train the style.",
    provider: "Written by", autoApproved: "Auto-approved",
  },
  tr: {
    mode: "Kampanya türü", modeSales: "Satış prospeksiyonu", modeRecruitment: "İş başvurusu (CV)",
    autoApprove: "Taslakları otomatik onayla", autoApproveHint: "Etkinse taslaklar insan incelemesi olmadan onaylanır ve planlanan tarihte gönderilir.",
    cvTitle: "Aday CV'si", cvHint: "CV yükleyin (.pdf, .docx, .txt): profil çıkarılır ve her başvuruyu kişiselleştirmek için kullanılır.",
    cvUpload: "CV yükle", cvUploaded: "CV kaydedildi", cvNone: "CV yüklenmedi.",
    cvSkills: "Algılanan beceriler", cvExperience: "Deneyim", cvYears: "yıl",
    stockDiscover: "Stokla ilgili kişileri bul", stockScope: "Kapsam",
    stockScopeStock: "Stoktaki ürünler", stockScopeOut: "Stokta olmayan ürünler",
    stockHint: "Modül katalog referanslarını (NSN / P/N) alır ve çevrimiçi alıcı veya distribütör arar.",
    stockResult: "ürün incelendi", learningTitle: "Öğrenme",
    learningHint: "Düzenlemeleriniz, onaylarınız, redleriniz ve yanıtlarınızdan çıkarılan stil talimatları.",
    learningSignals: "sinyal", learningEdits: "düzenleme", learningApprovals: "onay",
    learningRejections: "ret", learningReplies: "yanıt", learningAvg: "ortalama uzunluk",
    learningNone: "Henüz sinyal yok: stili eğitmek için taslakları düzenleyin veya onaylayın.",
    provider: "Yazan", autoApproved: "Otomatik onaylandı",
  },
  ar: {
    mode: "نوع الحملة", modeSales: "استكشاف تجاري", modeRecruitment: "طلب توظيف (سيرة ذاتية)",
    autoApprove: "موافقة تلقائية على المسودات", autoApproveHint: "عند التفعيل تُعتمد المسودات دون مراجعة بشرية وتُرسل في التاريخ المحدد.",
    cvTitle: "السيرة الذاتية للمرشح", cvHint: "ارفع سيرة ذاتية (.pdf, .docx, .txt): يُستخرج الملف الشخصي ويُستخدم لتخصيص كل طلب.",
    cvUpload: "رفع السيرة الذاتية", cvUploaded: "تم حفظ السيرة الذاتية", cvNone: "لم تُرفع سيرة ذاتية.",
    cvSkills: "المهارات المكتشفة", cvExperience: "الخبرة", cvYears: "سنة",
    stockDiscover: "ابحث عن جهات اتصال مرتبطة بالمخزون", stockScope: "النطاق",
    stockScopeStock: "منتجات في المخزون", stockScopeOut: "منتجات غير متوفرة",
    stockHint: "يأخذ الموديول مراجع الكتالوج (NSN / P/N) ويبحث عبر الإنترنت عن مشترين أو موزعين مطابقين.",
    stockResult: "منتج تم تحليله", learningTitle: "التعلّم",
    learningHint: "إرشادات الأسلوب المستخلصة من تعديلاتك وموافقاتك ورفضك وردودك.",
    learningSignals: "إشارة", learningEdits: "تعديل", learningApprovals: "موافقة",
    learningRejections: "رفض", learningReplies: "رد", learningAvg: "متوسط الطول",
    learningNone: "لا توجد إشارات بعد: عدّل المسودات أو وافق عليها لتدريب الأسلوب.",
    provider: "كتبه", autoApproved: "موافقة تلقائية",
  },
  ru: {
    mode: "Тип кампании", modeSales: "Коммерческий поиск", modeRecruitment: "Отклик на вакансию (резюме)",
    autoApprove: "Автоматическое одобрение черновиков", autoApproveHint: "Если включено, черновики одобряются без проверки человеком и отправляются в назначенную дату.",
    cvTitle: "Резюме кандидата", cvHint: "Загрузите резюме (.pdf, .docx, .txt): профиль извлекается и используется для персонализации каждого отклика.",
    cvUpload: "Загрузить резюме", cvUploaded: "Резюме сохранено", cvNone: "Резюме не загружено.",
    cvSkills: "Найденные навыки", cvExperience: "Опыт", cvYears: "лет",
    stockDiscover: "Найти контакты по складу", stockScope: "Область",
    stockScopeStock: "Товары на складе", stockScopeOut: "Товары отсутствуют",
    stockHint: "Модуль берёт артикулы каталога (NSN / P/N) и ищет в интернете подходящих покупателей или дистрибьюторов.",
    stockResult: "товаров проанализировано", learningTitle: "Обучение",
    learningHint: "Рекомендации по стилю, выведенные из ваших правок, одобрений, отказов и ответов.",
    learningSignals: "сигналов", learningEdits: "правок", learningApprovals: "одобрений",
    learningRejections: "отказов", learningReplies: "ответов", learningAvg: "средняя длина",
    learningNone: "Сигналов пока нет: правьте или одобряйте черновики, чтобы обучить стиль.",
    provider: "Автор", autoApproved: "Одобрено автоматически",
  },
  uk: {
    mode: "Тип кампанії", modeSales: "Комерційний пошук", modeRecruitment: "Відгук на вакансію (резюме)",
    autoApprove: "Автоматичне схвалення чернеток", autoApproveHint: "Якщо увімкнено, чернетки схвалюються без перевірки людиною й надсилаються в призначену дату.",
    cvTitle: "Резюме кандидата", cvHint: "Завантажте резюме (.pdf, .docx, .txt): профіль витягується й використовується для персоналізації кожного відгуку.",
    cvUpload: "Завантажити резюме", cvUploaded: "Резюме збережено", cvNone: "Резюме не завантажено.",
    cvSkills: "Виявлені навички", cvExperience: "Досвід", cvYears: "років",
    stockDiscover: "Знайти контакти за складом", stockScope: "Обсяг",
    stockScopeStock: "Товари на складі", stockScopeOut: "Товари відсутні",
    stockHint: "Модуль бере артикули каталогу (NSN / P/N) і шукає в інтернеті відповідних покупців або дистриб'юторів.",
    stockResult: "товарів проаналізовано", learningTitle: "Навчання",
    learningHint: "Рекомендації щодо стилю, виведені з ваших правок, схвалень, відмов і відповідей.",
    learningSignals: "сигналів", learningEdits: "правок", learningApprovals: "схвалень",
    learningRejections: "відмов", learningReplies: "відповідей", learningAvg: "середня довжина",
    learningNone: "Сигналів ще немає: редагуйте або схвалюйте чернетки, щоб навчити стиль.",
    provider: "Автор", autoApproved: "Схвалено автоматично",
  },
} as const;

type Tab = "import" | "discover" | "review" | "send";
const LOCALES = ["fr", "en", "tr", "ar", "ru", "uk"] as const;

const inputClass = "min-h-10 w-full rounded-lg border border-paper/30 bg-steel px-3 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";
const buttonClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-brand-soft/50 bg-brand-soft/15 px-4 text-sm font-medium text-paper transition-colors hover:bg-brand-soft/25 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";

export default function AdminProspectionModule() {
  const { locale } = useI18n();
  const copy = { ...COPY[locale], ...EXTRA[locale], ...NEWCOPY[locale] };
  const utils = trpc.useUtils();
  const [tab, setTab] = useState<Tab>("import");
  const [campaignId, setCampaignId] = useState<string>("");
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [dailyLimit, setDailyLimit] = useState("50");
  const [mode, setMode] = useState<"sales" | "recruitment">("sales");
  const [autoApprove, setAutoApprove] = useState(false);
  const [stockScope, setStockScope] = useState<"stock" | "out_of_stock">("stock");
  const [stockResult, setStockResult] = useState<{ products: number; found: number; added: number } | null>(null);
  const [cvResult, setCvResult] = useState<{ cvName: string | null; characters: number } | null>(null);
  const cvRef = useRef<HTMLInputElement>(null);
  const [language, setLanguage] = useState<(typeof LOCALES)[number]>(locale);
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = useState({ email: "", owner: "", interest: "", qualification: "" });
  const [scheduleAt, setScheduleAt] = useState("");
  const [scheduleEdits, setScheduleEdits] = useState<Record<string, string>>({});
  const [importResult, setImportResult] = useState<{ imported: number; duplicates: number; invalid: number } | null>(null);
  const [query, setQuery] = useState("");
  const [interest, setInterest] = useState("");
  const [discoverResult, setDiscoverResult] = useState<{ found: number; added: number } | null>(null);
  const [draftResult, setDraftResult] = useState<{ drafted: number; total: number } | null>(null);
  const [sendResult, setSendResult] = useState<{ sent: number; attempted: number; limited?: number } | null>(null);
  const [edits, setEdits] = useState<Record<string, { subject: string; body: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const campaigns = trpc.prospection.listCampaigns.useQuery();
  const contacts = trpc.prospection.listContacts.useQuery({ campaignId }, { enabled: !!campaignId });
  const createCampaign = trpc.prospection.createCampaign.useMutation({
    onSuccess: (row) => { setCampaignId(row.id); setName(""); setBrief(""); void utils.prospection.listCampaigns.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const importContacts = trpc.prospection.importContacts.useMutation({
    onSuccess: (result) => { setImportResult({ ...result, invalid: 0 }); void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const discover = trpc.prospection.discover.useMutation({
    onSuccess: (result) => { setDiscoverResult(result); void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const acceptCandidates = trpc.prospection.acceptCandidates.useMutation({
    onSuccess: () => { void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const generateDrafts = trpc.prospection.generateDrafts.useMutation({
    onSuccess: (result) => { setDraftResult(result); void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const editDraft = trpc.prospection.editDraft.useMutation({
    onSuccess: () => { void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const approve = trpc.prospection.approve.useMutation({
    onSuccess: () => { void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const reject = trpc.prospection.reject.useMutation({
    onSuccess: () => { void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const schedule = trpc.prospection.schedule.useMutation({
    onSuccess: () => { void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const markReply = trpc.prospection.markReply.useMutation({
    onSuccess: () => { void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const unsubscribe = trpc.prospection.unsubscribe.useMutation({
    onSuccess: () => { void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const updateCampaign = trpc.prospection.updateCampaign.useMutation({
    onSuccess: () => { void utils.prospection.listCampaigns.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const uploadCv = trpc.prospection.uploadCv.useMutation({
    onSuccess: (result) => { setCvResult({ cvName: result.cvName, characters: result.characters }); void utils.prospection.listCampaigns.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const discoverFromStock = trpc.prospection.discoverFromStock.useMutation({
    onSuccess: (result) => { setStockResult(result); void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const learning = trpc.prospection.learning.useQuery({ campaignId: campaignId || undefined }, { enabled: !!campaignId });
  const sendApproved = trpc.prospection.sendApproved.useMutation({
    onSuccess: (result) => { setSendResult(result); void utils.prospection.listContacts.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });

  const rows = contacts.data ?? [];
  const mapped = useMemo(() => (sheet ? mapRows(sheet.rows, mapping) : null), [sheet, mapping]);
  const candidates = rows.filter((r) => r.status === "candidate");
  const drafts = rows.filter((r) => r.status === "drafted");
  const approved = rows.filter((r) => r.status === "approved");
  const sent = rows.filter((r) => r.status === "sent");

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setImportResult(null);
    try {
      const parsed = await parseSpreadsheet(file);
      setSheet(parsed);
      setMapping(guessColumns(parsed.headers));
    } catch { setError(copy.errorGeneric); }
  }

  function submitImport() {
    if (!campaignId || !mapped) return;
    setError(null);
    importContacts.mutate({
      campaignId,
      rows: mapped.contacts.map((row: ImportRow) => ({ email: row.email, ownerName: row.ownerName, interest: row.interest, qualification: row.qualification })),
    });
  }

  const tabs: { id: Tab; label: string; icon: typeof Upload }[] = [
    { id: "import", label: copy.tabImport, icon: Upload },
    { id: "discover", label: copy.tabDiscover, icon: Globe },
    { id: "review", label: copy.tabReview, icon: Sparkles },
    { id: "send", label: copy.tabSend, icon: Send },
  ];

  return (
    <AdminShell>
      <section aria-labelledby="prospection-title" className="mx-auto max-w-5xl space-y-5">
        <div className="space-y-2">
          <h2 id="prospection-title" className="font-display text-2xl font-semibold text-paper sm:text-3xl">{copy.title}</h2>
          <p className="max-w-3xl text-sm leading-relaxed text-paper/75 sm:text-base">{copy.intro}</p>
        </div>

        {error && <p role="alert" className="rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-paper">{error}</p>}

        <div className="grid gap-4 rounded-xl border border-paper/20 bg-steel p-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm text-paper">
            <span className="block font-medium">{copy.campaigns}</span>
            <select className={inputClass} value={campaignId} onChange={(e) => { setCampaignId(e.currentTarget.value); setImportResult(null); setDiscoverResult(null); setDraftResult(null); setSendResult(null); }}>
              <option value="">—</option>
              {(campaigns.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          {campaignId && (() => {
            const current = (campaigns.data ?? []).find((c) => c.id === campaignId);
            if (!current) return null;
            const used = current.sentToday ?? 0;
            const limit = current.dailyLimit ?? 50;
            return <p className="text-xs text-paper/75 sm:col-span-2">
              {copy.dailyLimit} : <strong>{used} / {limit}</strong> · {copy.sentToday}
              {used >= limit && <span className="ms-2 text-amber-300">{copy.dailyLimitReached}</span>}
            </p>;
          })()}
          <div className="space-y-2">
            <span className="block text-sm font-medium text-paper">{copy.newCampaign}</span>
            <div className="flex flex-wrap gap-2">
              <input className={inputClass + " flex-1"} placeholder={copy.campaignName} value={name} onChange={(e) => setName(e.currentTarget.value)} />
              <input className={inputClass + " flex-1"} placeholder={copy.brief} value={brief} onChange={(e) => setBrief(e.currentTarget.value)} />
              <label className="flex items-center gap-2 text-xs text-paper/75">
                <span className="whitespace-nowrap">{copy.dailyLimit}</span>
                <input type="number" min={1} max={5000} className={inputClass + " w-24"} value={dailyLimit} onChange={(e) => setDailyLimit(e.currentTarget.value)} />
              </label>
              <label className="flex items-center gap-2 text-xs text-paper/75">
                <span className="whitespace-nowrap">{copy.mode}</span>
                <select className={inputClass + " w-48"} value={mode} onChange={(e) => setMode(e.currentTarget.value as "sales" | "recruitment")}>
                  <option value="sales">{copy.modeSales}</option>
                  <option value="recruitment">{copy.modeRecruitment}</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-paper/75">
                <input type="checkbox" checked={autoApprove} onChange={(e) => setAutoApprove(e.currentTarget.checked)} />
                <span>{copy.autoApprove}</span>
              </label>
              <button type="button" className={buttonClass} disabled={!name.trim() || createCampaign.isPending} onClick={() => createCampaign.mutate({ name: name.trim(), brief: brief.trim() || null, dailyLimit: Math.max(1, Math.min(5000, Number(dailyLimit) || 50)), mode, autoApprove })}>{copy.create}</button>
            </div>
          </div>
        </div>

        {!campaignId ? <p className="text-sm text-paper/75">{copy.selectCampaign}</p> : (
          <>
            {(() => {
              const current = (campaigns.data ?? []).find((c) => c.id === campaignId);
              if (!current) return null;
              const profile = (current.cvProfile ?? null) as { title?: string | null; skills?: string[]; experienceYears?: number | null } | null;
              return (
                <div className="space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
                  {current.mode === "recruitment" && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-semibold text-paper">{copy.cvTitle}</h3>
                      <p className="text-xs text-paper/70">{copy.cvHint}</p>
                      <input ref={cvRef} type="file" accept=".pdf,.docx,.txt,.md" className="block w-full text-sm text-paper/80"
                        onChange={(e) => {
                          const file = e.currentTarget.files?.[0];
                          if (!file) return;
                          setError(null);
                          const reader = new FileReader();
                          reader.onload = () => {
                            const base64 = String(reader.result ?? "").split(",")[1] ?? "";
                            uploadCv.mutate({ campaignId, fileName: file.name, contentBase64: base64 });
                          };
                          reader.readAsDataURL(file);
                        }} />
                      {current.cvName
                        ? <p className="text-xs text-paper/80">{copy.cvUploaded} : <strong>{current.cvName}</strong>{cvResult ? " · " + cvResult.characters + " car." : ""}</p>
                        : <p className="text-xs text-paper/60">{copy.cvNone}</p>}
                      {profile && (
                        <div className="space-y-1 text-xs text-paper/75">
                          {profile.title && <p>{profile.title}</p>}
                          {profile.experienceYears ? <p>{copy.cvExperience} : {profile.experienceYears} {copy.cvYears}</p> : null}
                          {profile.skills?.length ? <p>{copy.cvSkills} : {profile.skills.slice(0, 12).join(", ")}</p> : null}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="space-y-1 border-t border-paper/10 pt-3">
                    <h3 className="text-sm font-semibold text-paper">{copy.learningTitle}</h3>
                    <p className="text-xs text-paper/70">{copy.learningHint}</p>
                    {learning.data && learning.data.signals > 0 ? (
                      <p className="text-xs text-paper/80">
                        {learning.data.signals} {copy.learningSignals} · {learning.data.stats.edits} {copy.learningEdits} · {learning.data.stats.approvals} {copy.learningApprovals} · {learning.data.stats.rejections} {copy.learningRejections} · {learning.data.stats.replies} {copy.learningReplies}
                        {learning.data.stats.averageBodyLength ? " · " + copy.learningAvg + " " + learning.data.stats.averageBodyLength : ""}
                      </p>
                    ) : <p className="text-xs text-paper/60">{copy.learningNone}</p>}
                    {learning.data?.guidance && <p className="text-xs text-paper/60">{learning.data.guidance}</p>}
                  </div>
                </div>
              );
            })()}
            {(() => {
              const current = (campaigns.data ?? []).find((c) => c.id === campaignId);
              if (!current) return null;
              return (
                <label className="flex items-center gap-2 text-xs text-paper/75">
                  <input type="checkbox" checked={current.autoApprove === true} disabled={updateCampaign.isPending}
                    onChange={(e) => updateCampaign.mutate({ id: current.id, name: current.name, brief: current.brief ?? null, dailyLimit: current.dailyLimit, mode: current.mode as "sales" | "recruitment", autoApprove: e.currentTarget.checked })} />
                  <span>{copy.autoApprove} — {copy.autoApproveHint}</span>
                </label>
              );
            })()}
            <div role="tablist" className="flex flex-wrap gap-2">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                  className={"inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm " + (tab === id ? "border-brand-soft/60 bg-brand-soft/15 text-paper" : "border-paper/20 text-paper/75 hover:bg-white/5")}>
                  <Icon aria-hidden="true" className="size-4" />{label}
                </button>
              ))}
            </div>

            {tab === "import" && (
              <div className="space-y-4 rounded-xl border border-paper/20 bg-steel p-4">
                <label className="block space-y-1 text-sm text-paper">
                  <span className="font-medium">{copy.dropFile}</span>
                  <input ref={fileRef} type="file" accept=".xlsx,.csv" className="block w-full text-sm text-paper/80" onChange={(e) => void onFile(e.currentTarget.files?.[0])} />
                </label>
                {sheet && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {(["email", "owner", "interest", "qualification"] as const).map((key) => (
                        <label key={key} className="space-y-1 text-sm text-paper">
                          <span>{key === "email" ? copy.colEmail : key === "owner" ? copy.colOwner : key === "interest" ? copy.colInterest : copy.colQualification}</span>
                          <select className={inputClass} value={mapping[key]} onChange={(e) => setMapping((m) => ({ ...m, [key]: e.currentTarget.value }))}>
                            <option value="">—</option>
                            {sheet.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </label>
                      ))}
                    </div>
                    {mapped && (
                      <div className="space-y-2 text-sm text-paper/80">
                        <p>{copy.preview} : {mapped.contacts.length} · {copy.invalidRows} : {mapped.invalid} · {copy.duplicates} : {mapped.duplicates}</p>
                        <div className="max-h-48 overflow-auto rounded-lg border border-paper/15">
                          <table className="w-full text-start text-xs">
                            <thead className="bg-white/5 text-paper/70"><tr><th className="p-2 text-start">E-mail</th><th className="p-2 text-start">{copy.owner}</th><th className="p-2 text-start">{copy.interest}</th><th className="p-2 text-start">{copy.qualification}</th></tr></thead>
                            <tbody>{mapped.contacts.slice(0, 20).map((c) => <tr key={c.email} className="border-t border-paper/10"><td className="p-2">{c.email}</td><td className="p-2">{c.ownerName ?? "—"}</td><td className="p-2">{c.interest ?? "—"}</td><td className="p-2">{c.qualification ?? "—"}</td></tr>)}</tbody>
                          </table>
                        </div>
                      </div>
                    )}
                    <button type="button" className={buttonClass} disabled={!mapped?.contacts.length || importContacts.isPending} onClick={submitImport}>{copy.importBtn}</button>
                    {importResult && <p role="status" className="text-sm text-paper/80">{importResult.imported} {copy.imported} · {importResult.duplicates} {copy.duplicates}</p>}
                  </>
                )}
              </div>
            )}

            {tab === "discover" && (
              <div className="space-y-4 rounded-xl border border-paper/20 bg-steel p-4">
                <p className="text-sm leading-relaxed text-paper/75">{copy.discoverHint}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-sm text-paper"><span>{copy.discoverQuery}</span>
                    <input className={inputClass} value={query} onChange={(e) => setQuery(e.currentTarget.value)} /></label>
                  <label className="space-y-1 text-sm text-paper"><span>{copy.discoverInterest}</span>
                    <input className={inputClass} value={interest} onChange={(e) => setInterest(e.currentTarget.value)} /></label>
                </div>
                <button type="button" className={buttonClass} disabled={query.trim().length < 3 || discover.isPending} onClick={() => { setError(null); discover.mutate({ campaignId, query: query.trim(), interest: interest.trim() || null }); }}>{copy.discoverBtn}</button>
                {discoverResult && <p role="status" className="text-sm text-paper/80">{discoverResult.found} {copy.found} · {discoverResult.added} {copy.added}</p>}
                <div className="space-y-2 rounded-lg border border-paper/15 bg-black/10 p-3">
                  <p className="text-sm text-paper/80">{copy.stockHint}</p>
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="space-y-1 text-xs text-paper/75"><span>{copy.stockScope}</span>
                      <select className={inputClass} value={stockScope} onChange={(e) => setStockScope(e.currentTarget.value as "stock" | "out_of_stock")}>
                        <option value="stock">{copy.stockScopeStock}</option>
                        <option value="out_of_stock">{copy.stockScopeOut}</option>
                      </select></label>
                    <button type="button" className={buttonClass} disabled={discoverFromStock.isPending}
                      onClick={() => { setError(null); discoverFromStock.mutate({ campaignId, scope: stockScope, limit: 5 }); }}>{copy.stockDiscover}</button>
                  </div>
                  {stockResult && <p role="status" className="text-xs text-paper/80">{stockResult.products} {copy.stockResult} · {stockResult.found} {copy.found} · {stockResult.added} {copy.added}</p>}
                </div>
                {candidates.length > 0 && (
                  <div className="space-y-2">
                    <ul className="max-h-56 space-y-1 overflow-auto text-sm text-paper/85">
                      {candidates.map((c) => <li key={c.id} className="flex flex-wrap gap-2"><span className="font-medium">{c.email}</span><span className="text-paper/60">{c.ownerName ?? "—"}</span></li>)}
                    </ul>
                    <button type="button" className={buttonClass} disabled={acceptCandidates.isPending} onClick={() => acceptCandidates.mutate({ campaignId, ids: candidates.map((c) => c.id) })}>{copy.acceptCandidates}</button>
                  </div>
                )}
              </div>
            )}

            {tab === "review" && (
              <div className="space-y-4 rounded-xl border border-paper/20 bg-steel p-4">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="space-y-1 text-sm text-paper"><span>{copy.language}</span>
                    <select className={inputClass} value={language} onChange={(e) => setLanguage(e.currentTarget.value as (typeof LOCALES)[number])}>
                      {LOCALES.map((l) => <option key={l} value={l}>{l.toUpperCase()}</option>)}
                    </select></label>
                  <button type="button" className={buttonClass} disabled={generateDrafts.isPending} onClick={() => { setError(null); generateDrafts.mutate({ campaignId, locale: language }); }}>
                    <Sparkles aria-hidden="true" className="size-4" />{generateDrafts.isPending ? copy.generating : copy.generate}
                  </button>
                  {draftResult && <p role="status" className="text-sm text-paper/80">{draftResult.drafted} {copy.drafted}</p>}
                </div>
                <div className="space-y-2 rounded-lg border border-paper/15 bg-black/10 p-3">
                  <label className="block space-y-1 text-sm text-paper"><span>{copy.scheduleAt}</span>
                    <input type="datetime-local" className={inputClass} value={scheduleAt} onChange={(e) => setScheduleAt(e.currentTarget.value)} /></label>
                  <p className="text-xs text-paper/60">{copy.scheduleHint}</p>
                </div>
                {!rows.length ? <p className="text-sm text-paper/75">{copy.noContacts}</p> : (
                  <ul className="space-y-3">
                    {rows.filter((r) => ["pending", "drafted", "failed", "approved"].includes(r.status)).map((c) => {
                      const edit = edits[c.id] ?? { subject: c.subject ?? "", body: c.body ?? "" };
                      const scheduledIso = scheduleAt ? new Date(scheduleAt).toISOString() : null;
                      const qual = c.qualification ? copy[("q_" + c.qualification) as keyof typeof copy] ?? c.qualification : copy.q_none;
                      const blocked = ["client", "in_progress", "do_not_contact"].includes(c.qualification ?? "");
                      return (
                        <li key={c.id} className="space-y-2 rounded-lg border border-paper/15 bg-black/10 p-3">
                          <div className="flex flex-wrap items-center gap-2 text-sm text-paper">
                            <Mail aria-hidden="true" className="size-4 text-brand-soft" />
                            <span className="font-medium">{c.email}</span>
                            <span className="text-paper/60">{c.ownerName ?? "—"}</span>
                            <span className="rounded-full border border-paper/20 px-2 py-0.5 text-xs text-paper/70">{copy[("st_" + c.status) as keyof typeof copy]}</span>
                            <span className={"rounded-full border px-2 py-0.5 text-xs " + (blocked ? "border-red-400/40 text-red-200" : "border-brand-soft/40 text-paper/80")}>{qual}</span>
                            {c.sequenceStep > 0 && <span className="rounded-full border border-paper/20 px-2 py-0.5 text-xs text-paper/70">{copy.followUp} · {copy.step} {c.sequenceStep}</span>}
                            {c.draftProvider && <span className="rounded-full border border-paper/20 px-2 py-0.5 text-xs text-paper/60">{copy.provider} {c.draftProvider}</span>}
                            {c.autoApproved && <span className="rounded-full border border-brand-soft/40 px-2 py-0.5 text-xs text-paper/80">{copy.autoApproved}</span>}
                            {c.scheduledAt && <span className="text-xs text-paper/60">{copy.scheduledFor} {new Date(c.scheduledAt).toLocaleString()}</span>}
                          </div>
                          {c.qualificationNote && <p className="text-xs text-paper/50">{c.qualificationNote}</p>}
                          {c.status === "drafted" || c.status === "approved" ? (
                            <>
                              <input className={inputClass} aria-label={copy.subject} value={edit.subject} onChange={(e) => { const value = e.currentTarget.value; setEdits((prev) => ({ ...prev, [c.id]: { ...edit, subject: value } })); }} />
                              <textarea className={inputClass + " min-h-28 py-2"} aria-label={copy.body} value={edit.body} onChange={(e) => { const value = e.currentTarget.value; setEdits((prev) => ({ ...prev, [c.id]: { ...edit, body: value } })); }} />
                              <div className="flex flex-wrap gap-2">
                                <button type="button" className={buttonClass} disabled={editDraft.isPending} onClick={() => editDraft.mutate({ id: c.id, subject: edit.subject, body: edit.body })}>{copy.save}</button>
                                {c.status === "drafted" && <button type="button" className={buttonClass} disabled={approve.isPending || blocked} onClick={() => approve.mutate({ ids: [c.id], scheduledAt: scheduledIso })}><Check aria-hidden="true" className="size-4" />{scheduledIso ? copy.approveScheduled : copy.approve}</button>}
                                {c.status === "approved" && (
                                  <>
                                    <input type="datetime-local" className={inputClass + " max-w-56"} aria-label={copy.scheduleAt} value={scheduleEdits[c.id] ?? ""} onChange={(e) => { const value = e.currentTarget.value; setScheduleEdits((prev) => ({ ...prev, [c.id]: value })); }} />
                                    <button type="button" className={buttonClass} disabled={schedule.isPending || !scheduleEdits[c.id]} onClick={() => schedule.mutate({ ids: [c.id], scheduledAt: new Date(scheduleEdits[c.id]).toISOString() })}>{copy.reschedule}</button>
                                    {c.scheduledAt && <button type="button" className={buttonClass} disabled={schedule.isPending} onClick={() => schedule.mutate({ ids: [c.id], scheduledAt: null })}>{copy.clearSchedule}</button>}
                                  </>
                                )}
                                <button type="button" className={buttonClass} disabled={reject.isPending} onClick={() => reject.mutate({ ids: [c.id] })}><X aria-hidden="true" className="size-4" />{copy.reject}</button>
                              </div>
                            </>
                          ) : <p className="text-sm text-paper/60">{c.error ?? copy[("st_" + c.status) as keyof typeof copy]}</p>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {drafts.length > 0 && (
                  <button type="button" className={buttonClass} disabled={approve.isPending} onClick={() => approve.mutate({ ids: drafts.map((d) => d.id), scheduledAt: scheduleAt ? new Date(scheduleAt).toISOString() : null })}>{scheduleAt ? copy.approveScheduled : copy.approveAll}</button>
                )}
              </div>
            )}

            {tab === "send" && (
              <div className="space-y-4 rounded-xl border border-paper/20 bg-steel p-4">
                <p className="text-sm leading-relaxed text-paper/75">{copy.sendHint}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className={buttonClass} disabled={!approved.length || sendApproved.isPending} onClick={() => { setError(null); sendApproved.mutate({ campaignId, locale: language }); }}>
                    <Send aria-hidden="true" className="size-4" />{copy.sendApproved} ({approved.length})
                  </button>
                  {sendResult && <p role="status" className="text-sm text-paper/80">{sendResult.sent} {copy.sent} / {sendResult.attempted} {copy.attempted}
                    {!!sendResult.limited && <span className="ms-2 text-amber-300">{copy.dailyLimitReached} ({sendResult.limited})</span>}</p>}
                </div>
                <p className="text-xs text-paper/60">{copy.blockedHint}</p>
                <ul className="space-y-1 text-sm text-paper/80">
                  {rows.filter((r) => ["approved", "sending", "sent", "failed", "skipped"].includes(r.status)).map((c) => (
                    <li key={c.id} className="space-y-1 border-t border-paper/10 py-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Inbox aria-hidden="true" className="size-4 text-brand-soft" />
                        <span className="font-medium">{c.email}</span>
                        <span className="rounded-full border border-paper/20 px-2 py-0.5 text-xs">{copy[("st_" + c.status) as keyof typeof copy]}</span>
                        {c.qualification && <span className="rounded-full border border-brand-soft/40 px-2 py-0.5 text-xs">{copy[("q_" + c.qualification) as keyof typeof copy] ?? c.qualification}</span>}
                        {c.scheduledAt && c.status === "approved" && <span className="text-xs text-paper/60">{copy.scheduledFor} {new Date(c.scheduledAt).toLocaleString()}</span>}
                        {c.nextFollowUpAt && <span className="text-xs text-paper/60">{copy.nextFollowUp} {new Date(c.nextFollowUpAt).toLocaleDateString()}</span>}
                        {c.error && <span className="text-xs text-red-300">{copy.error} : {c.error}</span>}
                      </div>
                      {c.status === "sent" && !c.repliedAt && !c.unsubscribedAt && (
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className={buttonClass} disabled={markReply.isPending} onClick={() => markReply.mutate({ id: c.id, outcome: "interested" })}>{copy.replyInterested}</button>
                          <button type="button" className={buttonClass} disabled={markReply.isPending} onClick={() => markReply.mutate({ id: c.id, outcome: "not_interested" })}>{copy.replyNotInterested}</button>
                          <button type="button" className={buttonClass} disabled={markReply.isPending} onClick={() => markReply.mutate({ id: c.id, outcome: "converted" })}>{copy.replyConverted}</button>
                          <button type="button" className={buttonClass} disabled={unsubscribe.isPending} onClick={() => unsubscribe.mutate({ id: c.id })}>{copy.unsubscribe}</button>
                        </div>
                      )}
                      {c.repliedAt && <p className="text-xs text-paper/60">{copy.replied} · {c.replyOutcome}</p>}
                      {c.unsubscribedAt && <p className="text-xs text-paper/60">{copy.unsubscribed}</p>}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-paper/50">{sent.length} {copy.sent}</p>
              </div>
            )}
          </>
        )}
      </section>
    </AdminShell>
  );
}
