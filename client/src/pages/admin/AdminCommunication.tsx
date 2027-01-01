import { PushCenter } from "../PushCenter";
import StockBulletinPanel from "./StockBulletinPanel";
import AdminWebNotificationProof from "./AdminWebNotificationProof";
import { useState, type FormEvent } from "react";
import { useSearch } from "wouter";
import { Bell, CalendarDays, ClipboardList, FlaskConical, Mail, ScrollText } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { communicationModels, communicationChannels, communicationLocales, getCommunicationTemplate,
  type CommunicationChannel, type CommunicationLocale, type CommunicationModel } from "@shared/admin-communication";
import { CommunicationFrame } from "./CommunicationFrame";
import CommunicationProcessPreview from "./CommunicationProcessPreview";
import AdminGreetingsCampaign from "./AdminGreetingsCampaign";
import { playMailboxSound, unlockMailboxSound } from "./mailbox-alerts-sound";

const copy = {
  fr: {
    tabs: ["Modèles", "Procédures", "Planning", "Tests", "Historique"],
    intro: "Préparez les communications administratives sans envoi automatique.", model: "Modèle fixe",
    channel: "Canal", email: "E-mail", adminNotice: "Notification admin", lang: "Langue", subject: "Objet",
    simulation: "Simuler (sans envoi)", simulated: "Simulation enregistrée. Aucun message envoyé.",
    manual: "Le planning conserve des rappels manuels. Aucune date ne déclenche un envoi.",
    date: "Date et heure (heure de l’appareil)", add: "Inscrire au planning", noPlans: "Aucun rappel.",
    pending: "À traiter", done: "Traité manuellement", cancelled: "Annulé", overdue: "En retard",
    close: "Marquer traité", cancel: "Annuler le rappel", role: "Seul le super-administrateur peut enregistrer ou lancer les tests serveur.",
    confirm: "Vous annulez ce rappel manuel. Continuer ?", noHistory: "Aucune activité enregistrée.",
    probe: "Vérifier les transports (sans envoi)", demo: "Afficher une notification et jouer un son de test",
    demoReady: "Notification fictive affichée. Une lecture sonore a été demandée au navigateur.",
    demoSilent: "Notification fictive affichée ; le son n’est pas disponible.",
    transport: ["Passerelle et dossiers VDS", "SMTP local : accueil et EHLO", "IMAPS : TLS et CAPABILITY", "Signal des notifications admin"],
    result: {ready:"Accessible", unavailable:"Indisponible", notConfigured:"Non configuré"},
    separation: "Ces vérifications ne livrent et ne lisent aucun message. La réception réelle n’est pas testée.",
    errors: { unavailable:"Cette action n’a pas abouti.", date:"Choisissez une date comprise entre une minute et un an dans le futur.", cooldown:"Attendez 30 secondes avant de relancer les vérifications.", changed:"Ce rappel a déjà été modifié. Actualisez la liste." },
    event: { simulation:"Simulation", planned:"Rappel inscrit", planUpdated:"Rappel mis à jour", transportChecked:"Contrôle des transports" },
    sendsTitle: "Envois enregistrés", noSends: "Aucun envoi enregistré.", sentOk: "Transmis", sentNo: "Non transmis",
    sendActions: { mailbox: "Message envoyé", quoteSend: "Offre envoyée", quoteReply: "Réponse envoyée", quoteProforma: "Proforma envoyée" },
    guide: ["Choisir et relire un modèle", "Vérifier les transports si nécessaire", "Inscrire un rappel manuel", "Consulter l’historique et clôturer le rappel"],
  },
  en: {
    tabs: ["Templates", "Procedures", "Schedule", "Tests", "History"],
    intro: "Prepare administrative communications without automatic sending.", model: "Fixed template",
    channel: "Channel", email: "Email", adminNotice: "Admin notification", lang: "Language", subject: "Subject",
    simulation: "Run dry test (no sending)", simulated: "Dry test recorded. No message was sent.",
    manual: "This schedule stores manual reminders. Dates never trigger a send.",
    date: "Date and time (device time)", add: "Add to schedule", noPlans: "No reminders.",
    pending: "Pending", done: "Handled manually", cancelled: "Cancelled", overdue: "Overdue",
    close: "Mark handled", cancel: "Cancel reminder", role: "Only the super administrator can save changes or run server checks.",
    confirm: "Cancel this manual reminder?", noHistory: "No activity recorded.",
    probe: "Check transports (no sending)", demo: "Show a notification and play a test sound",
    demoReady: "Fictitious notification shown. Sound playback was requested from the browser.",
    demoSilent: "Fictitious notification shown; sound is unavailable.",
    transport: ["VDS bridge and folders", "Local SMTP: greeting and EHLO", "IMAPS: TLS and CAPABILITY", "Admin notification signal"],
    result: {ready:"Reachable", unavailable:"Unavailable", notConfigured:"Not configured"},
    separation: "These checks do not deliver or read any messages. Actual receipt is not tested.",
    errors: { unavailable:"This action did not complete.", date:"Choose a date between one minute and one year in the future.", cooldown:"Wait 30 seconds before running checks again.", changed:"This reminder has already changed. Refresh the list." },
    event: { simulation:"Dry test", planned:"Reminder scheduled", planUpdated:"Reminder updated", transportChecked:"Transports checked" },
    sendsTitle: "Recorded sends", noSends: "No recorded sends.", sentOk: "Sent", sentNo: "Not sent",
    sendActions: { mailbox: "Message sent", quoteSend: "Quotation sent", quoteReply: "Reply sent", quoteProforma: "Proforma sent" },
    guide: ["Choose and review a template", "Check transports if needed", "Schedule a manual reminder", "Review the history and close the reminder"],
  },
  tr: {
    tabs: ["Şablonlar", "Prosedürler", "Takvim", "Testler", "Geçmiş"],
    intro: "Otomatik gönderim olmadan yönetim iletilerini hazırlayın.", model: "Sabit şablon",
    channel: "Kanal", email: "E-posta", adminNotice: "Yönetim bildirimi", lang: "Dil", subject: "Konu",
    simulation: "Göndermeden dene", simulated: "Deneme kaydedildi. İleti gönderilmedi.",
    manual: "Takvim manuel hatırlatıcıları saklar. Tarihler gönderimi tetiklemez.",
    date: "Tarih ve saat (cihaz saati)", add: "Takvime ekle", noPlans: "Hatırlatıcı yok.",
    pending: "Bekliyor", done: "Manuel işlendi", cancelled: "İptal", overdue: "Gecikmiş",
    close: "İşlendi olarak işaretle", cancel: "Hatırlatıcıyı iptal et", role: "Yalnızca süper yönetici kayıt ve sunucu kontrollerini yapabilir.",
    confirm: "Manuel hatırlatıcı iptal edilsin mi?", noHistory: "Kayıtlı işlem yok.",
    probe: "Bağlantıları kontrol et (göndermez)", demo: "Örnek bildirimi ve sesi dene",
    demoReady: "Örnek bildirim gösterildi. Tarayıcıdan ses istendi.", demoSilent: "Örnek bildirim gösterildi; ses kullanılamıyor.",
    transport: ["VDS ağ geçidi ve klasörler", "Yerel SMTP: karşılama ve EHLO", "IMAPS: TLS ve CAPABILITY", "Yönetim bildirim sinyali"],
    result: {ready:"Erişilebilir", unavailable:"Kullanılamıyor", notConfigured:"Yapılandırılmadı"},
    separation: "Bu kontroller ileti göndermez veya okumaz. Gerçek alım test edilmez.",
    errors: { unavailable:"İşlem tamamlanmadı.", date:"Gelecekte bir dakika ile bir yıl arasında bir tarih seçin.", cooldown:"Yeni kontrolden önce 30 saniye bekleyin.", changed:"Hatırlatıcı zaten değiştirildi. Listeyi yenileyin." },
    event: { simulation:"Deneme", planned:"Hatırlatıcı planlandı", planUpdated:"Hatırlatıcı güncellendi", transportChecked:"Bağlantılar kontrol edildi" },
    sendsTitle: "Kayıtlı gönderimler", noSends: "Kayıtlı gönderim yok.", sentOk: "İletildi", sentNo: "İletilmedi",
    sendActions: { mailbox: "İleti gönderildi", quoteSend: "Teklif gönderildi", quoteReply: "Yanıt gönderildi", quoteProforma: "Proforma gönderildi" },
    guide: ["Şablonu seçip inceleyin", "Gerekirse bağlantıları kontrol edin", "Manuel hatırlatıcı planlayın", "Geçmişi inceleyip hatırlatıcıyı kapatın"],
  },
  ar: {
    tabs: ["القوالب", "الإجراءات", "الجدول", "الاختبارات", "السجل"],
    intro: "حضّر مراسلات الإدارة دون إرسال تلقائي.", model: "قالب ثابت",
    channel: "القناة", email: "بريد إلكتروني", adminNotice: "إشعار إداري", lang: "اللغة", subject: "الموضوع",
    simulation: "محاكاة دون إرسال", simulated: "سُجلت المحاكاة. لم تُرسل رسالة.",
    manual: "يحفظ الجدول تذكيرات يدوية فقط. لا يؤدي الموعد إلى إرسال أي رسالة.",
    date: "التاريخ والوقت (توقيت الجهاز)", add: "إضافة إلى الجدول", noPlans: "لا تذكيرات.",
    pending: "قيد الانتظار", done: "عولج يدوياً", cancelled: "أُلغي", overdue: "متأخر",
    close: "وضع علامة مُعالج", cancel: "إلغاء التذكير", role: "يمكن للمدير الأعلى فقط الحفظ أو تشغيل فحوص الخادم.",
    confirm: "هل تريد إلغاء هذا التذكير اليدوي؟", noHistory: "لا أنشطة مسجلة.",
    probe: "فحص الاتصالات دون إرسال", demo: "عرض إشعار وتشغيل صوت تجريبي",
    demoReady: "عُرض إشعار افتراضي وطُلب تشغيل الصوت.", demoSilent: "عُرض إشعار افتراضي؛ الصوت غير متاح.",
    transport: ["بوابة ومجلدات VDS", "SMTP محلي: ترحيب وEHLO", "IMAPS: ‏TLS وCAPABILITY", "إشارة الإشعارات الإدارية"],
    result: {ready:"متاح", unavailable:"غير متاح", notConfigured:"غير مُعد"},
    separation: "لا تُرسل أو تُقرأ رسائل بهذه الفحوص. لم يُختبر الاستلام الحقيقي.",
    errors: { unavailable:"لم يكتمل الإجراء.", date:"اختر موعداً بين دقيقة وعام في المستقبل.", cooldown:"انتظر 30 ثانية قبل إعادة الفحوص.", changed:"تغير التذكير بالفعل. حدّث القائمة." },
    event: { simulation:"محاكاة", planned:"تذكير مجدول", planUpdated:"تحديث تذكير", transportChecked:"فحص الاتصالات" },
    sendsTitle: "الإرسالات المسجلة", noSends: "لا إرسالات مسجلة.", sentOk: "أُرسل", sentNo: "لم يُرسل",
    sendActions: { mailbox: "أُرسلت رسالة", quoteSend: "أُرسل العرض", quoteReply: "أُرسل الرد", quoteProforma: "أُرسلت الفاتورة المبدئية" },
    guide: ["اختيار قالب ومراجعته", "فحص الاتصالات عند الحاجة", "جدولة تذكير يدوي", "مراجعة السجل وإغلاق التذكير"],
  },
  ru: {
    tabs: ["Шаблоны", "Процедуры", "Планирование", "Тесты", "История"],
    intro: "Подготовка административных сообщений без автоматической отправки.", model: "Фиксированный шаблон",
    channel: "Канал", email: "Почта", adminNotice: "Уведомление", lang: "Язык", subject: "Тема",
    simulation: "Пробный запуск без отправки", simulated: "Тест записан. Письмо не отправлено.",
    manual: "План содержит только ручные напоминания. Дата не запускает отправку.",
    date: "Дата и время (время устройства)", add: "Добавить в план", noPlans: "Нет напоминаний.",
    pending: "В ожидании", done: "Обработано вручную", cancelled: "Отменено", overdue: "Просрочено",
    close: "Отметить выполненным", cancel: "Отменить напоминание", role: "Сохранение и проверки сервера доступны только суперадминистратору.",
    confirm: "Отменить ручное напоминание?", noHistory: "Активность не записана.",
    probe: "Проверить соединения без отправки", demo: "Показать уведомление и воспроизвести тестовый звук",
    demoReady: "Показано условное уведомление, браузеру запрошено воспроизведение звука.", demoSilent: "Показано условное уведомление; звук недоступен.",
    transport: ["Шлюз и папки VDS", "Локальный SMTP: приветствие и EHLO", "IMAPS: TLS и CAPABILITY", "Сигнал административных уведомлений"],
    result: {ready:"Доступно", unavailable:"Недоступно", notConfigured:"Не настроено"},
    separation: "При этих проверках письма не доставляются и не читаются. Фактическое получение не проверяется.",
    errors: { unavailable:"Операция не завершена.", date:"Выберите дату между одной минутой и одним годом в будущем.", cooldown:"Подождите 30 секунд перед повторной проверкой.", changed:"Напоминание изменено. Обновите список." },
    event: { simulation:"Пробный запуск", planned:"Добавлено напоминание", planUpdated:"Напоминание обновлено", transportChecked:"Проверены соединения" },
    sendsTitle: "Отправленные сообщения", noSends: "Отправлений не записано.", sentOk: "Отправлено", sentNo: "Не отправлено",
    sendActions: { mailbox: "Письмо отправлено", quoteSend: "Коммерческое предложение отправлено", quoteReply: "Ответ отправлен", quoteProforma: "Проформа отправлена" },
    guide: ["Выбрать и проверить шаблон", "При необходимости проверить соединения", "Запланировать ручное напоминание", "Проверить историю и закрыть напоминание"],
  },
  uk: {
    tabs: ["Шаблони", "Процедури", "Планування", "Тести", "Історія"],
    intro: "Підготуйте адміністративні повідомлення без автоматичного надсилання.", model: "Фіксований шаблон",
    channel: "Канал", email: "Пошта", adminNotice: "Сповіщення", lang: "Мова", subject: "Тема",
    simulation: "Пробний запуск без надсилання", simulated: "Тест записано. Повідомлення не надіслано.",
    manual: "План містить лише ручні нагадування. Дата не запускає надсилання.",
    date: "Дата й час (час пристрою)", add: "Додати до плану", noPlans: "Нагадувань немає.",
    pending: "Очікує", done: "Опрацьовано вручну", cancelled: "Скасовано", overdue: "Прострочено",
    close: "Позначити виконаним", cancel: "Скасувати нагадування", role: "Збереження й перевірка сервера доступні тільки суперадміністратору.",
    confirm: "Скасувати це ручне нагадування?", noHistory: "Дій не зареєстровано.",
    probe: "Перевірити з’єднання без надсилання", demo: "Показати сповіщення й відтворити тестовий звук",
    demoReady: "Показано умовне сповіщення та запитано відтворення звуку.", demoSilent: "Показано умовне сповіщення; звук недоступний.",
    transport: ["Шлюз і папки VDS", "Локальний SMTP: привітання й EHLO", "IMAPS: TLS і CAPABILITY", "Сигнал адміністративних сповіщень"],
    result: {ready:"Доступно", unavailable:"Недоступно", notConfigured:"Не налаштовано"},
    separation: "Під час перевірок листи не надсилаються й не читаються. Фактичне отримання не перевірено.",
    errors: { unavailable:"Дію не завершено.", date:"Виберіть дату між однією хвилиною й одним роком у майбутньому.", cooldown:"Перед повторною перевіркою зачекайте 30 секунд.", changed:"Нагадування змінилося. Оновіть список." },
    event: { simulation:"Пробний запуск", planned:"Заплановано нагадування", planUpdated:"Оновлено нагадування", transportChecked:"Перевірено з’єднання" },
    sendsTitle: "Надіслані повідомлення", noSends: "Надіслань не записано.", sentOk: "Надіслано", sentNo: "Не надіслано",
    sendActions: { mailbox: "Лист надіслано", quoteSend: "Комерційну пропозицію надіслано", quoteReply: "Відповідь надіслано", quoteProforma: "Проформу надіслано" },
    guide: ["Вибрати й переглянути шаблон", "За потреби перевірити з’єднання", "Запланувати ручне нагадування", "Перевірити історію й закрити нагадування"],
  },
} as const;

const scheduler = {
  fr: ["Contrôles automatiques sans envoi", "Actif", "Désactivé", "Non disponible sur cette instance", "Activer", "Désactiver",
    "Autoriser uniquement des contrôles de connectivité programmés, sans lire ni envoyer de mail ?", "Programmer un contrôle unique", "Contrôle programmé",
    "Paramétrage des contrôles", "Contrôle planifié", "Contrôle démarré", "Contrôle terminé", "En cours ou interrompu sans relance", "Terminé, détails dans l’historique", "Interrompu",
    "Un contrôle à la fois, espacé d’au moins 15 minutes. Au-delà de 24 h après son échéance, il ne démarre pas. Désactiver suspend le départ des contrôles, pas les rappels manuels."],
  en: ["Scheduled checks without sending", "Enabled", "Disabled", "Unavailable on this instance", "Enable", "Disable",
    "Allow only scheduled connectivity checks, without reading or sending mail?", "Schedule one check", "Scheduled check",
    "Check settings", "Check scheduled", "Check started", "Check finished", "Running or interrupted; no rerun", "Finished; see history", "Interrupted",
    "One check at a time, at least 15 minutes apart. A check does not start more than 24 hours after its due time. Disabling pauses checks, not manual reminders."],
  tr: ["Gönderimsiz zamanlanmış kontroller", "Etkin", "Kapalı", "Bu sunucuda kullanılamıyor", "Etkinleştir", "Kapat",
    "Posta okumadan veya göndermeden yalnızca zamanlanmış bağlantı kontrollerine izin verilsin mi?", "Tek bir kontrol planla", "Zamanlanmış kontrol",
    "Kontrol ayarları", "Kontrol planlandı", "Kontrol başladı", "Kontrol bitti", "Çalışıyor veya kesildi; tekrarlanmaz", "Tamamlandı; geçmişe bakın", "Kesildi",
    "Kontroller tek tek, en az 15 dakika arayla çalışır. Süresi 24 saat geçmiş kontrol başlamaz. Kapatmak manuel hatırlatıcıları etkilemez."],
  ar: ["فحوص مجدولة دون إرسال", "مفعّلة", "متوقفة", "غير متوفرة على هذه الخادوم", "تفعيل", "إيقاف",
    "هل تسمح بفحوص اتصال مجدولة فقط دون قراءة بريد أو إرساله؟", "جدولة فحص واحد", "فحص مجدول",
    "إعدادات الفحوص", "جُدول فحص", "بدأ الفحص", "انتهى الفحص", "قيد التنفيذ أو متقطع دون إعادة", "اكتمل، راجع السجل", "متقطع",
    "فحص واحد في كل مرة وبفاصل 15 دقيقة على الأقل. لا يبدأ الفحص بعد مرور 24 ساعة على موعده. لا يؤثر الإيقاف في التذكيرات اليدوية."],
  ru: ["Запланированные проверки без отправки", "Включены", "Выключены", "Недоступно на этом сервере", "Включить", "Выключить",
    "Разрешить только плановую проверку соединений без чтения и отправки почты?", "Запланировать одну проверку", "Запланированная проверка",
    "Настройки проверок", "Проверка запланирована", "Проверка запущена", "Проверка завершена", "Выполняется или прервана без повтора", "Завершено, см. историю", "Прервано",
    "По одной проверке не чаще раза в 15 минут. Проверка не запускается через 24 часа после срока. Отключение не влияет на ручные напоминания."],
  uk: ["Заплановані перевірки без надсилання", "Увімкнено", "Вимкнено", "Недоступно на цьому сервері", "Увімкнути", "Вимкнути",
    "Дозволити лише заплановані перевірки з’єднання без читання й надсилання пошти?", "Запланувати одну перевірку", "Запланована перевірка",
    "Налаштування перевірок", "Перевірку заплановано", "Перевірку почато", "Перевірку завершено", "Триває або перервана без повтору", "Завершено, див. історію", "Перервано",
    "По одній перевірці з інтервалом щонайменше 15 хвилин. Перевірка не починається через 24 години після терміну. Вимкнення не впливає на ручні нагадування."],
} as const;

const tabs = ["models", "procedures", "plans", "tests", "history"] as const;
/** Libellé du panneau « Campagne de vœux » dans les six langues. */
const greetingsTab = {
  fr: "Campagne de vœux", en: "Greetings campaign", tr: "Yeni yıl kampanyası",
  ar: "حملة التهاني", ru: "Кампания поздравлений", uk: "Кампанія вітань",
} as const satisfies Record<CommunicationLocale, string>;
const icons = [Mail, ClipboardList, CalendarDays, FlaskConical, ScrollText];
const panel = "rounded-lg border border-paper/15 bg-steel p-4 text-paper sm:p-6";
const inputClass = "input mt-1 w-full";
const button = "btn btn--primary btn--sm disabled:opacity-50";
const quiet = "btn btn--ghost btn--sm disabled:opacity-50";

export default function AdminCommunication({ embedded = false }: { embedded?: boolean } = {}) {
  const { locale, t } = useI18n();
  const c = copy[locale];
  const [schedulerTitle, active, inactive, notAvailable, enable, disable, approveScheduler, autoPlanLabel, autoPlanTitle,
    eventSwitch, eventPlanned, eventClaimed, eventFinished, running, probeComplete, probeInterrupted, limits] = scheduler[locale];
  const utils = trpc.useUtils();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const initialTab = params.get("panel") ?? params.get("tab");
  const validTab = (value: string | null): value is typeof tabs[number] | "push" | "bulletin" | "greetings" =>
    value === "push" || value === "bulletin" || value === "greetings" || (tabs as readonly string[]).includes(value ?? "");
  const [tab, setTab] = useState<typeof tabs[number] | "push" | "bulletin" | "greetings">(validTab(initialTab) ? initialTab : "models");
  const [model, setModel] = useState<CommunicationModel>("internalCheck");
  const [channel, setChannel] = useState<CommunicationChannel>("email");
  const [lang, setLang] = useState<CommunicationLocale>(locale);
  const [date, setDate] = useState("");
  const [automatic, setAutomatic] = useState(false);
  const [demo, setDemo] = useState<"ready" | "silent">();
  const [localDateError, setLocalDateError] = useState(false);
  const data = trpc.communication.overview.useQuery();
  const canManage = data.data?.canManage === true;
  const refresh = () => void utils.communication.overview.invalidate();
  const sim = trpc.communication.simulate.useMutation({ onSuccess: refresh });
  const plan = trpc.communication.plan.useMutation({ onSuccess: () => { setDate(""); refresh(); } });
  const automaticPlan = trpc.communication.planProbe.useMutation({ onSuccess: () => { setDate(""); refresh(); } });
  const saveScheduler = trpc.communication.setScheduler.useMutation({ onSuccess: () => { setAutomatic(false); refresh(); } });
  const schedulerAvailable = data.data?.schedulerAvailable === true;
  const schedulerEnabled = data.data?.schedulerEnabled === true;
  const setState = trpc.communication.setPlanState.useMutation({ onSettled: refresh });
  const probe = trpc.communication.probe.useMutation({ onSuccess: refresh });
  const template = getCommunicationTemplate(lang, model);

  const formatDate = (dateValue: string | Date) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(dateValue));
  const errorCopy = (message: string) => message === "COMMUNICATION_DATE" ? c.errors.date :
    message === "COMMUNICATION_COOLDOWN" ? c.errors.cooldown :
    message === "COMMUNICATION_PLAN_STATE" ? c.errors.changed :
    message === "COMMUNICATION_SCHEDULER_OFF" ? inactive : c.errors.unavailable;
  const showError = (error: { message: string } | null) => error &&
    <p role="alert" className="mt-2 text-sm text-amber-200">{errorCopy(error.message)}</p>;
  const pick = { model, channel, locale: lang };
  const selections = <div className="grid gap-3 sm:grid-cols-3">
    <label>{c.model}<select className={inputClass} value={model} onChange={e=>{setModel(e.target.value as CommunicationModel); sim.reset();}}>
      {communicationModels.map(id=><option key={id} value={id}>{getCommunicationTemplate(locale,id).subject}</option>)}</select></label>
    <label>{c.channel}<select className={inputClass} value={channel} onChange={e=>{setChannel(e.target.value as CommunicationChannel); sim.reset();}}>
      {communicationChannels.map(id=><option key={id} value={id}>{c[id]}</option>)}</select></label>
    <label>{c.lang}<select className={inputClass} value={lang} onChange={e=>{setLang(e.target.value as CommunicationLocale); sim.reset();}}>
      {communicationLocales.map(id=><option key={id}>{id}</option>)}</select></label>
  </div>;
  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new Date(date);
    setLocalDateError(false);
    if (Number.isNaN(value.getTime())) { setLocalDateError(true); return; }
    if (automatic) {
      if (schedulerEnabled) automaticPlan.mutate({ dueAt:value.toISOString(), confirmNoSend:true });
    } else plan.mutate({ ...pick, dueAt: value.toISOString() });
  }
  async function testDemo() {
    const ready = await unlockMailboxSound();
    setDemo(ready && playMailboxSound() ? "ready" : "silent");
  }

  return <CommunicationFrame embedded={embedded} active="workflow">
    <p className="mb-4 text-sm text-paper/70">{c.intro}</p>
    <nav aria-label={t("adm.communication")} className="mb-4 flex flex-wrap gap-2">
      {tabs.map((value,index)=>{
        const Icon = icons[index];
        return <button type="button" key={value} onClick={()=>setTab(value)} aria-pressed={tab===value}
          className={"btn btn--sm inline-flex items-center gap-2 " + (tab===value?"btn--primary":"btn--ghost")}>
          <Icon size={16} aria-hidden="true"/>{c.tabs[index]}</button>;
      })}
      {canManage && <button type="button" aria-pressed={tab==="push"} onClick={()=>setTab("push")}
        className={"btn btn--sm inline-flex items-center gap-2 " + (tab==="push"?"btn--primary":"btn--ghost")}>
        <Bell size={16} aria-hidden="true"/>SEMEL Client · Push</button>}
      <button type="button" aria-pressed={tab==="bulletin"} onClick={()=>setTab("bulletin")}
        className={"btn btn--sm inline-flex items-center gap-2 " + (tab==="bulletin"?"btn--primary":"btn--ghost")}>
        <Mail size={16} aria-hidden="true"/>{locale === "en" ? "Stock bulletin" : "Bulletin de stock"}</button>
      <button type="button" aria-pressed={tab==="greetings"} onClick={()=>setTab("greetings")}
        className={"btn btn--sm inline-flex items-center gap-2 " + (tab==="greetings"?"btn--primary":"btn--ghost")}>
        <Mail size={16} aria-hidden="true"/>{greetingsTab[locale]}</button>
    </nav>
    {tab==="push" && canManage && <PushCenter/>}
    {tab==="bulletin" && <StockBulletinPanel/>}
    {tab==="greetings" && <AdminGreetingsCampaign/>}
    {data.isError && <p role="alert" className="mb-3 text-sm text-amber-200">{c.errors.unavailable}</p>}
    {data.data && !canManage && <p className="mb-3 text-sm text-paper/70">{c.role}</p>}
    {tab==="models" && <section className={panel}>
      {selections}
      <div className="my-4 rounded-md border border-paper/15 p-4" dir="auto">
        <p className="text-sm"><strong>{c.subject} :</strong> {template.subject}</p>
        <p className="mt-2">{template.body}</p>
      </div>
      <button type="button" className={button} disabled={!canManage || sim.isPending} onClick={()=>sim.mutate(pick)}>{c.simulation}</button>
      {sim.isSuccess && <p role="status" className="mt-2 text-sm text-paper/80">{c.simulated}</p>}
      {showError(sim.error)}
    </section>}
    {tab==="procedures" && <section className={panel}>
      <ol className="list-decimal space-y-2 ps-5">{c.guide.map(text=><li key={text}>{text}</li>)}</ol>
      <p className="mt-4 text-sm text-paper/70">{c.manual}</p>
      <CommunicationProcessPreview locale={locale} />
    </section>}
    {tab==="plans" && <section className={panel}>
      <p className="mb-4 text-sm text-paper/75">{c.manual}</p>
      <div className="mb-4 rounded-md border border-paper/15 p-3 text-sm">
        <p><strong>{schedulerTitle}</strong> · {schedulerAvailable ? schedulerEnabled ? active : inactive : notAvailable}</p>
        <p className="my-2 text-paper/75">{limits}</p>
        {canManage && schedulerAvailable && <button type="button" className={quiet} disabled={saveScheduler.isPending}
          onClick={()=>{if(schedulerEnabled || window.confirm(approveScheduler))
            saveScheduler.mutate({enabled:!schedulerEnabled,confirmNoSend:true});}}>
          {schedulerEnabled?disable:enable}
        </button>}
        {showError(saveScheduler.error)}
      </div>
      <form className="space-y-3" onSubmit={schedule}>
        {(schedulerEnabled || automatic) && canManage && <label className="flex items-center gap-2">
          <input type="checkbox" checked={automatic} onChange={e=>setAutomatic(e.target.checked)}/>{autoPlanLabel}</label>}
        {!automatic && selections}
        <label className="block max-w-xs">{c.date}
          <input type="datetime-local" className={inputClass} required value={date} onChange={e=>setDate(e.target.value)}/></label>
        <button type="submit" className={button} disabled={!canManage || !date || plan.isPending || automaticPlan.isPending || (automatic && !schedulerEnabled)}>{automatic?autoPlanLabel:c.add}</button>
        {localDateError && <p role="alert" className="text-sm text-amber-200">{c.errors.date}</p>}
        {showError(plan.error)}
        {showError(automaticPlan.error)}
      </form>
      {showError(setState.error)}
      <ul className="mt-4 space-y-2">
        {data.data?.plans.map(entry=>{
          const status = entry.status==="pending" && Date.parse(entry.dueAt) < Date.now() ? "overdue" : entry.status;
          return <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-paper/15 p-3">
            <div><strong>{entry.mode==="transport"?autoPlanTitle:getCommunicationTemplate(locale, entry.model).subject}</strong>
              <p className="text-sm text-paper/70">
                {entry.mode==="transport"?entry.dueAt.slice(0,16).replace("T"," ")+" UTC":formatDate(entry.dueAt)+" · "+c[entry.channel]}
                {" · "}{status==="running"?running:status==="probeComplete"?probeComplete:status==="probeInterrupted"?probeInterrupted:c[status]}
              </p></div>
            {entry.status==="pending" && canManage && <div className="flex flex-wrap gap-2">
              {entry.mode!=="transport" && <button type="button" className={quiet} disabled={setState.isPending} onClick={()=>setState.mutate({id:entry.id,status:"done"})}>{c.close}</button>}
              <button type="button" className={quiet} disabled={setState.isPending} onClick={()=>{if(window.confirm(c.confirm))setState.mutate({id:entry.id,status:"cancelled"});}}>{c.cancel}</button>
            </div>}
          </li>;
        })}
        {data.data?.plans.length===0 && <li className="text-sm text-paper/70">{c.noPlans}</li>}
      </ul>
    </section>}
    {tab==="tests" && <section className={panel}>
      <p className="mb-4 text-sm text-paper/75">{c.separation}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={!canManage || probe.isPending} onClick={()=>probe.mutate()}>{c.probe}</button>
        <button type="button" className={quiet} onClick={()=>void testDemo()}><Bell size={16} aria-hidden="true"/>{c.demo}</button>
      </div>
      <div role="status">
        {demo && <p className="mt-3 rounded-md border border-paper/15 p-3">{demo==="ready"?c.demoReady:c.demoSilent}</p>}
        {probe.data && <ul className="mt-3 space-y-2 text-sm">
          {(["mailBridge","smtp","imaps","notification"] as const).map((key,i)=>
            <li key={key}>{c.transport[i]} : <strong>{c.result[probe.data.results[key]]}</strong></li>)}
        </ul>}
      </div>
      {showError(probe.error)}
      <AdminWebNotificationProof />
    </section>}
    {tab==="history" && <section className={panel}>
      <ul className="space-y-2 text-sm">
        {data.data?.history.map(row=><li key={row.id} className="rounded-md border border-paper/15 p-3">
          <time dateTime={new Date(row.date).toISOString()}>{formatDate(row.date)}</time> · <strong>{row.entry.kind==="schedulerSwitch"?eventSwitch+" · "+(row.entry.enabled?active:inactive)
            :row.entry.kind==="probePlanned"?eventPlanned+" · "+row.entry.dueAt.slice(0,16).replace("T"," ")+" UTC"
            :row.entry.kind==="probeClaimed"?eventClaimed
            :row.entry.kind==="probeFinished"?eventFinished+(row.entry.results?"":" · "+probeInterrupted)
            :c.event[row.entry.kind]}</strong>
          {"model" in row.entry && <> · {getCommunicationTemplate(locale,row.entry.model).subject} · {c[row.entry.channel]}</>}
          {row.entry.kind==="planUpdated" && <> · {c[row.entry.status]}</>}
          {(row.entry.kind==="transportChecked" || row.entry.kind==="probeFinished" && row.entry.results) && <ul className="mt-1 text-paper/70">
            {(["mailBridge","smtp","imaps","notification"] as const).map((key,i)=>{
              const entry = row.entry;
              return (entry.kind==="transportChecked" || entry.kind==="probeFinished") && entry.results && <li key={key}>{c.transport[i]} : {c.result[entry.results[key]]}</li>;
            })}
          </ul>}
        </li>)}
        {data.data?.history.length===0 && <li>{c.noHistory}</li>}
      </ul>
      <h3 className="mt-6 mb-2 font-display text-lg">{c.sendsTitle}</h3>
      <ul className="space-y-2 text-sm">
        {data.data?.sends?.map(row=>{
          const label = row.action==="mailbox.send" ? c.sendActions.mailbox
            : row.action==="quote.send" ? c.sendActions.quoteSend
            : row.action==="quote.reply" ? c.sendActions.quoteReply : c.sendActions.quoteProforma;
          return <li key={row.id} className="rounded-md border border-paper/15 p-3">
            <time dateTime={new Date(row.date).toISOString()}>{formatDate(row.date)}</time>
            {" · "}<strong>{label}</strong>
            {row.actorEmail && <> · <span dir="ltr">{row.actorEmail}</span></>}
            {row.recipient && <> · <span dir="auto">{row.recipient}</span></>}
            {row.ok !== null && row.ok !== undefined && <> · {row.ok ? c.sentOk : c.sentNo}</>}
          </li>;
        })}
        {(!data.data?.sends || data.data.sends.length===0) && <li>{c.noSends}</li>}
      </ul>
    </section>}
  </CommunicationFrame>;
}
