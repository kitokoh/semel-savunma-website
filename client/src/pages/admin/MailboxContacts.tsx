import { useEffect, useState } from "react";
import { ChevronDown, Download, FileUp, RefreshCw, RotateCcw, Search, Undo2 } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";

const states = ["new","reviewed","archived"] as const;
const categories = ["general","administrative","team","other"] as const;
type State = typeof states[number];
type Category = typeof categories[number];
type Filter = "active" | "all" | State;

export const contactCopy = {
  fr: {
    title: "Contacts", description: "Les adresses sont ajoutées depuis les boîtes Info et Contact, sans inscription à une liste d’envoi. Un expéditeur reçu n’est pas vérifié.",
    search: "Rechercher une adresse", filter: "Filtrer par statut", active: "Contacts actifs", all: "Tous", status: "Statut", category: "Catégorie",
    new: "À qualifier", reviewed: "Qualifié par l’équipe", archived: "Archivé", general: "Général", administrative: "Administratif", team: "Équipe", other: "Autre",
    received: "Expéditeur observé, non vérifié", sent: "Destinataire d’un envoi", download: "Télécharger le CSV", limit: "Plus de 5 000 contacts. Affine le filtre avant d’exporter.",
    save: "Enregistrer", saved: "Contact mis à jour.", loading: "Chargement…", empty: "Aucun contact.", prev: "Précédent", next: "Suivant", error: "Le carnet de contacts du VDS est indisponible."
  },
  en: {
    title: "Contacts", description: "Addresses from the Info and Contact mailboxes are added without subscribing anyone to a mailing list. Incoming senders are not verified.",
    search: "Search addresses", filter: "Filter by status", active: "Active contacts", all: "All", status: "Status", category: "Category",
    new: "Needs review", reviewed: "Reviewed by the team", archived: "Archived", general: "General", administrative: "Administrative", team: "Team", other: "Other",
    received: "Observed sender, unverified", sent: "Outgoing recipient", download: "Download CSV", limit: "More than 5,000 contacts. Narrow the filter before exporting.",
    save: "Save", saved: "Contact updated.", loading: "Loading…", empty: "No contacts.", prev: "Previous", next: "Next", error: "The VDS address book is unavailable."
  },
  tr: {
    title: "Kişiler", description: "Info ve Contact posta kutularındaki adresler, posta listesine abone edilmeden eklenir. Gelen posta gönderenleri doğrulanmaz.",
    search: "Adres ara", filter: "Duruma göre filtrele", active: "Aktif kişiler", all: "Tümü", status: "Durum", category: "Kategori",
    new: "İncelenecek", reviewed: "Ekip tarafından incelendi", archived: "Arşivlendi", general: "Genel", administrative: "İdari", team: "Ekip", other: "Diğer",
    received: "Gözlemlenen gönderen, doğrulanmadı", sent: "Giden posta alıcısı", download: "CSV indir", limit: "5.000’den fazla kişi var. Dışa aktarmadan önce filtreyi daraltın.",
    save: "Kaydet", saved: "Kişi güncellendi.", loading: "Yükleniyor…", empty: "Kişi yok.", prev: "Önceki", next: "Sonraki", error: "VDS adres defteri kullanılamıyor."
  },
  ar: {
    title: "جهات الاتصال", description: "تُضاف عناوين صندوقَي Info وContact دون اشتراك في أي قائمة بريدية. لا يتم التحقق من مرسلي الرسائل الواردة.",
    search: "البحث عن عنوان", filter: "تصفية حسب الحالة", active: "جهات الاتصال النشطة", all: "الكل", status: "الحالة", category: "الفئة",
    new: "بانتظار المراجعة", reviewed: "راجعها الفريق", archived: "مؤرشف", general: "عام", administrative: "إداري", team: "الفريق", other: "أخرى",
    received: "مرسل ملاحظ، غير متحقق منه", sent: "مستلم رسالة صادرة", download: "تنزيل CSV", limit: "أكثر من 5000 جهة اتصال. ضيّق التصفية قبل التصدير.",
    save: "حفظ", saved: "تم تحديث جهة الاتصال.", loading: "جارٍ التحميل…", empty: "لا توجد جهات اتصال.", prev: "السابق", next: "التالي", error: "دفتر عناوين الخادم غير متاح."
  },
  ru: {
    title: "Контакты", description: "Адреса из ящиков Info и Contact добавляются без подписки на рассылку. Отправители входящих писем не проверяются.",
    search: "Поиск адреса", filter: "Фильтр по статусу", active: "Активные контакты", all: "Все", status: "Статус", category: "Категория",
    new: "На проверку", reviewed: "Рассмотрено командой", archived: "В архиве", general: "Общее", administrative: "Административное", team: "Команда", other: "Другое",
    received: "Отправитель полученного письма, не проверен", sent: "Получатель исходящего письма", download: "Скачать CSV", limit: "Более 5 000 контактов. Уточните фильтр перед экспортом.",
    save: "Сохранить", saved: "Контакт обновлён.", loading: "Загрузка…", empty: "Нет контактов.", prev: "Назад", next: "Далее", error: "Адресная книга VDS недоступна."
  },
  uk: {
    title: "Контакти", description: "Адреси зі скриньок Info і Contact додаються без підписки на розсилку. Відправники вхідної пошти не перевіряються.",
    search: "Пошук адреси", filter: "Фільтр за статусом", active: "Активні контакти", all: "Усі", status: "Статус", category: "Категорія",
    new: "Потребує перевірки", reviewed: "Розглянуто командою", archived: "В архіві", general: "Загальне", administrative: "Адміністративне", team: "Команда", other: "Інше",
    received: "Відправник вхідного листа, не перевірений", sent: "Одержувач вихідного листа", download: "Завантажити CSV", limit: "Понад 5 000 контактів. Уточніть фільтр перед експортом.",
    save: "Зберегти", saved: "Контакт оновлено.", loading: "Завантаження…", empty: "Немає контактів.", prev: "Назад", next: "Далі", error: "Адресна книга VDS недоступна."
  },
} as const;

const detailsCopy = {
  fr: {
    firstSeen:"Premier échange", lastReceived:"Dernier message reçu", lastSent:"Dernier envoi",
    reset:"Effacer les filtres", refresh:"Réessayer", refreshList:"Actualiser", anyCategory:"Toutes les catégories",
    results:"Contacts affichés", noMatch:"Aucun contact ne correspond à ces filtres.", verify:"Vérification de la connexion…",
    waiting:"Mise à jour de la liste…", notConfigured:"La passerelle de messagerie du VDS n’est pas configurée.",
    bridgeDown:"La passerelle de messagerie du VDS ne répond pas.", bridgeOld:"Le VDS n’exécute pas encore la version requise de la passerelle.",
    storeDown:"Le stockage des contacts du VDS n’est pas prêt.", accessDenied:"Reconnecte-toi avec un compte administrateur pour consulter les contacts.",
    readError:"Impossible de charger les contacts.", saveError:"Impossible d’enregistrer cette modification.", exportError:"Impossible de télécharger le CSV.",
  },
  en: {
    firstSeen:"First seen", lastReceived:"Last received", lastSent:"Last sent",
    reset:"Clear filters", refresh:"Retry", refreshList:"Refresh", anyCategory:"All categories",
    results:"Contacts shown", noMatch:"No contacts match these filters.", verify:"Checking the connection…",
    waiting:"Updating the list…", notConfigured:"The VDS mail bridge is not configured.",
    bridgeDown:"The VDS mail bridge is not responding.", bridgeOld:"The VDS is not yet running the required mail bridge version.",
    storeDown:"VDS contact storage is not ready.", accessDenied:"Sign in with an administrator account to view contacts.",
    readError:"Could not load contacts.", saveError:"Could not save this change.", exportError:"Could not download the CSV.",
  },
  tr: {
    firstSeen:"İlk iletişim", lastReceived:"Son alınan", lastSent:"Son gönderilen",
    reset:"Filtreleri temizle", refresh:"Tekrar dene", refreshList:"Yenile", anyCategory:"Tüm kategoriler",
    results:"Gösterilen kişiler", noMatch:"Bu filtrelere uygun kişi yok.", verify:"Bağlantı kontrol ediliyor…",
    waiting:"Liste güncelleniyor…", notConfigured:"VDS posta köprüsü yapılandırılmamış.",
    bridgeDown:"VDS posta köprüsü yanıt vermiyor.", bridgeOld:"VDS henüz gerekli posta köprüsü sürümünü çalıştırmıyor.",
    storeDown:"VDS kişi deposu hazır değil.", accessDenied:"Kişileri görüntülemek için yönetici hesabıyla oturum açın.",
    readError:"Kişiler yüklenemedi.", saveError:"Değişiklik kaydedilemedi.", exportError:"CSV indirilemedi.",
  },
  ar: {
    firstSeen:"أول تواصل", lastReceived:"آخر رسالة واردة", lastSent:"آخر رسالة صادرة",
    reset:"إزالة عوامل التصفية", refresh:"إعادة المحاولة", refreshList:"تحديث", anyCategory:"جميع الفئات",
    results:"جهات الاتصال المعروضة", noMatch:"لا توجد جهات اتصال تطابق عوامل التصفية.", verify:"جارٍ التحقق من الاتصال…",
    waiting:"جارٍ تحديث القائمة…", notConfigured:"خدمة البريد على الخادم غير مهيّأة.",
    bridgeDown:"خدمة البريد على الخادم لا تستجيب.", bridgeOld:"الخادم لا يستخدم بعد الإصدار المطلوب من خدمة البريد.",
    storeDown:"تخزين جهات الاتصال على الخادم غير جاهز.", accessDenied:"سجّل الدخول بحساب مشرف لعرض جهات الاتصال.",
    readError:"تعذّر تحميل جهات الاتصال.", saveError:"تعذّر حفظ التغيير.", exportError:"تعذّر تنزيل CSV.",
  },
  ru: {
    firstSeen:"Первое обращение", lastReceived:"Последнее входящее", lastSent:"Последнее исходящее",
    reset:"Сбросить фильтры", refresh:"Повторить", refreshList:"Обновить", anyCategory:"Все категории",
    results:"Показаны контакты", noMatch:"Нет контактов, соответствующих фильтрам.", verify:"Проверяем подключение…",
    waiting:"Обновляем список…", notConfigured:"Почтовый шлюз VDS не настроен.",
    bridgeDown:"Почтовый шлюз VDS не отвечает.", bridgeOld:"На VDS пока не установлена нужная версия почтового шлюза.",
    storeDown:"Хранилище контактов VDS не готово.", accessDenied:"Войдите с учётной записью администратора, чтобы посмотреть контакты.",
    readError:"Не удалось загрузить контакты.", saveError:"Не удалось сохранить изменение.", exportError:"Не удалось скачать CSV.",
  },
  uk: {
    firstSeen:"Перший контакт", lastReceived:"Останнє вхідне", lastSent:"Останнє вихідне",
    reset:"Скинути фільтри", refresh:"Повторити", refreshList:"Оновити", anyCategory:"Усі категорії",
    results:"Показано контакти", noMatch:"За цими фільтрами контактів немає.", verify:"Перевіряємо підключення…",
    waiting:"Оновлюємо список…", notConfigured:"Поштовий шлюз VDS не налаштований.",
    bridgeDown:"Поштовий шлюз VDS не відповідає.", bridgeOld:"На VDS ще не працює потрібна версія поштового шлюзу.",
    storeDown:"Сховище контактів VDS не готове.", accessDenied:"Увійдіть з обліковим записом адміністратора, щоб переглянути контакти.",
    readError:"Не вдалося завантажити контакти.", saveError:"Не вдалося зберегти зміну.", exportError:"Не вдалося завантажити CSV.",
  },
} as const;

const field = "input w-full border-paper/20 bg-ink text-paper";
const button = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const perPage = 25;

type Readiness = "ready" | "not_configured" | "bridge_unavailable" | "bridge_outdated" | "store_unavailable";
const readinessMessage = {
  not_configured: "notConfigured",
  bridge_unavailable: "bridgeDown",
  bridge_outdated: "bridgeOld",
  store_unavailable: "storeDown",
} as const;

export function contactsLoadingState(status: Readiness | undefined, probeFailed: boolean, listFailed: boolean) {
  if (probeFailed) return "probeError";
  if (!status) return "probing";
  if (status !== "ready") return readinessMessage[status];
  return listFailed ? "readError" : "ready";
}

export async function retryContacts(
  wasReady: boolean,
  probe: () => Promise<{ data?: Readiness; isError?: boolean }>,
  reload: () => Promise<unknown>,
) {
  const next = await probe();
  // After an unavailable bridge recovers, enabled flips and TanStack
  // starts the first list request itself. Refresh a list already enabled.
  if (wasReady && !next.isError && next.data === "ready") await reload();
}

const manualContactCopy = {
  fr:["Ajouter un contact","Adresse e-mail","Contact ajouté.","Ce contact existe déjà, sans modification.","Impossible d’ajouter le contact.","Aucun message ni inscription à une liste."],
  en:["Add a contact","Email address","Contact added.","This contact already exists and was not changed.","Unable to add contact.","No message or mailing-list subscription."],
  tr:["Kişi ekle","E-posta adresi","Kişi eklendi.","Kişi zaten var ve değiştirilmedi.","Kişi eklenemedi.","Mesaj veya posta listesi aboneliği yok."],
  ar:["إضافة جهة اتصال","عنوان البريد الإلكتروني","تمت إضافة جهة الاتصال.","جهة الاتصال موجودة ولم تتغير.","تعذرت إضافة جهة الاتصال.","لا رسالة ولا اشتراك في قائمة بريدية."],
  ru:["Добавить контакт","Электронная почта","Контакт добавлен.","Контакт уже существует и не изменён.","Не удалось добавить контакт.","Без отправки или подписки."],
  uk:["Додати контакт","Електронна пошта","Контакт додано.","Контакт уже існує й не змінено.","Не вдалося додати контакт.","Без надсилання або підписки."],
} as const;

const relationKeys = ["unknown","customer","prospect","supplier","carrier","administrative","replacement","automated"] as const;
type Relationship = typeof relationKeys[number];
const relationshipCopy = {
  fr: {label:"Relation",unknown:"À qualifier",customer:"Client confirmé",prospect:"Prospect",supplier:"Fournisseur",carrier:"Transporteur",administrative:"Administration",replacement:"Contact de remplacement",automated:"Automatique / non exploitable",source:"Source",sourceMail:"Boîte mail",sourceManual:"Ajout manuel",sourceImport:"Historique importé",lastSeen:"Dernier échange",receivedCount:"En-têtes reçus",sentCount:"En-têtes envoyés"},
  en: {label:"Relationship",unknown:"Needs review",customer:"Confirmed customer",prospect:"Prospect",supplier:"Supplier",carrier:"Carrier",administrative:"Administration",replacement:"Replacement contact",automated:"Automated / unusable",source:"Source",sourceMail:"Mailbox",sourceManual:"Manual entry",sourceImport:"Imported history",lastSeen:"Last exchange",receivedCount:"Received headers",sentCount:"Sent headers"},
  tr: {label:"İlişki",unknown:"İncelenecek",customer:"Doğrulanmış müşteri",prospect:"Potansiyel müşteri",supplier:"Tedarikçi",carrier:"Taşıyıcı",administrative:"Kamu kurumu",replacement:"Yedek kişi",automated:"Otomatik / kullanılamaz",source:"Kaynak",sourceMail:"Posta kutusu",sourceManual:"Elle eklendi",sourceImport:"İçe aktarılan geçmiş",lastSeen:"Son iletişim",receivedCount:"Alınan başlıklar",sentCount:"Gönderilen başlıklar"},
  ar: {label:"العلاقة",unknown:"بانتظار المراجعة",customer:"عميل مؤكد",prospect:"عميل محتمل",supplier:"مورد",carrier:"ناقل",administrative:"جهة إدارية",replacement:"جهة اتصال بديلة",automated:"آلي / غير صالح",source:"المصدر",sourceMail:"صندوق البريد",sourceManual:"إضافة يدوية",sourceImport:"سجل مستورد",lastSeen:"آخر تواصل",receivedCount:"رؤوس واردة",sentCount:"رؤوس صادرة"},
  ru: {label:"Связь",unknown:"На проверку",customer:"Подтверждённый клиент",prospect:"Потенциальный клиент",supplier:"Поставщик",carrier:"Перевозчик",administrative:"Администрация",replacement:"Замещающий контакт",automated:"Автоматический / непригодный",source:"Источник",sourceMail:"Почтовый ящик",sourceManual:"Добавлен вручную",sourceImport:"Импортированная история",lastSeen:"Последний обмен",receivedCount:"Входящие заголовки",sentCount:"Исходящие заголовки"},
  uk: {label:"Зв’язок",unknown:"Потребує перевірки",customer:"Підтверджений клієнт",prospect:"Потенційний клієнт",supplier:"Постачальник",carrier:"Перевізник",administrative:"Адміністрація",replacement:"Контакт на заміну",automated:"Автоматичний / непридатний",source:"Джерело",sourceMail:"Поштова скринька",sourceManual:"Додано вручну",sourceImport:"Імпортована історія",lastSeen:"Останній обмін",receivedCount:"Вхідні заголовки",sentCount:"Вихідні заголовки"},
} as const;

const importCopy = {
  fr:{title:"Importer un historique",hint:"CSV ou VCF · 2,5 Mo max · aperçu avant import",choose:"Choisir CSV/VCF",preview:"Prévisualiser",commit:"Importer les nouveaux contacts",batch:"Contacts nouveaux",existing:"Déjà présents, inchangés",invalid:"Adresses ignorées",duplicates:"Doublons regroupés",undo:"Annuler cet import",done:"Import terminé. Aucun envoi ni consentement marketing n’a été créé.",repeated:"Ce fichier a déjà été importé. Aucun nouveau contact ajouté.", undone:"Import annulé. Les contacts qualifiés ou modifiés ont été conservés.",error:"Fichier invalide ou import impossible.",confirm:"Importer les nouveaux contacts ? Aucun message ne sera envoyé."},
  en:{title:"Import history",hint:"CSV or VCF · 2.5 MB max · preview before import",choose:"Choose CSV/VCF",preview:"Preview",commit:"Import new contacts",batch:"New contacts",existing:"Already present, unchanged",invalid:"Addresses skipped",duplicates:"Duplicates grouped",undo:"Undo this import",done:"Import complete. No email was sent and no marketing consent was created.",repeated:"File already imported. No new contacts added.", undone:"Import undone. Qualified or changed contacts were preserved.",error:"Invalid file or import failed.",confirm:"Import the new contacts? No message will be sent."},
  tr:{title:"Geçmişi içe aktar",hint:"CSV veya VCF · en fazla 2,5 MB · içe aktarmadan önce önizleme",choose:"CSV/VCF seç",preview:"Önizle",commit:"Yeni kişileri içe aktar",batch:"Yeni kişiler",existing:"Zaten mevcut, değiştirilmedi",invalid:"Atlanan adresler",duplicates:"Birleştirilen tekrarlar",undo:"Bu içe aktarmayı geri al",done:"İçe aktarma tamamlandı. E-posta gönderilmedi ve pazarlama izni oluşturulmadı.",repeated:"Bu dosya daha önce içe aktarıldı. Yeni kişi eklenmedi.", undone:"İçe aktarma geri alındı. İncelenen veya değiştirilen kişiler korundu.",error:"Dosya geçersiz veya içe aktarma başarısız.",confirm:"Yeni kişiler içe aktarılsın mı? Hiçbir mesaj gönderilmeyecek."},
  ar:{title:"استيراد السجل",hint:"CSV أو VCF · بحد أقصى 2.5 ميغابايت · معاينة قبل الاستيراد",choose:"اختيار CSV/VCF",preview:"معاينة",commit:"استيراد جهات الاتصال الجديدة",batch:"جهات اتصال جديدة",existing:"موجودة مسبقًا دون تغيير",invalid:"عناوين تم تجاهلها",duplicates:"تكرارات تم دمجها",undo:"التراجع عن هذا الاستيراد",done:"اكتمل الاستيراد. لم يُرسل بريد ولم تُنشأ موافقة تسويقية.",repeated:"سبق استيراد الملف. لم تتم إضافة جهات اتصال جديدة.", undone:"تم التراجع. حُفظت جهات الاتصال التي تمت مراجعتها أو تعديلها.",error:"الملف غير صالح أو تعذر الاستيراد.",confirm:"هل تريد استيراد جهات الاتصال الجديدة؟ لن يتم إرسال أي رسالة."},
  ru:{title:"Импорт истории",hint:"CSV или VCF · до 2,5 МБ · предварительный просмотр",choose:"Выбрать CSV/VCF",preview:"Просмотр",commit:"Импортировать новые контакты",batch:"Новые контакты",existing:"Уже есть, без изменений",invalid:"Пропущенные адреса",duplicates:"Объединённые дубликаты",undo:"Отменить импорт",done:"Импорт завершён. Письма не отправлялись, согласие на рассылку не создавалось.",repeated:"Файл уже импортирован. Новые контакты не добавлены.", undone:"Импорт отменён. Проверенные или изменённые контакты сохранены.",error:"Файл недопустим или импорт не выполнен.",confirm:"Импортировать новые контакты? Сообщения отправляться не будут."},
  uk:{title:"Імпорт історії",hint:"CSV або VCF · до 2,5 МБ · попередній перегляд",choose:"Вибрати CSV/VCF",preview:"Переглянути",commit:"Імпортувати нові контакти",batch:"Нові контакти",existing:"Уже є, без змін",invalid:"Пропущені адреси",duplicates:"Об’єднані дублікати",undo:"Скасувати імпорт",done:"Імпорт завершено. Листи не надсилалися, згоду на розсилку не створено.",repeated:"Файл уже імпортовано. Нових контактів не додано.", undone:"Імпорт скасовано. Перевірені або змінені контакти збережено.",error:"Файл недійсний або імпорт не виконано.",confirm:"Імпортувати нові контакти? Повідомлення не надсилатимуться."},
} as const;

export function MailboxContacts() {
  const [profileEmail,setProfileEmail]=useState("");
  const { locale } = useI18n();
  const c = contactCopy[locale];
  const d = detailsCopy[locale];
  const utils = trpc.useUtils();
  const [term, search] = useState("");
  const [query, setQuery] = useState("");
  const [state, setState] = useState<Filter>("active");
  const [category, setCategory] = useState<Category | "">("");
  const [offset, setOffset] = useState(0);
  const [msg, setMsg] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [importSource, setImportSource] = useState<{name:string;content:string} | null>(null);
  const [importMessage, setImportMessage] = useState("");
  const [importBatch, setImportBatch] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{new:number;existing:number;invalid?:number;duplicates?:number} | null>(null);
  const [addLabel,emailLabel,added,duplicate,addError,noSend] = manualContactCopy[locale];
  const rel = relationshipCopy[locale];
  const imp = importCopy[locale];
  useEffect(() => {
    const timer = window.setTimeout(()=>{setOffset(0);setQuery(term.trim())}, 240);
    return ()=>window.clearTimeout(timer);
  }, [term]);
  const availability = trpc.mailbox.contactsAvailability.useQuery(undefined, {
    retry:false, gcTime:0, staleTime:15_000, refetchInterval:30_000,
  });
  const ready = availability.data === "ready" && !availability.isError;
  const filter = {q:query,state,category:category || undefined};
  const list = trpc.mailbox.contactsList.useQuery({...filter,offset}, {
    enabled:ready, retry:false, gcTime:0, refetchInterval:60000,
  });
  const code = availability.error?.data?.code ?? list.error?.data?.code;
  const stateOfContacts = code === "UNAUTHORIZED" || code === "FORBIDDEN"
    ? "accessDenied" : contactsLoadingState(availability.data, availability.isError, list.isError);
  const rows = list.data?.data ?? [];
  const settled = term.trim() === query;
  const hasFilters = !!term || state !== "active" || !!category;
  const current = stateOfContacts === "ready" && settled && list.isSuccess;
  const add = trpc.mailbox.contactsCreate.useMutation({retry:false,gcTime:0,onSuccess:(result,variables)=>{
    setMsg(result.created ? added : duplicate);
    setNewEmail("");
    const email = variables.email.trim().toLowerCase();
    setOffset(0); setQuery(email); search(email); setState("all"); setCategory("");
    void utils.mailbox.contactsList.invalidate();
  }});
  const update = trpc.mailbox.contactsUpdate.useMutation({retry:false, gcTime:0, onSuccess:()=>{
    setMsg(c.saved); void utils.mailbox.contactsList.invalidate();
  }});
  const download = trpc.mailbox.contactsExport.useMutation({retry:false, gcTime:0, onSuccess:result=>{
    if ("too_many" in result) {setMsg(c.limit); download.reset(); return}
    const blob = new Blob(["\uFEFF",result.csv], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "semel-contacts.csv";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url), 1000);
    download.reset();
  }});
  const previewImport = trpc.mailbox.contactsImportPreview.useMutation({retry:false,gcTime:0,onError:()=>setImportMessage(imp.error)});
  const commitImport = trpc.mailbox.contactsImport.useMutation({retry:false,gcTime:0,onSuccess:result=>{
    setImportSource(null);
    previewImport.reset();
    setImportBatch(result.undone ? null : result.batch_id);
    setImportResult(result);
    setImportMessage(result.undone ? imp.undone : result.already_imported ? imp.repeated : imp.done);
    setOffset(0); setState("all"); setCategory(""); setQuery(""); search("");
    void utils.mailbox.contactsList.invalidate();
  },onError:()=>setImportMessage(imp.error)});
  const undoImport = trpc.mailbox.contactsImportUndo.useMutation({retry:false,gcTime:0,onSuccess:result=>{
    setImportMessage(`${imp.undone} (${result.removed} / ${result.kept})`); setImportBatch(null); setImportResult(null);
    void utils.mailbox.contactsList.invalidate();
  },onError:()=>setImportMessage(imp.error)});
  function clearFilters() {
    setOffset(0); search(""); setQuery(""); setState("active"); setCategory("");
    setMsg(""); update.reset(); download.reset();
  }
  async function refresh() {
    setMsg(""); update.reset(); download.reset();
    await retryContacts(ready, ()=>availability.refetch(), ()=>list.refetch());
  }
  const date = new Intl.DateTimeFormat(locale, {dateStyle:"medium",timeStyle:"short"});
  const showDate = (value:number|null) => value === null || !Number.isFinite(new Date(value).getTime()) ? "—" : date.format(value);
  const mailboxHistoryTitle = {
    fr: "Adresses issues des boîtes mail", en: "Addresses from mailboxes",
    tr: "Posta kutularındaki adresler", ar: "العناوين من صناديق البريد",
    ru: "Адреса из почтовых ящиков", uk: "Адреси з поштових скриньок",
  }[locale];
  return <><SharedDirectory/><details className="min-w-0 rounded-xl border border-paper/15 bg-steel text-paper">
    <summary className="cursor-pointer px-4 py-3 text-sm font-semibold sm:px-6">{mailboxHistoryTitle}</summary>
    <section className="min-w-0 border-t border-paper/15 p-4 sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="font-display text-xl">{c.title}</h3>
        <p className="mt-1 max-w-prose text-sm text-paper/75">{c.description}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} disabled={availability.isFetching || list.isFetching}
          onClick={()=>void refresh()}><RefreshCw size={16} aria-hidden="true"/>
          {stateOfContacts === "ready" || stateOfContacts === "probing" ? d.refreshList : d.refresh}</button>
        <button type="button" className={button} disabled={!current || !rows.length || download.isPending}
          onClick={()=>{setMsg("");download.mutate(filter)}}><Download size={16} aria-hidden="true"/>{c.download}</button>
      </div>
    </header>
    <form className="my-4 flex flex-wrap items-end gap-2" onSubmit={e=>{
      e.preventDefault();
      if (!ready || add.isPending) return;
      setMsg(""); add.mutate({email:newEmail.trim()});
    }}>
      <label className="block text-sm">{emailLabel}
        <input dir="ltr" type="email" required autoComplete="off" className={field+" mt-1"} maxLength={254}
          value={newEmail} disabled={!ready || add.isPending} onChange={e=>{setNewEmail(e.target.value); add.reset();}}/>
      </label>
      <button type="submit" className={button} disabled={!ready || !newEmail.trim() || add.isPending}>{addLabel}</button>
      <p className="basis-full text-xs text-paper/70">{noSend}</p>
      {add.isError && <p role="alert">{addError}</p>}
    </form>
    <section className="my-4 rounded-lg border border-paper/15 bg-ink/35 p-3 sm:p-4" aria-labelledby="contact-history-import-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h4 id="contact-history-import-title" className="text-sm font-semibold">{imp.title}</h4>
          <p className="mt-1 text-xs text-paper/70">{imp.hint}</p></div>
        <label className={button+" cursor-pointer"}>
          <FileUp size={15} aria-hidden="true"/>{imp.choose}
          <input className="sr-only" type="file" accept=".csv,.vcf,text/csv,text/vcard" disabled={!ready || previewImport.isPending || commitImport.isPending}
            onChange={async e=>{
              const file=e.currentTarget.files?.[0]; e.currentTarget.value="";
              setImportSource(null); setImportBatch(null); setImportResult(null); setImportMessage(""); previewImport.reset();
              if (!file) return;
              if (file.size>2_500_000 || !/\.(csv|vcf)$/i.test(file.name)) {setImportMessage(imp.error);return}
              try { setImportSource({name:file.name,content:await file.text()}); }
              catch { setImportMessage(imp.error); }
            }}/>
        </label>
      </div>
      {importSource && <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="max-w-full truncate text-xs text-paper/75" dir="auto">{importSource.name}</span>
        <button type="button" className={button} disabled={!ready || previewImport.isPending || commitImport.isPending}
          onClick={()=>{setImportMessage("");previewImport.mutate(importSource)}}>{imp.preview}</button>
      </div>}
      {previewImport.data && importSource && <div className="mt-3 rounded-md border border-paper/10 p-3">
        <dl className="grid gap-2 text-xs sm:grid-cols-4">
          <div><dt className="text-paper/60">{imp.batch}</dt><dd className="text-paper">{previewImport.data.new}</dd></div>
          <div><dt className="text-paper/60">{imp.existing}</dt><dd className="text-paper">{previewImport.data.existing}</dd></div>
          <div><dt className="text-paper/60">{imp.invalid}</dt><dd className="text-paper">{previewImport.data.invalid}</dd></div>
          <div><dt className="text-paper/60">{imp.duplicates}</dt><dd className="text-paper">{previewImport.data.duplicates}</dd></div>
        </dl>
        {previewImport.data.rows.length>0 && <ul className="mt-3 grid gap-1 text-xs sm:grid-cols-2" aria-label={imp.title}>
          {previewImport.data.rows.slice(0,8).map(row=><li key={row.email} className="truncate" dir="ltr">{row.existing ? "✓ " : "+ "}{row.email}</li>)}
        </ul>}
        <p className="mt-3 text-xs text-paper/70">{noSend}</p>
        <button type="button" className={button+" mt-3"} disabled={!ready || !importSource || previewImport.isPending || commitImport.isPending}
          onClick={()=>{if (window.confirm(imp.confirm)) {setImportMessage("");commitImport.mutate(importSource)}}}>
          <FileUp size={15} aria-hidden="true"/>{imp.commit}
        </button>
      </div>}
      {importResult && importBatch && <button type="button" className={button+" mt-3"} disabled={undoImport.isPending}
        onClick={()=>undoImport.mutate({batch_id:importBatch})}><Undo2 size={15} aria-hidden="true"/>{imp.undo}</button>}
      {importMessage && <p role="status" className="mt-2 text-xs text-paper/80">{importMessage}</p>}
      {(previewImport.isError || commitImport.isError || undoImport.isError) && <p role="alert" className="mt-2 text-xs text-amber-200">{imp.error}</p>}
    </section>
    <div className="my-4 grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
      <label className="block text-sm">
        <span className="flex items-center gap-1.5"><Search size={14} aria-hidden="true"/>{c.search}</span>
        <input dir="ltr" type="search" className={field+" mt-1"} maxLength={180} value={term}
          onChange={e=>{search(e.target.value);setMsg("")}}/>
      </label>
      <label className="block text-sm">{c.filter}
        <select className={field+" mt-1"} value={state} onChange={e=>{setState(e.target.value as Filter);setOffset(0);setMsg("")}}>
          {(["active","all",...states] as const).map(key=><option key={key} value={key}>{c[key]}</option>)}
        </select>
      </label>
      <label className="block text-sm">{c.category}
        <select className={field+" mt-1"} value={category}
          onChange={e=>{setCategory(e.target.value as Category | "");setOffset(0);setMsg("")}}>
          <option value="">{d.anyCategory}</option>
          {categories.map(key=><option key={key} value={key}>{c[key]}</option>)}
        </select>
      </label>
      {hasFilters && <button type="button" className={button+" justify-self-start"} onClick={clearFilters}>
        <RotateCcw size={15} aria-hidden="true"/>{d.reset}</button>}
    </div>
    {msg && <p role="status" className="my-2 text-sm">{msg}</p>}
    {(stateOfContacts === "probing" || (ready && list.isLoading)) && <p role="status">{stateOfContacts === "probing" ? d.verify : c.loading}</p>}
    {stateOfContacts !== "ready" && stateOfContacts !== "probing" &&
      <p role="alert" className="my-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
        {stateOfContacts === "probeError" ? c.error : d[stateOfContacts]}
      </p>}
    {update.isError && <p role="alert" className="my-2 text-amber-200">{d.saveError}</p>}
    {download.isError && <p role="alert" className="my-2 text-amber-200">{d.exportError}</p>}
    {current && !list.isFetching && rows.length===0 && <p className="text-paper/75">{hasFilters || offset > 0 ? d.noMatch : c.empty}</p>}
    {ready && (!settled || (rows.length>0 && list.isFetching)) && <p role="status" className="text-sm text-paper/70">{d.waiting}</p>}
    {rows.length>0 && <p className="mb-2 text-xs text-paper/70" aria-live="polite">{d.results} : {offset+1}–{offset+rows.length}</p>}
    <ul className="space-y-2" aria-busy={ready && list.isFetching}>
      {rows.map(row=><li className="rounded-lg border border-paper/15 bg-ink/60" key={row.email}>
        <details>
          <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 rounded-lg p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft [&::-webkit-details-marker]:hidden">
            <ChevronDown size={17} aria-hidden="true" className="shrink-0 text-brand-soft"/>
            <span className="min-w-0 flex-1 break-all text-start text-sm font-semibold" dir="ltr">{row.email}</span>
            <span className="rounded bg-paper/10 px-2 py-0.5 text-xs text-paper">{c[row.status]}</span>
            <span className="text-xs text-paper/75">{rel[row.relationship]}</span>
          </summary>
          <div className="space-y-3 border-t border-paper/15 p-3 sm:p-4">
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {row.received!==null && <span className="text-amber-100">{c.received}</span>}
              {row.sent!==null && <span className="text-paper/75">{c.sent}</span>}
            </div>
            <dl className="grid gap-2 text-sm sm:grid-cols-3">
              <div><dt className="text-xs text-paper/70">{d.firstSeen}</dt><dd>{showDate(row.first_seen)}</dd></div>
              <div><dt className="text-xs text-paper/70">{d.lastReceived}</dt><dd>{showDate(row.received)}</dd></div>
              <div><dt className="text-xs text-paper/70">{d.lastSent}</dt><dd>{showDate(row.sent)}</dd></div>
              {row.last_seen!==null && <div><dt className="text-xs text-paper/70">{rel.lastSeen}</dt><dd>{showDate(row.last_seen)}</dd></div>}
              {row.received_count!==null && <div><dt className="text-xs text-paper/70">{rel.receivedCount}</dt><dd>{row.received_count}</dd></div>}
              {row.sent_count!==null && <div><dt className="text-xs text-paper/70">{rel.sentCount}</dt><dd>{row.sent_count}</dd></div>}
              <div><dt className="text-xs text-paper/70">{rel.source}</dt><dd>{row.source === "history_import" ? rel.sourceImport : row.source === "manual" ? rel.sourceManual : rel.sourceMail}</dd></div>
            </dl>
            <button type="button" className={directoryButton} onClick={()=>setProfileEmail(profileEmail===row.email?"":row.email)}>{directoryText(locale).shared}</button>
            {profileEmail===row.email && <DirectoryEditor key={row.email} email={row.email} onSaved={()=>setMsg(c.saved)}/>}
            <form className="grid gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end" onSubmit={e=>{
              e.preventDefault();
              if (!current || update.isPending) return;
              const form = new FormData(e.currentTarget);
              setMsg("");
              update.mutate({email:row.email,status:form.get("status") as State,category:form.get("category") as Category,
                relationship:form.get("relationship") as Relationship});
            }}>
              <label className="block text-sm">{c.status}
                <select key={row.status} name="status" className={field+" mt-1"} defaultValue={row.status} disabled={!current || update.isPending}>
                  {states.map(key=><option key={key} value={key}>{c[key]}</option>)}
                </select>
              </label>
              <label className="block text-sm">{c.category}
                <select key={row.category} name="category" className={field+" mt-1"} defaultValue={row.category} disabled={!current || update.isPending}>
                  {categories.map(key=><option key={key} value={key}>{c[key]}</option>)}
                </select>
              </label>
              <label className="block text-sm">{rel.label}
                <select key={row.relationship} name="relationship" className={field+" mt-1"} defaultValue={row.relationship} disabled={!current || update.isPending}>
                  {relationKeys.map(key=><option key={key} value={key}>{rel[key]}</option>)}
                </select>
              </label>
              <button type="submit" className={button+" justify-self-start"} disabled={!current || update.isPending}>{c.save}</button>
            </form>
          </div>
        </details>
      </li>)}
    </ul>
    {(offset>0 || list.data?.has_more) && <div className="mt-3 flex justify-between gap-3">
      <button type="button" className={button} disabled={!ready || offset===0 || list.isFetching || !settled}
        onClick={()=>setOffset(n=>n-perPage)}>{c.prev}</button>
      <button type="button" className={button} disabled={!current || !list.data?.has_more || list.isFetching || offset>=100000}
        onClick={()=>setOffset(n=>n+perPage)}>{c.next}</button>
    </div>}
  </section></details></>;
}


const directoryKeys = ["title","hint","search","add","email","open","empty","next","prev","name","org","noOrg","orgName","customer","findCustomer","noCustomer","save","saved","error","phone","whatsapp","numbers","newOrg","editOrg","cancel","shared","optional"] as const;
const directoryTranslations = {
  fr: "Carnet partagé|Contacts des campagnes et fiches enrichies. Une fiche ne vaut pas inscription à une liste d’envoi.|Rechercher nom, entreprise ou e-mail|Ajouter une fiche|Adresse e-mail|Ouvrir|Aucun contact|Suivant|Précédent|Nom du contact|Entreprise|Aucune entreprise|Nom de l’entreprise|Compte client|Chercher un compte client|Aucun compte lié|Enregistrer|Fiche enregistrée.|Impossible d’enregistrer. Vérifiez les informations et réessayez.|Téléphones|WhatsApp|Un numéro par ligne|Nouvelle entreprise|Modifier l’entreprise|Annuler|Fiche partagée|Compte existant facultatif",
  en: "Shared directory|Campaign contacts and enriched records. A record does not subscribe anyone to a mailing list.|Search name, company or email|Add a record|Email address|Open|No contacts|Next|Previous|Contact name|Company|No company|Company name|Customer account|Search customer accounts|No linked account|Save|Record saved.|Could not save. Check the details and try again.|Phone numbers|WhatsApp|One number per line|New company|Edit company|Cancel|Shared record|Existing account optional",
  tr: "Ortak rehber|Kampanya kişileri ve ayrıntılı kayıtlar. Kayıt, posta listesi üyeliği oluşturmaz.|Ad, şirket veya e-posta ara|Kayıt ekle|E-posta adresi|Aç|Kişi yok|Sonraki|Önceki|Kişi adı|Şirket|Şirket yok|Şirket adı|Müşteri hesabı|Müşteri hesabı ara|Bağlı hesap yok|Kaydet|Kayıt kaydedildi.|Kaydedilemedi. Bilgileri kontrol edip tekrar deneyin.|Telefonlar|WhatsApp|Her satıra bir numara|Yeni şirket|Şirketi düzenle|Vazgeç|Ortak kayıt|Mevcut hesap isteğe bağlı",
  ar: "الدليل المشترك|جهات اتصال الحملات والسجلات المفصلة. لا يعني السجل الاشتراك في المراسلات.|ابحث بالاسم أو الشركة أو البريد|إضافة سجل|البريد الإلكتروني|فتح|لا توجد جهات اتصال|التالي|السابق|اسم جهة الاتصال|الشركة|دون شركة|اسم الشركة|حساب العميل|البحث عن حساب عميل|لا يوجد حساب مرتبط|حفظ|تم حفظ السجل.|تعذر الحفظ. تحقق من البيانات وحاول مجددًا.|أرقام الهاتف|واتساب|رقم واحد في كل سطر|شركة جديدة|تعديل الشركة|إلغاء|السجل المشترك|الحساب الحالي اختياري",
  ru: "Общий справочник|Контакты кампаний и подробные записи. Запись не означает подписку на рассылку.|Поиск по имени, компании или почте|Добавить запись|Электронная почта|Открыть|Нет контактов|Далее|Назад|Имя контакта|Компания|Без компании|Название компании|Аккаунт клиента|Найти аккаунт клиента|Нет связанного аккаунта|Сохранить|Запись сохранена.|Не удалось сохранить. Проверьте данные и повторите.|Телефоны|WhatsApp|Один номер в строке|Новая компания|Изменить компанию|Отмена|Общая запись|Аккаунт необязателен",
  uk: "Спільний довідник|Контакти кампаній і докладні записи. Запис не означає підписку на розсилку.|Пошук за ім’ям, компанією або поштою|Додати запис|Електронна адреса|Відкрити|Немає контактів|Далі|Назад|Ім’я контакту|Компанія|Без компанії|Назва компанії|Обліковий запис клієнта|Знайти обліковий запис|Немає зв’язаного запису|Зберегти|Запис збережено.|Не вдалося зберегти. Перевірте дані та спробуйте знову.|Телефони|WhatsApp|Один номер у рядку|Нова компанія|Змінити компанію|Скасувати|Спільний запис|Обліковий запис необов’язковий",
} as const;
function directoryText(locale:keyof typeof directoryTranslations) {
  return Object.fromEntries(directoryKeys.map((k,i)=>[k,directoryTranslations[locale].split("|")[i]])) as Record<typeof directoryKeys[number],string>;
}
type DirectoryRecord = {email:string; name:string|null; organizationId:string|null; organizationName:string|null; customerId:string|null; phones:string[]; whatsapps:string[]; companyHint:string|null};
type DirectoryOrg = {id:string;name:string;customerId:string|null};
const splitNumbers = (value:string) => [...new Set(value.split(/[\n;,]+/).map(x=>x.trim()).filter(Boolean))];
const directoryButton = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const directoryPrimary = "btn btn--sm btn--primary disabled:opacity-40";

function DirectoryOrganizationForm({initial,onDone,onCancel}:{initial:DirectoryOrg|null;onDone:(id:string)=>void;onCancel:()=>void}) {
  const {locale}=useI18n(), c=directoryText(locale), utils=trpc.useUtils();
  const [name,setName]=useState(initial?.name??""), [customer,setCustomer]=useState(initial?.customerId??"");
  const [term,setTerm]=useState(""), [query,setQuery]=useState("");
  useEffect(()=>{const timer=window.setTimeout(()=>setQuery(term.trim()),250);return ()=>window.clearTimeout(timer)},[term]);
  const customers=trpc.mailbox.directoryCustomers.useQuery({q:query},{retry:false});
  const save=trpc.mailbox.directoryOrganizationSave.useMutation({onSuccess:async result=>{
    await utils.mailbox.directoryOrganizations.invalidate(); onDone(result.id);
  }});
  return <form className="space-y-3 rounded-lg border border-paper/20 bg-steel p-4" onSubmit={e=>{
    e.preventDefault(); if(name.trim()) save.mutate({id:initial?.id??null,name:name.trim(),customerId:customer||null});
  }}>
    <h4 className="font-semibold">{initial?c.editOrg:c.newOrg}</h4>
    <label className="block text-sm">{c.orgName}<input className={field+" mt-1"} maxLength={200} required value={name} onChange={e=>setName(e.target.value)}/></label>
    <label className="block text-sm">{c.findCustomer}<input type="search" className={field+" mt-1"} value={term} onChange={e=>setTerm(e.target.value)}/></label>
    <label className="block text-sm">{c.optional}<select className={field+" mt-1"} value={customer} onChange={e=>setCustomer(e.target.value)}>
      <option value="">{c.noCustomer}</option>
      {customer && !customers.data?.some(x=>x.id===customer) && <option value={customer}>{customer}</option>}
      {(customers.data??[]).map(x=><option key={x.id} value={x.id}>{x.label}</option>)}
    </select></label>
    {save.isError && <p role="alert" className="text-sm text-amber-200">{c.error}</p>}
    <div className="flex gap-2"><button className={directoryPrimary} disabled={!name.trim()||save.isPending}>{c.save}</button>
      <button type="button" className={directoryButton} onClick={onCancel}>{c.cancel}</button></div>
  </form>;
}
function DirectoryForm({entry,onSaved}:{entry:DirectoryRecord;onSaved:()=>void}) {
  const {locale}=useI18n(), c=directoryText(locale), utils=trpc.useUtils();
  const [name,setName]=useState(entry.name??""),[org,setOrg]=useState(entry.organizationId??"");
  const [phones,setPhones]=useState(entry.phones.join("\n")),[whats,setWhats]=useState(entry.whatsapps.join("\n"));
  const [orgMode,setOrgMode]=useState<"new"|"edit"|null>(null);
  const orgs=trpc.mailbox.directoryOrganizations.useQuery(undefined,{retry:false});
  const currentOrg=orgs.data?.find(x=>x.id===org)??null;
  const save=trpc.mailbox.directorySave.useMutation({onSuccess:async()=>{
    await utils.mailbox.directoryList.invalidate(); await utils.mailbox.directoryGet.invalidate({email:entry.email}); onSaved();
  }});
  const valid=splitNumbers(phones).length<=10 && splitNumbers(whats).length<=10 &&
    [...splitNumbers(phones),...splitNumbers(whats)].every(n=>n.length<=50);
  return <div className="space-y-3">
    <form className="space-y-3" onSubmit={e=>{e.preventDefault();if(valid)save.mutate({
      email:entry.email,name:name.trim()||null,organizationId:org||null,phones:splitNumbers(phones),whatsapps:splitNumbers(whats),
    })}}>
      <p dir="ltr" className="break-all font-medium">{entry.email}</p>
      <label className="block text-sm">{c.name}<input className={field+" mt-1"} maxLength={160} value={name} onChange={e=>setName(e.target.value)}/></label>
      <label className="block text-sm">{c.org}<select className={field+" mt-1"} value={org} onChange={e=>{setOrg(e.target.value);setOrgMode(null)}}>
        <option value="">{c.noOrg}</option>{(orgs.data??[]).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
      </select></label>
      {entry.companyHint && !entry.organizationId && <p className="text-xs text-paper/70">{c.org} · {entry.companyHint}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={directoryButton} onClick={()=>setOrgMode("new")}>{c.newOrg}</button>
        {currentOrg && <button type="button" className={directoryButton} onClick={()=>setOrgMode("edit")}>{c.editOrg}</button>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {([ [c.phone,phones,setPhones], [c.whatsapp,whats,setWhats] ] as const).map(([label,value,set])=>
          <label key={label} className="block text-sm">{label}<textarea dir="ltr" className={field+" mt-1 min-h-20"} value={value}
            placeholder={c.numbers} maxLength={510} onChange={e=>set(e.target.value)}/></label>)}
      </div>
      {save.isError && <p role="alert" className="text-sm text-amber-200">{c.error}</p>}
      <button className={directoryPrimary} disabled={!valid||save.isPending}>{c.save}</button>
    </form>
    <DirectoryCampaignLink entry={entry}/>
    {orgMode && <DirectoryOrganizationForm key={orgMode+(currentOrg?.id??"")} initial={orgMode==="edit"?currentOrg:null}
      onCancel={()=>setOrgMode(null)} onDone={id=>{setOrg(id);setOrgMode(null)}}/>}
  </div>;
}

function DirectoryCampaignLink({entry}:{entry:DirectoryRecord}) {
  const {locale}=useI18n(), utils=trpc.useUtils();
  const c={
    fr:["Campagne","Ajouter à la campagne","Ajouté aux brouillons en attente.","Déjà présent dans la campagne.","Contact exclu de l’envoi.","Préparer les vœux"],
    en:["Campaign","Add to campaign","Added as pending.","Already in this campaign.","Contact excluded from sending.","Prepare greetings"],
    tr:["Kampanya","Kampanyaya ekle","Beklemeye alındı.","Kampanyada zaten var.","Gönderim dışında.","Kutlama hazırla"],
    ar:["الحملة","أضف إلى الحملة","أُضيف بانتظار المراجعة.","موجود في الحملة.","مستبعد من الإرسال.","إعداد التهاني"],
    ru:["Кампания","Добавить в кампанию","Добавлен в ожидание.","Уже в кампании.","Исключён из отправки.","Подготовить поздравления"],
    uk:["Кампанія","Додати до кампанії","Додано в очікування.","Уже в кампанії.","Виключено з надсилання.","Підготувати привітання"],
  }[locale];
  const [campaign,setCampaign]=useState(""),[notice,setNotice]=useState("");
  const campaigns=trpc.prospection.listCampaigns.useQuery(undefined,{retry:false});
  const add=trpc.prospection.importContacts.useMutation({onSuccess:async result=>{
    setNotice(result.blocked?c[4]:result.imported?c[2]:c[3]);
    await utils.prospection.listContacts.invalidate({campaignId:campaign});
  }});
  return <div className="space-y-2 rounded-lg border border-paper/15 p-3">
    <label className="block text-sm">{c[0]}<select className={field+" mt-1"} value={campaign} onChange={e=>{setCampaign(e.target.value);setNotice("")}}>
      <option value="">—</option>{(campaigns.data??[]).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
    </select></label>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={directoryButton} disabled={!campaign||add.isPending} onClick={()=>add.mutate({
        campaignId:campaign,rows:[{email:entry.email,ownerName:entry.organizationName??entry.companyHint??null}],
      })}>{c[1]}</button>
      {campaign && <a className={directoryButton} href={"/"+locale+"/admin/communication?tab=workflow&panel=greetings&list="+encodeURIComponent(campaign)}>{c[5]}</a>}
    </div>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {add.isError && <p role="alert" className="text-sm text-amber-200">{directoryText(locale).error}</p>}
  </div>;
}

function DirectoryEditor({email,onSaved}:{email:string;onSaved:()=>void}) {
  const {locale}=useI18n(), c=directoryText(locale);
  const detail=trpc.mailbox.directoryGet.useQuery({email},{retry:false,staleTime:0});
  if(detail.isError) return <p role="alert">{c.error} <button type="button" className={directoryButton} onClick={()=>void detail.refetch()}>{c.open}</button></p>;
  if(!detail.data) return <p role="status">…</p>;
  return <DirectoryForm key={email} entry={detail.data} onSaved={onSaved}/>;
}
function SharedDirectory() {
  const {locale}=useI18n(), c=directoryText(locale), utils=trpc.useUtils();
  const [term,setTerm]=useState(""),[query,setQuery]=useState(""),[offset,setOffset]=useState(0);
  const [email,setEmail]=useState(""),[selected,setSelected]=useState(""),[notice,setNotice]=useState("");
  useEffect(()=>{const timer=window.setTimeout(()=>{setQuery(term.trim());setOffset(0)},250);return ()=>window.clearTimeout(timer)},[term]);
  const list=trpc.mailbox.directoryList.useQuery({q:query,offset},{retry:false});
  return <section className="mb-5 space-y-4 rounded-xl border border-paper/20 bg-steel p-4 text-paper sm:p-6" aria-labelledby="shared-directory-title">
    <header><h3 id="shared-directory-title" className="font-display text-xl">{c.title}</h3><p className="mt-1 text-sm text-paper/75">{c.hint}</p></header>
    <form className="flex flex-wrap items-end gap-2" onSubmit={e=>{e.preventDefault();if(email.trim()){setSelected(email.trim().toLowerCase());setEmail("");setNotice("")}}}>
      <label className="min-w-0 flex-1 text-sm">{c.email}<input type="email" required dir="ltr" className={field+" mt-1"} value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <button className={directoryPrimary}>{c.add}</button>
    </form>
    <label className="block text-sm">{c.search}<input type="search" className={field+" mt-1"} value={term} maxLength={180} onChange={e=>setTerm(e.target.value)}/></label>
    {list.isError && <p role="alert">{c.error}</p>}
    {list.isLoading && <p role="status">…</p>}
    {list.data?.items.length===0 && <p className="text-sm text-paper/75">{c.empty}</p>}
    {selected && !(list.data?.items??[]).some(row=>row.email===selected) &&
      <div className="rounded-lg border border-paper/20 bg-ink/50 p-4">
        <DirectoryEditor key={selected} email={selected} onSaved={()=>{setNotice(c.saved);void utils.mailbox.directoryList.invalidate()}}/>
      </div>}
    <ul className="divide-y divide-paper/15">
      {(list.data?.items??[]).map(row=><li key={row.email} className="py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            {row.name && <p className="text-sm font-semibold">{row.name}</p>}
            <bdi className="break-all text-sm">{row.email}</bdi>
            {(row.organizationName||row.companyHint) && <p className="text-xs text-paper/70">{row.organizationName??row.companyHint}</p>}
          </div>
          <button type="button" className={directoryButton} aria-expanded={selected===row.email}
            onClick={()=>{setSelected(selected===row.email?"":row.email);setNotice("")}}>{selected===row.email?c.cancel:c.open}</button>
        </div>
        {selected===row.email && <div className="mt-3 rounded-lg border border-paper/20 bg-ink/50 p-4">
          <DirectoryEditor key={selected} email={selected} onSaved={()=>{setNotice(c.saved);void utils.mailbox.directoryList.invalidate()}}/>
        </div>}
      </li>)}
    </ul>
    {(offset>0||list.data?.hasMore) && <div className="flex justify-between">
      <button type="button" className={directoryButton} disabled={!offset} onClick={()=>setOffset(n=>Math.max(0,n-50))}>{c.prev}</button>
      <button type="button" className={directoryButton} disabled={!list.data?.hasMore} onClick={()=>setOffset(n=>n+50)}>{c.next}</button>
    </div>}
    {notice && <p role="status" className="text-sm text-paper/80">{notice}</p>}
  </section>;
}
