import { useMemo, useRef, useState } from "react";
import { Check, Globe, Inbox, Mail, Send, Sparkles, Upload, X } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import ProspectCRM from "./ProspectCRM";
import { trpc } from "@/_core/trpc";
import { AdminShell } from "./AdminDashboard";
import { buildImportReportCsv, guessColumns, importReportFileName, parseSpreadsheet, rowKey, selectRows, validateRows, type ImportRow, type ParsedSheet } from "./prospection-import";
import { filterContacts, paginate, CONTACT_STATUSES } from "./prospection-list";
import { describeImportIssue, importErrorKey, mergeImportResult, summarizeImport } from "./prospection-import-view";
import { VOEUVX_LOCALES, buildVoeuxBilan, buildVoeuxSampleCsv, voeuxCopy, voeuxSampleFileName, type VoeuxLocale } from "./prospection-import-voeux";
import ProspectionVeilleTab from "./ProspectionVeilleTab";
import { ProspectionGuide } from "./prospection-guide-panel";

const COPY = {
  fr: {
    title: "Prospection · prospects",
    intro: "Prospects et campagnes : importez, relisez, validez, puis envoyez. Rien ne part sans votre validation.",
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
    tabVeille: "Veille (liens)",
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
    title: "Prospecting · prospects",
    intro: "Prospects and campaigns: import, review, approve, then send. Nothing leaves without your approval.",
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
    tabVeille: "Watch (links)",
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
    title: "Prospeksiyon · adaylar",
    intro: "Adaylar ve kampanyalar: içe aktarın, inceleyin, onaylayın, sonra gönderin. Onayınız olmadan hiçbir şey gitmez.",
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
    tabVeille: "Takip (bağlantılar)",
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
    title: "استكشاف الفرص · المرشحون",
    intro: "المرشحون والحملات: استورد، راجع، وافق، ثم أرسل. لا يُرسل شيء دون موافقتك.",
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
    tabVeille: "المتابعة (روابط)",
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
    title: "Поиск возможностей · кандидаты",
    intro: "Кандидаты и кампании: импорт, проверка, утверждение, затем отправка. Без вашего утверждения ничего не уходит.",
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
    tabVeille: "Мониторинг (ссылки)",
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
    title: "Пошук можливостей · кандидати",
    intro: "Кандидати й кампанії: імпорт, перевірка, затвердження, потім надсилання. Без вашого затвердження нічого не йде.",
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
    tabVeille: "Моніторинг (посилання)",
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
    downloadTemplate: "Télécharger le modèle CSV", downloadTemplateXlsx: "Télécharger le modèle XLSX", importFormats: "CSV UTF-8 ou XLSX · 2 Mo · 5 000 lignes.", issuesTitle: "Lignes écartées", issueInvalidEmail: "adresse e-mail invalide ou qualification inconnue", issueDuplicate: "doublon dans le fichier", issueConflicting: "doublon avec une qualification différente : marqué « ne pas contacter »", downloadReport: "Télécharger le rapport des lignes écartées", noIssues: "Aucune ligne écartée.", searchPlaceholder: "Rechercher un e-mail, un propriétaire ou un domaine", filterStatus: "Filtrer par état", filterQualification: "Filtrer par qualification", allStatuses: "Tous les états", allQualifications: "Toutes les qualifications", page: "Page", of: "sur", previous: "Précédent", next: "Suivant", results: "résultats", actionsHelp: "Actions : Enregistrer conserve vos modifications, Valider autorise l'envoi (rien n'est envoyé sans validation), Rejeter écarte le contact, Reprogrammer change la date d'envoi.", templateHint: "Exemple fictif, marqué « ne pas contacter ».",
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
    downloadTemplate: "Download CSV template", downloadTemplateXlsx: "Download XLSX template", importFormats: "UTF-8 CSV or XLSX · 2 MB · 5,000 rows.", issuesTitle: "Skipped rows", issueInvalidEmail: "invalid email address or unknown qualification", issueDuplicate: "duplicate in the file", issueConflicting: "duplicate with a different qualification: marked “do not contact”", downloadReport: "Download the skipped-rows report", noIssues: "No skipped rows.", searchPlaceholder: "Search an email, owner or area", filterStatus: "Filter by status", filterQualification: "Filter by qualification", allStatuses: "All statuses", allQualifications: "All qualifications", page: "Page", of: "of", previous: "Previous", next: "Next", results: "results", actionsHelp: "Actions: Save keeps your edits, Approve allows sending (nothing is sent without approval), Reject discards the contact, Reschedule changes the send date.", templateHint: "Fictional example, marked “do not contact”.",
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
    downloadTemplate: "CSV şablonunu indir", downloadTemplateXlsx: "XLSX şablonunu indir", importFormats: "UTF-8 CSV veya XLSX · 2 MB · 5.000 satır.", issuesTitle: "Atlanan satırlar", issueInvalidEmail: "geçersiz e-posta adresi veya bilinmeyen nitelik", issueDuplicate: "dosyada yinelenen", issueConflicting: "farklı nitelikle yinelenen: “iletişim kurmayın” olarak işaretlendi", downloadReport: "Atlanan satırlar raporunu indir", noIssues: "Atlanan satır yok.", searchPlaceholder: "E-posta, sahip veya alan ara", filterStatus: "Duruma göre süz", filterQualification: "Nitele göre süz", allStatuses: "Tüm durumlar", allQualifications: "Tüm nitelikler", page: "Sayfa", of: "/", previous: "Önceki", next: "Sonraki", results: "sonuç", actionsHelp: "İşlemler: Kaydet düzenlemelerinizi korur, Onayla gönderime izin verir (onay olmadan hiçbir şey gönderilmez), Reddet kişiyi eler, Yeniden planla gönderim tarihini değiştirir.", templateHint: "Kurgusal örnek, “iletişim kurmayın” olarak işaretli.",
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
    downloadTemplate: "تنزيل نموذج CSV", downloadTemplateXlsx: "تنزيل نموذج XLSX", importFormats: "CSV بترميز UTF-8 أو XLSX · 2 ميغابايت · 5000 سطر.", issuesTitle: "الأسطر المستبعدة", issueInvalidEmail: "عنوان بريد غير صالح أو تصنيف غير معروف", issueDuplicate: "مكرر في الملف", issueConflicting: "مكرر بتصنيف مختلف: وُسم «لا تتواصل»", downloadReport: "تنزيل تقرير الأسطر المستبعدة", noIssues: "لا توجد أسطر مستبعدة.", searchPlaceholder: "ابحث عن بريد أو مالك أو مجال", filterStatus: "تصفية حسب الحالة", filterQualification: "تصفية حسب التصنيف", allStatuses: "كل الحالات", allQualifications: "كل التصنيفات", page: "صفحة", of: "من", previous: "السابق", next: "التالي", results: "نتيجة", actionsHelp: "الإجراءات: حفظ يبقي تعديلاتك، موافقة تسمح بالإرسال (لا يُرسل شيء دون موافقة)، رفض يستبعد الجهة، إعادة الجدولة تغيّر تاريخ الإرسال.", templateHint: "مثال خيالي موسوم «لا تتواصل».",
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
    downloadTemplate: "Скачать шаблон CSV", downloadTemplateXlsx: "Скачать шаблон XLSX", importFormats: "CSV UTF-8 или XLSX · 2 МБ · 5000 строк.", issuesTitle: "Пропущенные строки", issueInvalidEmail: "неверный адрес почты или неизвестная квалификация", issueDuplicate: "дубликат в файле", issueConflicting: "дубликат с другой квалификацией: помечен «не связываться»", downloadReport: "Скачать отчёт о пропущенных строках", noIssues: "Пропущенных строк нет.", searchPlaceholder: "Поиск по почте, владельцу или сфере", filterStatus: "Фильтр по статусу", filterQualification: "Фильтр по квалификации", allStatuses: "Все статусы", allQualifications: "Все квалификации", page: "Страница", of: "из", previous: "Назад", next: "Вперёд", results: "результатов", actionsHelp: "Действия: Сохранить сохраняет правки, Утвердить разрешает отправку (без утверждения ничего не отправляется), Отклонить исключает контакт, Перенести меняет дату отправки.", templateHint: "Вымышленный пример с пометкой «не связываться».",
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
    downloadTemplate: "Завантажити шаблон CSV", downloadTemplateXlsx: "Завантажити шаблон XLSX", importFormats: "CSV UTF-8 або XLSX · 2 МБ · 5000 рядків.", issuesTitle: "Пропущені рядки", issueInvalidEmail: "недійсна адреса пошти або невідома кваліфікація", issueDuplicate: "дублікат у файлі", issueConflicting: "дублікат з іншою кваліфікацією: позначено «не зв'язуватися»", downloadReport: "Завантажити звіт про пропущені рядки", noIssues: "Пропущених рядків немає.", searchPlaceholder: "Пошук за поштою, власником або сферою", filterStatus: "Фільтр за статусом", filterQualification: "Фільтр за кваліфікацією", allStatuses: "Усі статуси", allQualifications: "Усі кваліфікації", page: "Сторінка", of: "з", previous: "Назад", next: "Далі", results: "результатів", actionsHelp: "Дії: Зберегти зберігає правки, Затвердити дозволяє надсилання (без затвердження нічого не надсилається), Відхилити виключає контакт, Перенести змінює дату надсилання.", templateHint: "Вигаданий приклад із позначкою «не зв’язуватися».",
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
    autoApprove: "Validation automatique des brouillons", autoApproveHint: "Si activé, les brouillons rédigés sont validés sans revue humaine et partent à la date planifiée.",
    stockDiscover: "Rechercher des contacts liés au stock", stockScope: "Périmètre",
    stockScopeStock: "Produits en stock", stockScopeOut: "Produits en rupture",
    stockHint: "Le module prend des références du catalogue (NSN / P/N) et cherche en ligne des acheteurs ou distributeurs correspondants.",
    stockResult: "produits analysés", learningTitle: "Apprentissage",
    learningHint: "Consignes de style déduites de vos modifications, validations, rejets et réponses.",
    learningSignals: "signaux", learningEdits: "modifications", learningApprovals: "validations",
    learningRejections: "rejets", learningReplies: "réponses", learningAvg: "longueur moyenne",
    learningNone: "Aucun signal pour le moment : modifiez ou validez des brouillons pour entraîner le style.",
    provider: "Rédigé par", autoApproved: "Validé automatiquement",
    errSize: "Fichier refusé : taille limite dépassée (2 Mo maximum, fichier vide refusé).",
    errFormat: "Format non pris en charge : seuls les fichiers .xlsx et .csv sont acceptés.",
    errXlsx: "Le fichier XLSX n’a pas pu être lu : archive corrompue ou classeur invalide.",
    errCsv: "Le fichier CSV n’a pas pu être lu : guillemets ou séparateurs invalides.",
    errLimit: "Limite dépassée : 5 000 lignes et 64 colonnes au maximum.",
    errDuplicateHeaders: "Deux colonnes portent le même en-tête : renommez-les avant l’import.",
    errGeneric: "Le fichier n’a pas pu être lu. Vérifiez-le puis réessayez.",
    noFileRows: "Le fichier ne contient aucune ligne de données : il n’y a que l’en-tête.",
    noEmailColumn: "Colonne e-mail non choisie : sélectionnez la colonne des adresses avant d’importer.",
    noRowsSelected: "Aucune ligne sélectionnée : cochez au moins une ligne à importer.",
    selectAll: "Tout sélectionner", selectNone: "Tout désélectionner",
    selectedRows: "lignes sélectionnées", cancelImport: "Annuler l’import", cancelled: "Import annulé : aucun contact envoyé.",
    importSummary: "Résumé de l’import", importedCount: "importés", blockedCount: "bloqués",
    importHint: "L’import ne porte que sur les lignes cochées ci-dessous.",
  },
  en: {
    autoApprove: "Automatic draft approval", autoApproveHint: "When enabled, drafted emails are approved without human review and sent at the scheduled date.",
    stockDiscover: "Find contacts linked to stock", stockScope: "Scope",
    stockScopeStock: "Products in stock", stockScopeOut: "Out-of-stock products",
    stockHint: "The module takes catalogue references (NSN / P/N) and searches online for matching buyers or distributors.",
    stockResult: "products analysed", learningTitle: "Learning",
    learningHint: "Style guidance derived from your edits, approvals, rejections and replies.",
    learningSignals: "signals", learningEdits: "edits", learningApprovals: "approvals",
    learningRejections: "rejections", learningReplies: "replies", learningAvg: "average length",
    learningNone: "No signals yet: edit or approve drafts to train the style.",
    provider: "Written by", autoApproved: "Auto-approved",
    errSize: "File refused: size limit exceeded (2 MB maximum, empty file refused).",
    errFormat: "Unsupported format: only .xlsx and .csv files are accepted.",
    errXlsx: "The XLSX file could not be read: corrupted archive or invalid workbook.",
    errCsv: "The CSV file could not be read: invalid quotes or delimiters.",
    errLimit: "Limit exceeded: 5,000 rows and 64 columns maximum.",
    errDuplicateHeaders: "Two columns share the same header: rename them before importing.",
    errGeneric: "The file could not be read. Check it and try again.",
    noFileRows: "The file contains no data rows: header only.",
    noEmailColumn: "No email column chosen: select the address column before importing.",
    noRowsSelected: "No row selected: tick at least one row to import.",
    selectAll: "Select all rows", selectNone: "Clear selection",
    selectedRows: "rows selected", cancelImport: "Cancel import", cancelled: "Import cancelled: no contact sent.",
    importSummary: "Import summary", importedCount: "imported", blockedCount: "blocked",
    importHint: "Only the rows ticked below are imported.",
  },
  tr: {
    autoApprove: "Taslakları otomatik onayla", autoApproveHint: "Etkinse taslaklar insan incelemesi olmadan onaylanır ve planlanan tarihte gönderilir.",
    stockDiscover: "Stokla ilgili kişileri bul", stockScope: "Kapsam",
    stockScopeStock: "Stoktaki ürünler", stockScopeOut: "Stokta olmayan ürünler",
    stockHint: "Modül katalog referanslarını (NSN / P/N) alır ve çevrimiçi alıcı veya distribütör arar.",
    stockResult: "ürün incelendi", learningTitle: "Öğrenme",
    learningHint: "Düzenlemeleriniz, onaylarınız, redleriniz ve yanıtlarınızdan çıkarılan stil talimatları.",
    learningSignals: "sinyal", learningEdits: "düzenleme", learningApprovals: "onay",
    learningRejections: "ret", learningReplies: "yanıt", learningAvg: "ortalama uzunluk",
    learningNone: "Henüz sinyal yok: stili eğitmek için taslakları düzenleyin veya onaylayın.",
    provider: "Yazan", autoApproved: "Otomatik onaylandı",
    errSize: "Dosya okunamadı: boyut sınırı aşıldı (en fazla 2 MB, boş dosya kabul edilmez).",
    errFormat: "Desteklenmeyen biçim: yalnızca .xlsx veya .csv kabul edilir.",
    errXlsx: "XLSX dosyası okunamadı: dosya bozuk veya geçerli bir çalışma kitabı değil.",
    errCsv: "CSV dosyası okunamadı: tırnaklar veya ayırıcılar geçersiz.",
    errLimit: "Sınır aşıldı: en fazla 5.000 satır ve 64 sütun.",
    errDuplicateHeaders: "Sütun başlıkları yineleniyor: her başlık bir kez olmalı.",
    errGeneric: "Dosya okunamadı. Dosyayı kontrol edip tekrar deneyin.",
    noFileRows: "Dosyada veri satırı yok: yalnızca başlıklar var.",
    noEmailColumn: "E-posta sütunu seçilmedi: içe aktarma için bir sütun seçin.",
    noRowsSelected: "Hiçbir satır seçili değil: içe aktarmak için en az bir satır seçin.",
    selectAll: "Tüm satırları seç", selectNone: "Seçimi temizle",
    selectedRows: "seçili satır", cancelImport: "İçe aktarmayı iptal et", cancelled: "İçe aktarma iptal edildi: hiçbir kişi gönderilmedi.",
    importSummary: "İçe aktarma özeti", importedCount: "içe aktarıldı", blockedCount: "engellendi",
    importHint: "İçe aktarma, aşağıdaki listede onayladığınız satırlarla sınırlıdır.",
  },
  ar: {
    autoApprove: "موافقة تلقائية على المسودات", autoApproveHint: "عند التفعيل تُعتمد المسودات دون مراجعة بشرية وتُرسل في التاريخ المحدد.",
    stockDiscover: "ابحث عن جهات اتصال مرتبطة بالمخزون", stockScope: "النطاق",
    stockScopeStock: "منتجات في المخزون", stockScopeOut: "منتجات غير متوفرة",
    stockHint: "يأخذ الموديول مراجع الكتالوج (NSN / P/N) ويبحث عبر الإنترنت عن مشترين أو موزعين مطابقين.",
    stockResult: "منتج تم تحليله", learningTitle: "التعلّم",
    learningHint: "إرشادات الأسلوب المستخلصة من تعديلاتك وموافقاتك ورفضك وردودك.",
    learningSignals: "إشارة", learningEdits: "تعديل", learningApprovals: "موافقة",
    learningRejections: "رفض", learningReplies: "رد", learningAvg: "متوسط الطول",
    learningNone: "لا توجد إشارات بعد: عدّل المسودات أو وافق عليها لتدريب الأسلوب.",
    provider: "كتبه", autoApproved: "موافقة تلقائية",
    errSize: "الملف مرفوض: تجاوز الحد الأقصى للحجم (2 ميغابايت كحد أقصى، والملف الفارغ مرفوض).",
    errFormat: "صيغة غير مدعومة: تُقبل ملفات .xlsx و.csv فقط.",
    errXlsx: "تعذّرت قراءة ملف XLSX: أرشيف تالف أو مصنف غير صالح.",
    errCsv: "تعذّرت قراءة ملف CSV: علامات اقتباس أو فواصل غير صالحة.",
    errLimit: "تم تجاوز الحد: 5000 سطر و64 عمودًا كحد أقصى.",
    errDuplicateHeaders: "عمودان يحملان العنوان نفسه: أعد تسميتهما قبل الاستيراد.",
    errGeneric: "تعذّرت قراءة الملف. تحقّق منه ثم أعد المحاولة.",
    noFileRows: "الملف لا يحتوي على صفوف بيانات: العنوان فقط.",
    noEmailColumn: "لم يُختر عمود البريد: اختر عمود العناوين قبل الاستيراد.",
    noRowsSelected: "لم يُحدَّد أي صف: علّم صفًا واحدًا على الأقل للاستيراد.",
    selectAll: "تحديد كل الصفوف", selectNone: "إلغاء التحديد",
    selectedRows: "صفوف محددة", cancelImport: "إلغاء الاستيراد", cancelled: "أُلغي الاستيراد: لم يُرسل أي جهة اتصال.",
    importSummary: "ملخص الاستيراد", importedCount: "مستوردة", blockedCount: "محظورة",
    importHint: "يقتصر الاستيراد على الصفوف المعلّمة أدناه.",
  },
  ru: {
    autoApprove: "Автоматическое одобрение черновиков", autoApproveHint: "Если включено, черновики одобряются без проверки человеком и отправляются в назначенную дату.",
    stockDiscover: "Найти контакты по складу", stockScope: "Область",
    stockScopeStock: "Товары на складе", stockScopeOut: "Товары отсутствуют",
    stockHint: "Модуль берёт артикулы каталога (NSN / P/N) и ищет в интернете подходящих покупателей или дистрибьюторов.",
    stockResult: "товаров проанализировано", learningTitle: "Обучение",
    learningHint: "Рекомендации по стилю, выведенные из ваших правок, одобрений, отказов и ответов.",
    learningSignals: "сигналов", learningEdits: "правок", learningApprovals: "одобрений",
    learningRejections: "отказов", learningReplies: "ответов", learningAvg: "средняя длина",
    learningNone: "Сигналов пока нет: правьте или одобряйте черновики, чтобы обучить стиль.",
    provider: "Автор", autoApproved: "Одобрено автоматически",
    errSize: "Файл отклонён: превышен предел размера (не более 2 МБ, пустой файл не принимается).",
    errFormat: "Неподдерживаемый формат: принимаются только файлы .xlsx и .csv.",
    errXlsx: "Не удалось прочитать файл XLSX: архив повреждён или книга недействительна.",
    errCsv: "Не удалось прочитать файл CSV: неверные кавычки или разделители.",
    errLimit: "Превышен предел: не более 5000 строк и 64 столбцов.",
    errDuplicateHeaders: "Два столбца имеют одинаковый заголовок: переименуйте их перед импортом.",
    errGeneric: "Не удалось прочитать файл. Проверьте его и повторите попытку.",
    noFileRows: "В файле нет строк данных: только заголовок.",
    noEmailColumn: "Столбец почты не выбран: выберите столбец адресов перед импортом.",
    noRowsSelected: "Ни одна строка не выбрана: отметьте хотя бы одну строку для импорта.",
    selectAll: "Выбрать все строки", selectNone: "Снять выбор",
    selectedRows: "выбранных строк", cancelImport: "Отменить импорт", cancelled: "Импорт отменён: ни один контакт не отправлен.",
    importSummary: "Итог импорта", importedCount: "импортировано", blockedCount: "заблокировано",
    importHint: "Импортируются только отмеченные ниже строки.",
  },
  uk: {
    autoApprove: "Автоматичне схвалення чернеток", autoApproveHint: "Якщо увімкнено, чернетки схвалюються без перевірки людиною й надсилаються в призначену дату.",
    stockDiscover: "Знайти контакти за складом", stockScope: "Обсяг",
    stockScopeStock: "Товари на складі", stockScopeOut: "Товари відсутні",
    stockHint: "Модуль бере артикули каталогу (NSN / P/N) і шукає в інтернеті відповідних покупців або дистриб'юторів.",
    stockResult: "товарів проаналізовано", learningTitle: "Навчання",
    learningHint: "Рекомендації щодо стилю, виведені з ваших правок, схвалень, відмов і відповідей.",
    learningSignals: "сигналів", learningEdits: "правок", learningApprovals: "схвалень",
    learningRejections: "відмов", learningReplies: "відповідей", learningAvg: "середня довжина",
    learningNone: "Сигналів ще немає: редагуйте або схвалюйте чернетки, щоб навчити стиль.",
    provider: "Автор", autoApproved: "Схвалено автоматично",
    errSize: "Файл відхилено: перевищено ліміт розміру (не більше 2 МБ, порожній файл не приймається).",
    errFormat: "Непідтримуваний формат: приймаються лише файли .xlsx і .csv.",
    errXlsx: "Не вдалося прочитати файл XLSX: архів пошкоджено або книга недійсна.",
    errCsv: "Не вдалося прочитати файл CSV: невірні лапки або роздільники.",
    errLimit: "Перевищено ліміт: не більше 5000 рядків і 64 стовпців.",
    errDuplicateHeaders: "Два стовпці мають однаковий заголовок: перейменуйте їх перед імпортом.",
    errGeneric: "Не вдалося прочитати файл. Перевірте його та спробуйте ще раз.",
    noFileRows: "У файлі немає рядків даних: лише заголовок.",
    noEmailColumn: "Стовпець пошти не вибрано: виберіть стовпець адрес перед імпортом.",
    noRowsSelected: "Жодного рядка не вибрано: позначте хоча б один рядок для імпорту.",
    selectAll: "Вибрати всі рядки", selectNone: "Зняти вибір",
    selectedRows: "вибраних рядків", cancelImport: "Скасувати імпорт", cancelled: "Імпорт скасовано: жоден контакт не надіслано.",
    importSummary: "Підсумок імпорту", importedCount: "імпортовано", blockedCount: "заблоковано",
    importHint: "Імпортуються лише позначені нижче рядки.",
  },
} as const;

type Tab = "crm" | "import" | "discover" | "review" | "send" | "veille";
const LOCALES = ["fr", "en", "tr", "ar", "ru", "uk"] as const;

const inputClass = "min-h-10 w-full rounded-lg border border-paper/30 bg-steel px-3 text-sm text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";
const buttonClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-brand-soft/50 bg-brand-soft/15 px-4 text-sm font-medium text-paper transition-colors hover:bg-brand-soft/25 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft";

/**
 * État de l'import : feuille lue, correspondance des colonnes, lignes
 * décochées dans l'aperçu, résultat et résumé. Aucune mutation ici : le hook
 * se contente de lire et valider, l'écran décide du clic « Importer ».
 */
function useImportState() {
  const [sheet, setSheet] = useState<ParsedSheet | null>(null);
  const [mapping, setMapping] = useState({ email: "", owner: "", interest: "", qualification: "" });
  /** Lignes décochées dans l'aperçu (clés rowKey) ; null = toutes cochées. */
  const [deselected, setDeselected] = useState<Set<string> | null>(null);
  const [importResult, setImportResult] = useState<{ imported: number; duplicates: number; invalid: number; blocked: number } | null>(null);
  const [summary, setSummary] = useState<{ rows: number; qualified: number; duplicates: number; invalid: number } | null>(null);
  const [cancelled, setCancelled] = useState(false);
  /** Vrai quand la feuille lue est l'exemple des vœux généré par l'écran. */
  const [voeuxSample, setVoeuxSample] = useState(false);
  // Sélection de l'aperçu : seules les lignes cochées partent à l'import.
  const selection = useMemo(() => {
    if (!sheet || !deselected) return null;
    return sheet.rows.map((_row, index) => index).filter((index) => !deselected.has(rowKey(sheet.rows[index]!)));
  }, [sheet, deselected]);
  const mapped = useMemo(() => {
    if (!sheet) return null;
    const { rows: picked, lineOf } = selectRows(sheet.rows, selection);
    const result = validateRows(picked, mapping);
    return { ...result, issues: result.issues.map((issue) => ({ ...issue, line: lineOf(issue.line - 2) })) };
  }, [sheet, mapping, selection]);
  return { sheet, setSheet, mapping, setMapping, deselected, setDeselected, selection, mapped, importResult, setImportResult, summary, setSummary, cancelled, setCancelled, voeuxSample, setVoeuxSample };
}

export default function AdminProspectionModule() {
  const { locale } = useI18n();
  const copy = { ...COPY[locale], ...EXTRA[locale], ...NEWCOPY[locale] };
  /** Langue du bilan des vœux : six langues publiées, arabe compris. */
  const voeuxLocale: VoeuxLocale = (VOEUVX_LOCALES as readonly string[]).includes(locale) ? (locale as VoeuxLocale) : "fr";
  const voeuxBilanCopy = voeuxCopy(voeuxLocale);
  const utils = trpc.useUtils();
  const fileRef = useRef<HTMLInputElement>(null);
  const imp = useImportState();
  const [tab, setTab] = useState<Tab>("import");
  const [campaignId, setCampaignId] = useState<string>("");
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [dailyLimit, setDailyLimit] = useState("50");
  const [autoApprove, setAutoApprove] = useState(false);
  const [stockScope, setStockScope] = useState<"stock" | "out_of_stock">("stock");
  const [stockResult, setStockResult] = useState<{ products: number; found: number; added: number } | null>(null);
  const [language, setLanguage] = useState<(typeof LOCALES)[number]>(locale);
  const [scheduleAt, setScheduleAt] = useState("");
  const [scheduleEdits, setScheduleEdits] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [interest, setInterest] = useState("");
  const [discoverResult, setDiscoverResult] = useState<{ found: number; added: number } | null>(null);
  const [draftResult, setDraftResult] = useState<{ drafted: number; total: number } | null>(null);
  const [sendResult, setSendResult] = useState<{ sent: number; attempted: number; limited?: number } | null>(null);
  const [edits, setEdits] = useState<Record<string, { subject: string; body: string }>>({});
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoLimit, setDemoLimit] = useState(0);
  const [demoDailyCap, setDemoDailyCap] = useState(50);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [qualificationFilter, setQualificationFilter] = useState("all");
  const [page, setPage] = useState(1);
  const { sheet, setSheet, mapping, setMapping, mapped, importResult, setImportResult, summary, setSummary, cancelled, setCancelled, deselected, setDeselected, setVoeuxSample } = imp;

  const campaigns = trpc.prospection.listCampaigns.useQuery();
  const contacts = trpc.prospection.listContacts.useQuery({ campaignId }, { enabled: !!campaignId });
  const createCampaign = trpc.prospection.createCampaign.useMutation({
    onSuccess: (row) => { setCampaignId(row.id); setName(""); setBrief(""); void utils.prospection.listCampaigns.invalidate(); },
    onError: () => setError(copy.errorGeneric),
  });
  const importContacts = trpc.prospection.importContacts.useMutation({
    onSuccess: (result) => { setImportResult(mapped ? mergeImportResult(result, mapped) : { ...result, invalid: 0 }); void utils.prospection.listContacts.invalidate(); },
    onError: () => { setError(copy.errorGeneric); setSummary(null); },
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
  const candidates = rows.filter((r) => r.status === "candidate");
  const drafts = rows.filter((r) => r.status === "drafted");
  const approved = rows.filter((r) => r.status === "approved");
  const sent = rows.filter((r) => r.status === "sent");
  const filtered = filterContacts(rows, { query: search, status: statusFilter, qualification: qualificationFilter });
  const paged = paginate(filtered, page);

  /** Message d'erreur lisible pour chaque refus de lecture (taille, format, CSV, XLSX, limites). */
  function fileError(failure: unknown): string {
    return copy[importErrorKey(failure)];
  }

  /** Efface l'aperçu et le résultat précédent : « annuler » ne déclenche aucun envoi. */
  function cancelImport() {
    setSheet(null);
    setVoeuxSample(false);
    setMapping({ email: "", owner: "", interest: "", qualification: "" });
    setDeselected(null);
    setSummary(null);
    setError(null);
    setCancelled(true);
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setImportResult(null);
    setCancelled(false);
    try {
      const parsed = await parseSpreadsheet(file);
      setSheet(parsed);
      setVoeuxSample(false);
      setMapping(guessColumns(parsed.headers));
      setDeselected(null);
      setSummary(null);
    } catch (failure) {
      setSheet(null);
      setDeselected(null);
      setSummary(null);
      setError(fileError(failure));
    }
  }

  function toggleRow(row: Record<string, string>, checked: boolean) {
    const key = rowKey(row);
    setDeselected((current) => {
      const next = new Set(current ?? []);
      if (checked) next.delete(key); else next.add(key);
      return next;
    });
  }

  /** Charge l'exemple des vœux (fichier fictif) dans l'aperçu, sans envoi ni écriture. */
  async function loadVoeuxSample() {
    setError(null);
    setImportResult(null);
    setCancelled(false);
    try {
      const parsed = await parseSpreadsheet(new File([new TextEncoder().encode(buildVoeuxSampleCsv())], voeuxSampleFileName(), { type: "text/csv" }));
      setSheet(parsed);
      setVoeuxSample(true);
      setMapping(guessColumns(parsed.headers));
      setDeselected(null);
      setSummary(null);
    } catch (failure) {
      setSheet(null);
      setVoeuxSample(false);
      setDeselected(null);
      setSummary(null);
      setError(fileError(failure));
    }
  }

  function submitImport() {
    if (!campaignId || !mapped) return;
    if (!mapping.email) { setError(copy.noEmailColumn); return; }
    if (!mapped.contacts.length) { setError(copy.noRowsSelected); return; }
    setError(null);
    setCancelled(false);
    setSummary(null);
    const payload = mapped.contacts.map((row: ImportRow) => ({ email: row.email, ownerName: row.ownerName, interest: row.interest, qualification: row.qualification }));
    importContacts.mutate({ campaignId, rows: payload });
    setSummary(summarizeImport(mapped));
  }

  const tabs: { id: Tab; label: string; icon: typeof Upload }[] = [
    { id: "import", label: copy.tabImport, icon: Upload },
    { id: "discover", label: copy.tabDiscover, icon: Globe },
    { id: "review", label: copy.tabReview, icon: Sparkles },
    { id: "crm", label: "CRM", icon: Globe },
    { id: "send", label: copy.tabSend, icon: Send },
    { id: "veille", label: copy.tabVeille, icon: Globe },
  ];

  return (
    <AdminShell>
      <section aria-labelledby="prospection-title" className="mx-auto max-w-5xl space-y-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="prospection-title" className="font-display text-2xl font-semibold text-paper sm:text-3xl">{copy.title}</h2>
            <a className="btn btn--ghost btn--sm" href={`/${locale}/admin/communication?tab=workflow&panel=bulletin${campaignId ? "&list="+encodeURIComponent(campaignId) : ""}`}>
              <Mail size={16} aria-hidden="true" />
              {{fr:"Bulletin de stock",en:"Stock bulletin",tr:"Stok bülteni",ar:"نشرة المخزون",ru:"Бюллетень запасов",uk:"Бюлетень запасів"}[locale]}
            </a>
            <a className="btn btn--ghost btn--sm" href={"/"+locale+"/admin/communication?tab=contacts"}>{{fr:"Carnet de contacts",en:"Contact directory",tr:"Kişi rehberi",ar:"دليل جهات الاتصال",ru:"Справочник контактов",uk:"Довідник контактів"}[locale]}</a>
            <a className="btn btn--primary btn--sm" href={`/${locale}/admin/communication?tab=workflow&panel=greetings${campaignId ? "&list="+encodeURIComponent(campaignId) : ""}`}>
              <Mail size={16} aria-hidden="true" />
              {{fr:"Préparer les vœux",en:"Prepare greetings",tr:"Kutlama hazırla",ar:"إعداد التهاني",ru:"Подготовить поздравления",uk:"Підготувати привітання"}[locale]}
            </a>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-paper/75 sm:text-base">{copy.intro}</p>
        </div>

        <ProspectionGuide locale={locale} open={guideOpen} onToggle={() => setGuideOpen((value) => !value)}
          demoOpen={demoOpen} onDemoToggle={() => setDemoOpen((value) => !value)} demoLimit={demoLimit} onDemoLimit={setDemoLimit} demoDailyCap={demoDailyCap} onDemoDailyCap={setDemoDailyCap} />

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
                <input type="checkbox" checked={autoApprove} onChange={(e) => setAutoApprove(e.currentTarget.checked)} />
                <span>{copy.autoApprove}</span>
              </label>
              <button type="button" className={buttonClass} disabled={!name.trim() || createCampaign.isPending} onClick={() => createCampaign.mutate({ name: name.trim(), brief: brief.trim() || null, dailyLimit: Math.max(1, Math.min(5000, Number(dailyLimit) || 50)), autoApprove })}>{copy.create}</button>
            </div>
          </div>
        </div>


        {(tab==="review" || tab==="send") && <div className="rounded-xl border border-brand-soft/30 bg-brand-soft/5 p-4">
          <p className="font-medium text-paper">{{fr:"Préparer et valider les e-mails",en:"Prepare and review emails",tr:"E-postaları hazırlayın ve inceleyin",ar:"إعداد رسائل البريد ومراجعتها",ru:"Подготовка и проверка писем",uk:"Підготовка й перевірка листів"}[locale]}</p>
          <p className="mt-1 text-sm leading-relaxed text-paper/75">{{fr:"Choisissez une campagne, relisez les brouillons puis contrôlez les envois et leur suivi. Pour les vœux, ouvrez Préparer les vœux ci-dessus.",en:"Choose a campaign, review drafts, then check sending and tracking. For greetings, use Prepare greetings above.",tr:"Bir kampanya seçin, taslakları inceleyin, ardından gönderimleri takip edin. Kutlamalar için yukarıdaki düğmeyi kullanın.",ar:"اختر حملة وراجع المسودات ثم تابع الإرسال. للتهاني استخدم زر إعداد التهاني أعلاه.",ru:"Выберите кампанию, проверьте черновики и отслеживайте отправку. Для поздравлений используйте кнопку выше.",uk:"Виберіть кампанію, перевірте чернетки та відстежуйте надсилання. Для привітань скористайтеся кнопкою вище."}[locale]}</p>
        </div>}

        <div role="tablist" className="flex flex-wrap gap-2">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
              className={"inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm " + (tab === id ? "border-brand-soft/60 bg-brand-soft/15 text-paper" : "border-paper/20 text-paper/75 hover:bg-white/5")}>
              <Icon aria-hidden="true" className="size-4" />{label}
            </button>
          ))}
        </div>

        {tab === "veille" ? (
          <div className="rounded-xl border border-paper/20 bg-steel p-4"><ProspectionVeilleTab /></div>
        ) : !campaignId ? <p className="text-sm text-paper/75">{copy.selectCampaign}</p> : tab === "crm" ? (
          <ProspectCRM key={campaignId} contacts={rows}/>
        ) : (
          <>
            {(() => {
              const current = (campaigns.data ?? []).find((c) => c.id === campaignId);
              if (!current) return null;
              return (
                <div className="space-y-3 rounded-xl border border-paper/20 bg-steel p-4">
                  <div className="space-y-1">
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
                    onChange={(e) => updateCampaign.mutate({ id: current.id, name: current.name, brief: current.brief ?? null, dailyLimit: current.dailyLimit, autoApprove: e.currentTarget.checked })} />
                  <span>{copy.autoApprove} — {copy.autoApproveHint}</span>
                </label>
              );
            })()}

            {tab === "import" && (
              <div className="min-w-0 space-y-4 rounded-xl border border-paper/20 bg-steel p-4">
                <label className="block min-w-0 space-y-1 text-sm text-paper">
                  <span className="font-medium">{copy.dropFile}</span>
                  <input ref={fileRef} type="file" accept=".xlsx,.csv" className="block w-full min-w-0 max-w-full text-sm text-paper/80 file:me-3 file:min-h-10 file:rounded-lg file:border file:border-brand-soft/50 file:bg-brand-soft/15 file:px-3 file:text-sm file:text-paper" onChange={(e) => void onFile(e.currentTarget.files?.[0])} />
                </label>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <a href="/templates/prospection-import-modele.csv" download className="font-semibold text-brand-soft underline underline-offset-4">{copy.downloadTemplate}</a>
                  <a href={"data:text/csv;charset=utf-8," + encodeURIComponent(buildVoeuxSampleCsv())} download={voeuxSampleFileName()} className="font-semibold text-brand-soft underline underline-offset-4">{voeuxBilanCopy.download}</a>
                  <button type="button" className={buttonClass + " min-h-8 px-2 py-0"} onClick={() => void loadVoeuxSample()}>{voeuxBilanCopy.title}</button>
                  <a href="/templates/prospection-import-modele.xlsx" download className="font-semibold text-brand-soft underline underline-offset-4">{copy.downloadTemplateXlsx}</a>
                  <span className="min-w-0 max-w-3xl break-words text-paper/55">{copy.templateHint}</span>
                  <span className="w-full min-w-0 break-words text-paper/55">{copy.importFormats}</span>
                </div>
                {sheet && (
                  <>
                    {sheet.rows.length === 0 && <p className="text-sm text-paper/75">{copy.noFileRows}</p>}
                    {!mapping.email && sheet.rows.length > 0 && <p className="text-sm text-amber-200">{copy.noEmailColumn}</p>}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {(["email", "owner", "interest", "qualification"] as const).map((key) => (
                        <label key={key} className="min-w-0 space-y-1 text-sm text-paper">
                          <span className="block break-words">{key === "email" ? copy.colEmail : key === "owner" ? copy.colOwner : key === "interest" ? copy.colInterest : copy.colQualification}</span>
                          <select className={inputClass} value={mapping[key]} onChange={(e) => setMapping((m) => ({ ...m, [key]: e.currentTarget.value }))}>
                            <option value="">—</option>
                            {sheet.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </label>
                      ))}
                    </div>
                    {mapped && (
                      <div className="min-w-0 space-y-2 text-sm text-paper/80">
                        <p className="break-words">{copy.preview} : {mapped.contacts.length} · {copy.invalidRows} : {mapped.invalid} · {copy.duplicates} : {mapped.duplicates}</p>
                        {(() => {
                          const bilan = buildVoeuxBilan(mapped, voeuxLocale);
                          return (
                            <div className="min-w-0 space-y-1 rounded-lg border border-brand-soft/30 bg-brand-soft/5 p-2 text-xs text-paper/80" data-voeux-bilan>
                              <p className="font-medium">{bilan.copy.title}</p>
                              <p className="break-words">{bilan.copy.intro}</p>
                              <p className="break-words">
                                {bilan.kept} {bilan.copy.rows} · {bilan.blocked} {bilan.copy.blocked} · {bilan.toVerify} {bilan.copy.toVerify} · {bilan.duplicates} {bilan.copy.duplicates} · {bilan.invalid} {bilan.copy.invalid}
                              </p>
                              <p className="break-words">{bilan.copy.hint}</p>
                              <p className="break-words">{bilan.copy.noConsent}</p>
                              <p className="break-words">{bilan.copy.sampleNote}</p>
                            </div>
                          );
                        })()}
                        {mapped.issues.length > 0 && (
                          <div className="min-w-0 space-y-1 rounded-lg border border-amber-400/30 bg-amber-500/5 p-2 text-xs text-paper/80">
                            <p className="font-medium">{copy.issuesTitle} ({mapped.issues.length})</p>
                            <ul className="max-h-32 space-y-0.5 overflow-auto">
                              {mapped.issues.slice(0, 50).map((issue, index) => (
                                <li key={issue.line + "-" + index} className="break-words">
                                  {issue.line} · {issue.email || "—"} · {describeImportIssue(issue, copy)}
                                </li>
                              ))}
                            </ul>
                            <a href={"data:text/csv;charset=utf-8," + encodeURIComponent(buildImportReportCsv(mapped.issues))}
                              download={importReportFileName()} className="inline-block break-words font-semibold text-brand-soft underline underline-offset-4">{copy.downloadReport}</a>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <button type="button" className={buttonClass + " min-h-8 px-2 py-0"} onClick={() => setDeselected(new Set())}>{copy.selectAll}</button>
                          <button type="button" className={buttonClass + " min-h-8 px-2 py-0"} disabled={!mapped.contacts.length} onClick={() => setDeselected(new Set(sheet.rows.map(rowKey)))}>{copy.selectNone}</button>
                          <span className="text-paper/70">{mapped.contacts.length} / {sheet.rows.length} {copy.selectedRows}</span>
                        </div>
                        <div className="max-h-56 overflow-auto rounded-lg border border-paper/15">
                          <table className="w-full min-w-[36rem] text-start text-xs">
                            <thead className="bg-white/5 text-paper/70">
                              <tr>
                                <th className="w-8 p-2 text-start" aria-label={copy.selectedRows} />
                                <th className="p-2 text-start">E-mail</th>
                                <th className="p-2 text-start">{copy.owner}</th>
                                <th className="p-2 text-start">{copy.interest}</th>
                                <th className="p-2 text-start">{copy.qualification}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {mapped.contacts.slice(0, 20).map((c, index) => (
                                <tr key={c.email} className="border-t border-paper/10">
                                  <td className="p-2 align-top">
                                    <input type="checkbox" checked={!(deselected?.has(rowKey(sheet.rows[mapped.kept[index] ?? 0]!)) ?? false)}
                                      aria-label={c.email} onChange={(e) => toggleRow(sheet.rows[mapped.kept[index] ?? 0]!, e.currentTarget.checked)} />
                                  </td>
                                  <td className="p-2 break-all">{c.email}</td>
                                  <td className="p-2 break-words">{c.ownerName ?? "—"}</td>
                                  <td className="p-2 break-words">{c.interest ?? "—"}</td>
                                  <td className="p-2 break-words">{c.qualification ?? "—"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-paper/60">{copy.importHint}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" className={buttonClass} disabled={!mapped?.contacts.length || importContacts.isPending} onClick={submitImport}>{copy.importBtn}</button>
                      <button type="button" className={buttonClass} disabled={importContacts.isPending} onClick={cancelImport}>{copy.cancelImport}</button>
                    </div>
                    {cancelled && <p role="status" className="text-sm text-paper/70">{copy.cancelled}</p>}
                    {summary && !importResult && (
                      <p role="status" className="text-sm text-paper/80">
                        {copy.importSummary} : {summary.rows} {copy.selectedRows} · {summary.qualified} {copy.q_do_not_contact} · {summary.duplicates} {copy.duplicates} · {summary.invalid} {copy.invalidRows}
                      </p>
                    )}
                    {importResult && (
                      <p role="status" className="text-sm text-paper/80">
                        {importResult.imported} {copy.imported} · {importResult.duplicates} {copy.duplicates} · {importResult.invalid} {copy.invalidRows} · {importResult.blocked} {copy.blockedCount}
                      </p>
                    )}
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
                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="space-y-1 text-sm text-paper"><span className="sr-only">{copy.searchPlaceholder}</span>
                    <input className={inputClass} placeholder={copy.searchPlaceholder} value={search}
                      onChange={(e) => { setSearch(e.currentTarget.value); setPage(1); }} /></label>
                  <label className="space-y-1 text-sm text-paper"><span className="sr-only">{copy.filterStatus}</span>
                    <select className={inputClass} aria-label={copy.filterStatus} value={statusFilter}
                      onChange={(e) => { setStatusFilter(e.currentTarget.value); setPage(1); }}>
                      <option value="all">{copy.allStatuses}</option>
                      {CONTACT_STATUSES.map((s) => <option key={s} value={s}>{copy[("st_" + s) as keyof typeof copy]}</option>)}
                    </select></label>
                  <label className="space-y-1 text-sm text-paper"><span className="sr-only">{copy.filterQualification}</span>
                    <select className={inputClass} aria-label={copy.filterQualification} value={qualificationFilter}
                      onChange={(e) => { setQualificationFilter(e.currentTarget.value); setPage(1); }}>
                      <option value="all">{copy.allQualifications}</option>
                      <option value="client">{copy.q_client}</option>
                      <option value="in_progress">{copy.q_in_progress}</option>
                      <option value="prospect">{copy.q_prospect}</option>
                      <option value="do_not_contact">{copy.q_do_not_contact}</option>
                    </select></label>
                </div>
                <p role="status" className="text-xs text-paper/70">{paged.total} {copy.results} · {copy.page} {paged.page} {copy.of} {paged.pages}</p>
                {!rows.length ? <p className="text-sm text-paper/75">{copy.noContacts}</p> : (
                  <ul className="space-y-3">
                    {paged.items.filter((r) => ["pending", "drafted", "failed", "approved"].includes(r.status)).map((c) => {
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
                {paged.pages > 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className={buttonClass} disabled={paged.page <= 1} onClick={() => setPage(paged.page - 1)}>{copy.previous}</button>
                    <span className="text-xs text-paper/70">{copy.page} {paged.page} {copy.of} {paged.pages}</span>
                    <button type="button" className={buttonClass} disabled={paged.page >= paged.pages} onClick={() => setPage(paged.page + 1)}>{copy.next}</button>
                  </div>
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
