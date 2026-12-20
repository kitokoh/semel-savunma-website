import { useEffect, useState } from "react";
import { Download } from "lucide-react";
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

const field = "input w-full border-paper/20 bg-ink text-paper";
const button = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const perPage = 25;

export function MailboxContacts({ enabled }: { enabled: boolean }) {
  const { locale } = useI18n();
  const c = contactCopy[locale];
  const utils = trpc.useUtils();
  const [term, search] = useState("");
  const [query, setQuery] = useState("");
  const [state, setState] = useState<Filter>("active");
  const [offset, setOffset] = useState(0);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(()=>{setOffset(0);setQuery(term.trim())}, 240);
    return ()=>window.clearTimeout(timer);
  }, [term]);
  const filter = {q:query,state};
  const list = trpc.mailbox.contactsList.useQuery({...filter,offset}, {enabled, retry:false, gcTime:0, refetchInterval:60000});
  const update = trpc.mailbox.contactsUpdate.useMutation({retry:false, gcTime:0, onSuccess:()=>{
    setMsg(c.saved); void utils.mailbox.contactsList.invalidate();
  }});
  const download = trpc.mailbox.contactsExport.useMutation({retry:false, gcTime:0, onSuccess:result=>{
    if ("too_many" in result) {setMsg(c.limit); return}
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
  return <section className="min-w-0 rounded-xl border border-paper/15 bg-steel p-4 text-paper sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="font-display text-xl">{c.title}</h3>
        <p className="mt-1 max-w-prose text-sm text-paper/75">{c.description}</p>
      </div>
      <button type="button" className={button} disabled={!enabled || download.isPending || term.trim()!==query}
        onClick={()=>{setMsg("");download.mutate(filter)}}><Download size={16}/>{c.download}</button>
    </header>
    <div className="my-4 grid gap-3 sm:grid-cols-2">
      <label className="block text-sm">{c.search}
        <input dir="ltr" type="search" className={field+" mt-1"} maxLength={180} value={term} onChange={e=>search(e.target.value)}/>
      </label>
      <label className="block text-sm">{c.filter}
        <select className={field+" mt-1"} value={state} onChange={e=>{setState(e.target.value as Filter);setOffset(0)}}>
          {(["active","all",...states] as const).map(key=><option key={key} value={key}>{c[key]}</option>)}
        </select>
      </label>
    </div>
    {msg && <p role="status" className="my-2 text-sm">{msg}</p>}
    {list.isLoading && <p role="status">{c.loading}</p>}
    {(list.error || update.error || download.error || !enabled) && <p role="alert" className="my-2 text-amber-200">{c.error}</p>}
    {list.data?.data.length===0 && <p className="text-paper/75">{c.empty}</p>}
    <ul className="divide-y divide-paper/15">
      {list.data?.data.map(row=><li className="py-3" key={row.email}>
        <form className="grid items-end gap-3 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_auto]" onSubmit={e=>{
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          setMsg("");
          update.mutate({email:row.email,status:form.get("status") as State,category:form.get("category") as Category});
        }}>
          <div className="min-w-0 space-y-1">
            <p className="break-all text-start font-semibold" dir="ltr">{row.email}</p>
            {row.received!==null && <span className="me-2 inline-block text-xs text-amber-100">{c.received}</span>}
            {row.sent!==null && <span className="inline-block text-xs text-paper/70">{c.sent}</span>}
          </div>
          <label className="block text-sm">{c.status}
            <select key={row.status} name="status" className={field+" mt-1"} defaultValue={row.status}>
              {states.map(key=><option key={key} value={key}>{c[key]}</option>)}
            </select>
          </label>
          <label className="block text-sm">{c.category}
            <select key={row.category} name="category" className={field+" mt-1"} defaultValue={row.category}>
              {categories.map(key=><option key={key} value={key}>{c[key]}</option>)}
            </select>
          </label>
          <button type="submit" className={button} disabled={update.isPending}>{c.save}</button>
        </form>
      </li>)}
    </ul>
    {(offset>0 || list.data?.has_more) && <div className="mt-3 flex justify-between gap-3">
      <button type="button" className={button} disabled={offset===0 || list.isFetching}
        onClick={()=>setOffset(n=>n-perPage)}>{c.prev}</button>
      <button type="button" className={button} disabled={!list.data?.has_more || list.isFetching}
        onClick={()=>setOffset(n=>n+perPage)}>{c.next}</button>
    </div>}
  </section>;
}
