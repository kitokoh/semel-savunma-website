import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { inboundCaseKind, inboundCaseState, type InboundCase } from "@shared/admin-inbound-requests";

const COPY = {
  fr: {
    title: "Suivi interne", hint: "Ajoute un dossier pour une demande administrative. Aucun dossier n’est lié à une personne ou à un e-mail.",
    category: "Type de demande", choose: "Choisir un type", create: "Ajouter un dossier", filter: "Afficher par statut", all: "Tous",
    kinds: { accountAccess: "Accès au compte", siteSupport: "Aide avec le site", adminQuestion: "Question administrative" },
    states: { new: "Nouveau", inProgress: "En cours", done: "Terminé" },
    start: "Commencer le traitement", finish: "Marquer comme terminé", empty: "Aucun dossier dans cette vue.",
    loading: "Chargement des dossiers…", loadError: "Le suivi interne n’a pas pu être chargé.", retry: "Réessayer",
    conflict: "Le tableau a changé. Vérifie l’état actualisé avant de recommencer.",
    capacity: "La limite de 100 dossiers actifs est atteinte. Termine un dossier avant d’en ajouter un.",
    error: "Le changement n’a pas été enregistré.", history: "Historique limité à 100 dossiers. Si la liste est pleine, les dossiers terminés les plus anciens cèdent leur place aux nouveaux.",
    created: "Créé", updated: "Mis à jour",
  },
  en: {
    title: "Internal tracking", hint: "Add a case for an administrative question. Cases are not linked to a person or email.",
    category: "Request type", choose: "Choose a type", create: "Add a case", filter: "Filter by status", all: "All",
    kinds: { accountAccess: "Account access", siteSupport: "Website help", adminQuestion: "Administrative question" },
    states: { new: "New", inProgress: "In progress", done: "Done" },
    start: "Start working on this case", finish: "Mark as done", empty: "No cases in this view.",
    loading: "Loading cases…", loadError: "Could not load the internal board.", retry: "Try again",
    conflict: "The board changed. Check the updated status before trying again.",
    capacity: "The 100 active case limit was reached. Finish a case before adding a new one.",
    error: "The change was not saved.", history: "Up to 100 cases are kept. When full, the oldest completed cases make room for new ones.",
    created: "Created", updated: "Updated",
  },
  tr: {
    title: "İç takip", hint: "İdari bir talep için kayıt ekleyin. Kayıtlar kişilere veya e-postalara bağlanmaz.",
    category: "Talep türü", choose: "Tür seçin", create: "Kayıt ekle", filter: "Duruma göre filtrele", all: "Tümü",
    kinds: { accountAccess: "Hesap erişimi", siteSupport: "Site yardımı", adminQuestion: "İdari soru" },
    states: { new: "Yeni", inProgress: "İşleniyor", done: "Tamamlandı" },
    start: "İşlemeye başla", finish: "Tamamlandı olarak işaretle", empty: "Bu görünümde kayıt yok.",
    loading: "Kayıtlar yükleniyor…", loadError: "İç takip yüklenemedi.", retry: "Tekrar dene",
    conflict: "Pano değişti. Yeniden denemeden önce güncel durumu kontrol edin.",
    capacity: "100 etkin kayıt sınırı doldu. Yeni kayıt eklemeden önce bir kaydı tamamlayın.",
    error: "Değişiklik kaydedilmedi.", history: "En fazla 100 kayıt tutulur. Liste doluysa en eski tamamlanan kayıtların yerini yenileri alır.",
    created: "Oluşturuldu", updated: "Güncellendi",
  },
  ar: {
    title: "المتابعة الداخلية", hint: "أضف حالة لطلب إداري. لا تُربط الحالات بأشخاص أو برسائل بريد إلكتروني.",
    category: "نوع الطلب", choose: "اختر نوعًا", create: "إضافة حالة", filter: "تصفية حسب الحالة", all: "الكل",
    kinds: { accountAccess: "الوصول إلى الحساب", siteSupport: "المساعدة في الموقع", adminQuestion: "سؤال إداري" },
    states: { new: "جديد", inProgress: "قيد المعالجة", done: "مكتمل" },
    start: "بدء المعالجة", finish: "تحديد كمكتمل", empty: "لا توجد حالات في هذا العرض.",
    loading: "جارٍ تحميل الحالات…", loadError: "تعذّر تحميل المتابعة الداخلية.", retry: "حاول مجددًا",
    conflict: "تغيّرت القائمة. راجع الحالة المُحدَّثة قبل المحاولة مجددًا.",
    capacity: "بلغت الحد الأقصى وهو 100 حالة نشطة. أكمل حالة قبل الإضافة.",
    error: "لم يُحفظ التغيير.", history: "يُحتفظ بـ100 حالة كحد أقصى. عند امتلاء القائمة تحل الحالات الجديدة محل أقدم الحالات المكتملة.",
    created: "تاريخ الإنشاء", updated: "آخر تحديث",
  },
  ru: {
    title: "Внутренний учёт", hint: "Добавьте карточку для административного вопроса. Карточки не связаны с людьми или письмами.",
    category: "Тип запроса", choose: "Выберите тип", create: "Добавить карточку", filter: "Фильтр по статусу", all: "Все",
    kinds: { accountAccess: "Доступ к аккаунту", siteSupport: "Помощь с сайтом", adminQuestion: "Административный вопрос" },
    states: { new: "Новая", inProgress: "В работе", done: "Завершена" },
    start: "Начать обработку", finish: "Отметить завершённой", empty: "Нет карточек для этого фильтра.",
    loading: "Загрузка карточек…", loadError: "Не удалось загрузить список.", retry: "Повторить",
    conflict: "Список изменился. Проверьте обновлённый статус перед повторной попыткой.",
    capacity: "Достигнут лимит в 100 активных карточек. Завершите одну перед добавлением.",
    error: "Изменение не сохранено.", history: "В списке до 100 карточек. При заполнении новые заменяют самые старые завершённые.",
    created: "Создана", updated: "Обновлена",
  },
  uk: {
    title: "Внутрішній облік", hint: "Додайте картку для адміністративного запиту. Картки не пов’язані з людьми або листами.",
    category: "Тип запиту", choose: "Оберіть тип", create: "Додати картку", filter: "Фільтр за статусом", all: "Усі",
    kinds: { accountAccess: "Доступ до облікового запису", siteSupport: "Допомога із сайтом", adminQuestion: "Адміністративне питання" },
    states: { new: "Нова", inProgress: "В обробці", done: "Завершена" },
    start: "Почати обробку", finish: "Позначити завершеною", empty: "Для цього фільтра немає карток.",
    loading: "Завантаження карток…", loadError: "Не вдалося завантажити список.", retry: "Повторити",
    conflict: "Список змінився. Перевірте оновлений стан перед повторною спробою.",
    capacity: "Досягнуто ліміту в 100 активних карток. Завершіть одну перед додаванням.",
    error: "Зміну не збережено.", history: "Зберігаються до 100 карток. Коли список заповнено, нові замінюють найстаріші завершені.",
    created: "Створена", updated: "Оновлена",
  },
} as const;

const field = "input min-h-11 w-full rounded-lg border border-paper/20 bg-ink px-3 text-paper";
const button = "btn btn--ghost btn--sm min-h-11 justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft disabled:opacity-50";
const badge = {
  new: "border-sky-400/45 bg-sky-400/10 text-sky-200",
  inProgress: "border-amber-400/40 bg-amber-400/10 text-amber-200",
  done: "border-emerald-400/40 bg-emerald-400/10 text-emerald-200",
};

export default function InboundCaseBoard() {
  const { locale } = useI18n();
  const copy = COPY[locale];
  const utils = trpc.useUtils();
  const board = trpc.inboundRequests.list.useQuery(undefined, { retry: false });
  const create = trpc.inboundRequests.create.useMutation({ retry: false, gcTime: 0 });
  const advance = trpc.inboundRequests.advance.useMutation({ retry: false, gcTime: 0 });
  const [kind, setKind] = useState<InboundCase["kind"] | "">("");
  const [filter, setFilter] = useState<InboundCase["state"] | "all">("all");
  const busy = create.isPending || advance.isPending;
  const failure = create.error?.data?.code ?? advance.error?.data?.code;
  const cases = board.data?.cases ?? [];
  const display = cases.filter(item => filter === "all" || item.state === filter);
  const revision = board.data?.revision;
  const updated = (time: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(time));
  const refreshOnConflict = (error: typeof create.error) => {
    if (error?.data?.code === "CONFLICT" || error?.data?.code === "NOT_FOUND") void board.refetch();
  };

  return <section aria-labelledby="inbound-case-heading" className="space-y-4 rounded-xl border border-paper/20 bg-steel p-4 sm:p-5">
    <div className="space-y-1.5">
      <h2 id="inbound-case-heading" className="font-display text-xl font-semibold text-paper">{copy.title}</h2>
      <p className="max-w-2xl text-sm leading-relaxed text-paper/75">{copy.hint}</p>
    </div>
    {board.isPending && <p role="status" className="text-paper/75">{copy.loading}</p>}
    {board.isError ? <div className="flex flex-wrap items-center gap-3">
      <p role="alert" className="text-sm text-amber-200">{copy.loadError}</p>
      <button type="button" className={button} onClick={() => void board.refetch()}>{copy.retry}</button>
    </div> : board.data && <>
      <div className="flex flex-wrap gap-2" aria-live="polite">
        {inboundCaseState.options.map(state => <span key={state} className={"rounded-lg border px-2.5 py-1 text-xs font-semibold " + badge[state]}>
          {copy.states[state]} : {cases.filter(item => item.state === state).length}
        </span>)}
      </div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
          event.preventDefault();
          if (!kind || revision === undefined || busy) return;
          advance.reset();
          create.mutate({ kind, revision }, {
            onSuccess: value => { utils.inboundRequests.list.setData(undefined, value); setKind(""); setFilter("new"); },
            onError: refreshOnConflict,
          });
        }}>
          <label className="min-w-0 flex-1 text-sm text-paper">
            {copy.category}
            <select disabled={busy} value={kind} className={field} onChange={event => {
              const checked = inboundCaseKind.safeParse(event.currentTarget.value);
              setKind(checked.data ?? "");
              create.reset();
            }}>
              <option value="">{copy.choose}</option>
              {inboundCaseKind.options.map(type => <option key={type} value={type}>{copy.kinds[type]}</option>)}
            </select>
          </label>
          <button type="submit" className={button} disabled={!kind || busy}>{copy.create}</button>
        </form>
        <label className="text-sm text-paper">
          {copy.filter}
          <select value={filter} className={field} onChange={event => {
            const checked = inboundCaseState.safeParse(event.currentTarget.value);
            setFilter(checked.data ?? "all");
          }}>
            <option value="all">{copy.all}</option>
            {inboundCaseState.options.map(state => <option key={state} value={state}>{copy.states[state]}</option>)}
          </select>
        </label>
      </div>
      {failure && <p role="alert" className="text-sm text-amber-200">{failure === "CONFLICT" || failure === "NOT_FOUND" ? copy.conflict
        : failure === "PRECONDITION_FAILED" ? copy.capacity : copy.error}</p>}
      {display.length === 0 ? <p className="text-sm text-paper/75">{copy.empty}</p>
        : <ul className="grid min-w-0 gap-2" aria-label={copy.title}>{display.map(item => <li key={item.id}
          className="min-w-0 rounded-lg border border-paper/15 bg-ink p-3 text-paper sm:flex sm:items-start sm:justify-between sm:gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{copy.kinds[item.kind]}</span>
              <span className={"rounded-full border px-2 py-0.5 text-xs " + badge[item.state]}>{copy.states[item.state]}</span>
            </div>
            <code className="block break-all text-xs text-paper/75" dir="ltr">{item.id}</code>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-paper/70">
              <span>{copy.created} <time dateTime={item.createdAt}>{updated(item.createdAt)}</time></span>
              <span>{copy.updated} <time dateTime={item.updatedAt}>{updated(item.updatedAt)}</time></span>
            </div>
          </div>
          {item.state !== "done" && revision && <button type="button" className={button + " mt-2 shrink-0 sm:mt-0"}
            disabled={busy} aria-describedby={"inbound-case-" + item.id} onClick={() => {
              if (busy) return;
              create.reset();
              advance.mutate({ id: item.id, revision, state: item.state === "new" ? "inProgress" : "done" }, {
                onSuccess: value => { utils.inboundRequests.list.setData(undefined, value); setFilter("all"); },
                onError: refreshOnConflict,
              });
            }}>
            {item.state === "new" ? copy.start : copy.finish}
            <span className="sr-only" id={"inbound-case-" + item.id}>{copy.kinds[item.kind]} · {item.id}</span>
          </button>}
        </li>)}</ul>}
      <p className="text-xs leading-relaxed text-paper/65">{copy.history}</p>
    </>}
  </section>;
}
