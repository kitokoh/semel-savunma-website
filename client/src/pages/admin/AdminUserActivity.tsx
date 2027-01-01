import { useState } from "react";
import { ACTIVITY_TEXT } from "@/components/storefrontActivity";
import { useAuth } from "@/_core/useAuth";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { USER_ACTIVITY_EVENTS, type UserActivityEvent } from "@shared/userActivity";

const COPY = {
  fr: {
    title: "Journal de connexion et d’activité",
    intro: "Date, IP, navigateur déclaré et méthode de connexion. Aucun mot de passe ni jeton n’est conservé.",
    retention: "Conservé {days} jours, puis supprimé automatiquement.",
    selfOnly: "Vous voyez uniquement vos propres événements. Le super-administrateur voit tous les comptes.",
    user: "Utilisateur", allUsers: "Tous les utilisateurs",
    event: "Événement", allEvents: "Tous les événements",
    from: "Du", through: "Au", invalidPeriod: "Date de début postérieure à la date de fin.", previous: "Précédent", next: "Suivant",
    date: "Date", email: "E-mail", ip: "Adresse IP", userAgent: "Navigateur / appareil", method: "Méthode",
    methods: { oauth: "OAuth", password: "Mot de passe", session_cookie: "Session", password_reset_token: "Réinitialisation" },
    loading: "Chargement du journal…", error: "Impossible de charger le journal.", retry: "Réessayer",
    empty: "Aucun événement enregistré.",
    events: {
      login: "Connexion", loginFailed: "Échec de connexion", logout: "Déconnexion",
      passwordChanged: "Mot de passe modifié", passwordReset: "Mot de passe réinitialisé", roleChanged: "Rôle modifié",
    },
  },
  en: {
    title: "Login and activity log",
    intro: "Date, IP, reported browser and sign-in method. Passwords and tokens are never stored.",
    retention: "Kept for {days} days, then deleted automatically.",
    selfOnly: "You see only your own events. The super administrator sees all accounts.",
    user: "User", allUsers: "All users",
    event: "Event", allEvents: "All events",
    from: "From", through: "Through", invalidPeriod: "Start date is later than end date.", previous: "Previous", next: "Next",
    date: "Date", email: "Email", ip: "IP address", userAgent: "Browser / device", method: "Method",
    methods: { oauth: "OAuth", password: "Password", session_cookie: "Session", password_reset_token: "Reset token" },
    loading: "Loading the log…", error: "Could not load the log.", retry: "Retry",
    empty: "No events recorded.",
    events: {
      login: "Sign-in", loginFailed: "Failed sign-in", logout: "Sign-out",
      passwordChanged: "Password changed", passwordReset: "Password reset", roleChanged: "Role changed",
    },
  },
  tr: {
    title: "Giriş ve etkinlik günlüğü",
    intro: "Tarih, IP, bildirilen tarayıcı ve giriş yöntemi. Parolalar ve belirteçler saklanmaz.",
    retention: "{days} gün saklanır, sonra otomatik olarak silinir.",
    selfOnly: "Yalnızca kendi olaylarınızı görürsünüz. Süper yönetici tüm hesapları görür.",
    user: "Kullanıcı", allUsers: "Tüm kullanıcılar",
    event: "Olay", allEvents: "Tüm olaylar",
    from: "Başlangıç", through: "Bitiş", invalidPeriod: "Başlangıç tarihi bitiş tarihinden sonra.", previous: "Önceki", next: "Sonraki",
    date: "Tarih", email: "E-posta", ip: "IP adresi", userAgent: "Tarayıcı / cihaz", method: "Yöntem",
    methods: { oauth: "OAuth", password: "Parola", session_cookie: "Oturum", password_reset_token: "Sıfırlama belirteci" },
    loading: "Günlük yükleniyor…", error: "Günlük yüklenemedi.", retry: "Yeniden dene",
    empty: "Kayıtlı olay yok.",
    events: {
      login: "Giriş", loginFailed: "Başarısız giriş", logout: "Çıkış",
      passwordChanged: "Parola değiştirildi", passwordReset: "Parola sıfırlandı", roleChanged: "Rol değiştirildi",
    },
  },
  ar: {
    title: "سجل الدخول والنشاط",
    intro: "التاريخ وعنوان IP والمتصفح المُعلن وطريقة الدخول. لا تُحفظ كلمات المرور أو الرموز.",
    retention: "يُحفظ {days} يومًا ثم يُحذف تلقائيًا.",
    selfOnly: "ترى أحداثك فقط. يرى المدير الأعلى جميع الحسابات.",
    user: "المستخدم", allUsers: "جميع المستخدمين",
    event: "الحدث", allEvents: "جميع الأحداث",
    from: "من", through: "إلى", invalidPeriod: "تاريخ البدء بعد تاريخ الانتهاء.", previous: "السابق", next: "التالي",
    date: "التاريخ", email: "البريد الإلكتروني", ip: "عنوان IP", userAgent: "المتصفح / الجهاز", method: "الطريقة",
    methods: { oauth: "OAuth", password: "كلمة المرور", session_cookie: "الجلسة", password_reset_token: "رمز إعادة التعيين" },
    loading: "جارٍ تحميل السجل…", error: "تعذّر تحميل السجل.", retry: "إعادة المحاولة",
    empty: "لا أحداث مسجلة.",
    events: {
      login: "تسجيل الدخول", loginFailed: "فشل تسجيل الدخول", logout: "تسجيل الخروج",
      passwordChanged: "تم تغيير كلمة المرور", passwordReset: "تمت إعادة تعيين كلمة المرور", roleChanged: "تم تغيير الدور",
    },
  },
  ru: {
    title: "Журнал входов и активности",
    intro: "Дата, IP, указанный браузер и способ входа. Пароли и токены не сохраняются.",
    retention: "Хранится {days} дней, затем удаляется автоматически.",
    selfOnly: "Вы видите только свои события. Суперадминистратор видит все учётные записи.",
    user: "Пользователь", allUsers: "Все пользователи",
    event: "Событие", allEvents: "Все события",
    from: "С", through: "По", invalidPeriod: "Дата начала позже даты окончания.", previous: "Назад", next: "Далее",
    date: "Дата", email: "Эл. почта", ip: "IP-адрес", userAgent: "Браузер / устройство", method: "Способ",
    methods: { oauth: "OAuth", password: "Пароль", session_cookie: "Сеанс", password_reset_token: "Токен сброса" },
    loading: "Загрузка журнала…", error: "Не удалось загрузить журнал.", retry: "Повторить",
    empty: "Событий не записано.",
    events: {
      login: "Вход", loginFailed: "Неудачный вход", logout: "Выход",
      passwordChanged: "Пароль изменён", passwordReset: "Пароль сброшен", roleChanged: "Роль изменена",
    },
  },
  uk: {
    title: "Журнал входів і активності",
    intro: "Дата, IP, зазначений браузер і спосіб входу. Паролі й токени не зберігаються.",
    retention: "Зберігається {days} днів, потім видаляється автоматично.",
    selfOnly: "Ви бачите лише власні події. Суперадміністратор бачить усі облікові записи.",
    user: "Користувач", allUsers: "Усі користувачі",
    event: "Подія", allEvents: "Усі події",
    from: "З", through: "До", invalidPeriod: "Дата початку пізніша за дату закінчення.", previous: "Назад", next: "Далі",
    date: "Дата", email: "Ел. пошта", ip: "IP-адреса", userAgent: "Браузер / пристрій", method: "Спосіб",
    methods: { oauth: "OAuth", password: "Пароль", session_cookie: "Сеанс", password_reset_token: "Токен скидання" },
    loading: "Завантаження журналу…", error: "Не вдалося завантажити журнал.", retry: "Повторити",
    empty: "Подій не записано.",
    events: {
      login: "Вхід", loginFailed: "Невдалий вхід", logout: "Вихід",
      passwordChanged: "Пароль змінено", passwordReset: "Пароль скинуто", roleChanged: "Роль змінено",
    },
  },
} as const;

// Native date inputs use the viewer's local calendar; the upper bound is
// exclusive at the start of the following day (also across DST transitions).
export function dateBoundary(value: string, nextDay = false): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00`);
  if (!Number.isFinite(date.getTime()) || date.getDate() !== Number(value.slice(8))) return undefined;
  if (nextDay) date.setDate(date.getDate() + 1);
  return date.toISOString();
}

export default function AdminUserActivity({ users }: { users: { id: string; email: string }[] }) {
  const { user, adminSessionUnavailable, adminSessionChecking } = useAuth();
  if (!user?.id || user.role !== "admin" || adminSessionUnavailable || adminSessionChecking) return null;
  return <ActivityJournal key={user.id} viewerId={user.id} users={users}/>;
}

type JournalSelection = {
  viewerId?: string; userId?: string; event?: UserActivityEvent;
  from?: string; before?: string; afterId?: string; limit?: number;
};

// Compare the selection acknowledged by the server, even for empty pages.
export function pageMatchesSelection(page: JournalSelection | undefined, current: JournalSelection) {
  return !!page && page.viewerId === current.viewerId && page.userId === current.userId &&
    page.event === current.event && page.from === current.from && page.before === current.before &&
    page.afterId === current.afterId && page.limit === current.limit;
}

function ActivityJournal({ viewerId, users }: { viewerId: string; users: { id: string; email: string }[] }) {
  const { locale } = useI18n();
  const c = COPY[locale];
  const [event, setEvent] = useState<"" | UserActivityEvent>("");
  const [userId, setUserId] = useState("");
  const [from, setFrom] = useState("");
  const [through, setThrough] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const fromBoundary = dateBoundary(from);
  const beforeBoundary = dateBoundary(through, true);
  const invalidPeriod = Boolean((from && !fromBoundary) || (through && !beforeBoundary) || (from && through && from > through));
  const selection = {
    viewerId,
    ...(userId ? { userId } : {}),
    ...(event ? { event } : {}),
    ...(fromBoundary ? { from: fromBoundary } : {}),
    ...(beforeBoundary ? { before: beforeBoundary } : {}),
    ...(cursors.length ? { afterId: cursors.at(-1) } : {}),
    limit: 50,
  };
  const query = trpc.userActivity.journal.useQuery(selection, { enabled: !invalidPeriod, gcTime: 0, retry: false, refetchOnMount: "always",
    refetchOnWindowFocus: "always", refetchInterval: 60_000 });
  const stale = !!query.data && !pageMatchesSelection(query.data.selection, selection);
  const data = stale || invalidPeriod || query.isError || query.isFetching || query.isPlaceholderData ||
    query.isPaused || !query.isFetchedAfterMount ? undefined : query.data;
  const canSeeAll = data?.scope === "all";
  const retentionDays = data?.retentionDays ?? 90;

  return (
    <section aria-labelledby="user-activity-title" className="mt-8">
      <h2 id="user-activity-title" className="font-display text-lg font-semibold text-paper">{c.title}</h2>
      <p className="mt-1 text-sm text-paper/65">{c.intro}</p>
      <p className="mt-1 text-xs text-paper/50">{c.retention.replace("{days}", String(retentionDays))}</p>
      {data && !canSeeAll && <p className="mt-1 text-xs text-paper/50">{c.selfOnly}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {canSeeAll && (
          <select
            value={userId}
            onChange={(e) => { setUserId(e.target.value); setCursors([]); }}
            aria-label={c.user}
            className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
          >
            <option value="">{c.allUsers}</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.email}</option>
            ))}
          </select>
        )}
        <select
          value={event}
          onChange={(e) => { setEvent(e.target.value as "" | UserActivityEvent); setCursors([]); }}
          aria-label={c.event}
          className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
        >
          <option value="">{c.allEvents}</option>
          {USER_ACTIVITY_EVENTS.map((value) => (
            <option key={value} value={value}>{c.events[value]}</option>
          ))}
        </select>
        <label className="flex flex-col gap-1 text-xs text-paper/65">
          {c.from}
          <input type="date" value={from} onChange={e => { setFrom(e.target.value); setCursors([]); }} className="input border-paper/25 bg-ink/50 text-paper" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-paper/65">
          {c.through}
          <input type="date" value={through} onChange={e => { setThrough(e.target.value); setCursors([]); }} className="input border-paper/25 bg-ink/50 text-paper" />
        </label>
      </div>

      {invalidPeriod && <p role="alert" className="mt-3 text-sm text-red-200">{c.invalidPeriod}</p>}
      {!invalidPeriod && (query.isLoading || query.isFetching) && <p role="status" className="mt-3 text-sm text-paper/60">{c.loading}</p>}
      {!invalidPeriod && (query.isError || query.isPaused || (stale && !query.isFetching)) && (
        <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{c.error}</span>
          <button type="button" onClick={() => void query.refetch()} className="btn btn--ghost btn--sm text-paper">
            {c.retry}
          </button>
        </div>
      )}
      {!invalidPeriod && data && data.rows.length === 0 && <p className="mt-3 text-sm text-paper/60">{c.empty}</p>}
      {!invalidPeriod && data && data.rows.length > 0 && (
        <div className="mt-3 overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{c.date}</th>
                <th>{c.email}</th>
                <th>{c.event}</th>
                <th>{c.ip}</th>
                <th>{c.userAgent}</th>
                <th>{c.method}</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {data.rows.map((row) => (
                <tr key={row.id}>
                  <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                    <time dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleString(locale)}</time>
                  </td>
                  <td className="font-mono text-[0.75rem] text-paper/80" dir="ltr">{row.email ?? "—"}</td>
                  <td>
                    <span className="inline-block border border-brand/40 bg-brand/10 px-2 py-0.5 text-xs text-brand-soft">
                      {c.events[row.event]}
                    </span>
                  </td>
                  <td className="whitespace-nowrap font-mono text-[0.75rem] text-paper/70" dir="ltr">{row.ip ?? "—"}</td>
                  <td className="max-w-64 truncate text-xs text-paper/70" dir="ltr" title={row.userAgent ?? undefined}>{row.userAgent ?? "—"}</td>
                  <td className="whitespace-nowrap text-xs text-paper/70">{row.method ? c.methods[row.method] : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!invalidPeriod && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled={!cursors.length || query.isFetching} onClick={() => setCursors(old => old.slice(0, -1))} className="btn btn--ghost btn--sm text-paper">{c.previous}</button>
          <button type="button" disabled={!data?.nextCursor || query.isFetching} onClick={() => { const next = data?.nextCursor; if (next) setCursors(old => [...old, next]); }} className="btn btn--ghost btn--sm text-paper">{c.next}</button>
        </div>
      )}
      {data && !invalidPeriod && <StorefrontJournal key={JSON.stringify([viewerId,userId,from,through])}
        viewerId={viewerId} userId={userId||undefined} from={fromBoundary} before={beforeBoundary} />}
    </section>
  );
}

function StorefrontJournal({viewerId,userId,from,before}:{
  viewerId:string; userId?:string; from?:string; before?:string;
}) {
  const {locale}=useI18n();
  const c=COPY[locale], labels=ACTIVITY_TEXT[locale];
  const actions={product_view:labels[4],search:labels[5],request_open:labels[6]};
  const [kind,setKind]=useState<keyof typeof actions | "">("");
  const [pages,setPages]=useState<string[]>([]);
  const query=trpc.storefrontActivity.list.useQuery({
    viewerId,userId,from,before,kind:kind||undefined,cursor:pages.at(-1),
  },{retry:false,gcTime:0,refetchOnMount:"always"});
  const current=query.data?.viewerId===viewerId && !query.isPlaceholderData && query.isFetchedAfterMount &&
    !query.isError && !query.isPaused && !query.isFetching ? query.data : undefined;
  return <section aria-labelledby="storefront-log" className="mt-8 rounded-xl border border-paper/15 bg-steel p-4 text-paper">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 id="storefront-log" className="font-display text-base font-semibold">{labels[3]}</h3>
        <p className="mt-1 text-xs text-paper/75">{labels[7]}</p></div>
      <select className="input w-full border-paper/25 bg-ink text-paper sm:max-w-xs" aria-label={labels[3]}
        value={kind} onChange={e=>{setPages([]);setKind(e.target.value as typeof kind)}}>
        <option value="">{c.allEvents}</option>
        {Object.entries(actions).map(([k,label])=><option key={k} value={k}>{label}</option>)}
      </select>
    </div>
    {query.isError || query.isPaused ? <button type="button" className="mt-4 text-sm underline" onClick={()=>void query.refetch()}>{c.error} {c.retry}</button>
      : !current ? <p role="status" className="mt-4 text-sm">{c.loading}</p>
      : !current.rows.length ? <p className="mt-4 text-sm text-paper/75">{c.empty}</p>
      : <ul className="mt-4 divide-y divide-paper/10">{current.rows.map(r=>
        <li key={r.id} className="grid gap-1 py-3 text-sm sm:grid-cols-3">
          <time className="text-paper/80">{new Date(r.at).toLocaleString(locale)}</time>
          <bdi className="break-all">{r.email}</bdi>
          <span>{actions[r.kind]} {r.code && <bdi className="font-mono text-brand-soft">{r.code}</bdi>}</span>
        </li>)}</ul>}
    {(pages.length>0 || current?.next) && <div className="mt-3 flex flex-wrap gap-3">
      <button className="btn btn--ghost btn--sm text-paper" disabled={!pages.length} onClick={()=>setPages(p=>p.slice(0,-1))}>{c.previous}</button>
      <button className="btn btn--ghost btn--sm text-paper" disabled={!current?.next} onClick={()=>{if(current?.next)setPages(p=>[...p,current.next!])}}>{c.next}</button>
    </div>}
  </section>;
}
