import { useState } from "react";
import { Bell } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";

const labels = {
  fr: ["Recevoir les nouveautés et offres SEMEL sur l’application Client", "Rechercher un abonné par nom ou e-mail", "Aucun abonné équipé", "Titre", "Message", "Aperçu", "Confirmer l’envoi", "Modifier", "30 derniers envois", "Acceptés par Firebase", "Échecs", "Résultat inconnu", "Non éligible", "Erreur. Vérifiez l’historique avant de réessayer.", "Nouveau message", "Aucun envoi", "Envoi partiel", "Acceptation ≠ réception sur le téléphone"],
  en: ["Receive SEMEL news and offers in the Client app", "Find a subscriber by name or email", "No eligible subscribers", "Title", "Message", "Preview", "Confirm send", "Edit", "Last 30 sends", "Accepted by Firebase", "Failed", "Unknown outcome", "Ineligible", "Error. Check history before retrying.", "New message", "No sends", "Partial send", "Acceptance does not confirm delivery"],
  tr: ["SEMEL yenilik ve tekliflerini Client uygulamasında al", "Ad veya e-posta ile abone ara", "Uygun abone yok", "Başlık", "Mesaj", "Önizleme", "Gönderimi onayla", "Düzenle", "Son 30 gönderim", "Firebase kabul etti", "Başarısız", "Sonuç bilinmiyor", "Uygun değil", "Hata. Tekrar denemeden önce geçmişi kontrol edin.", "Yeni mesaj", "Gönderim yok", "Kısmi gönderim", "Kabul, teslim edildiği anlamına gelmez"],
  ar: ["تلقي أخبار وعروض SEMEL في تطبيق العميل", "البحث بالاسم أو البريد", "لا يوجد مشترك مؤهل", "العنوان", "الرسالة", "معاينة", "تأكيد الإرسال", "تعديل", "آخر 30 عملية إرسال", "قبول Firebase", "فشل", "نتيجة غير معروفة", "غير مؤهل", "خطأ. راجع السجل قبل المحاولة.", "رسالة جديدة", "لا رسائل", "إرسال جزئي", "القبول لا يؤكد الاستلام"],
  ru: ["Получать новости и предложения SEMEL в приложении клиента", "Поиск по имени или почте", "Нет доступных подписчиков", "Заголовок", "Сообщение", "Просмотр", "Подтвердить отправку", "Изменить", "Последние 30 отправок", "Принято Firebase", "Ошибки", "Результат неизвестен", "Недоступно", "Ошибка. Сначала проверьте историю.", "Новое сообщение", "Нет отправок", "Частичная отправка", "Принятие не означает доставку"],
  uk: ["Отримувати новини та пропозиції SEMEL у застосунку клієнта", "Пошук за ім’ям або поштою", "Немає доступних підписників", "Заголовок", "Повідомлення", "Перегляд", "Підтвердити надсилання", "Змінити", "Останні 30 відправлень", "Прийнято Firebase", "Помилки", "Результат невідомий", "Недоступно", "Помилка. Спочатку перевірте історію.", "Нове повідомлення", "Немає відправлень", "Часткове надсилання", "Прийняття не означає доставку"],
};

export function PushPreference() {
  const { locale } = useI18n();
  const c = labels[locale];
  const pref = trpc.clientPush.preference.useQuery();
  const save = trpc.clientPush.subscribe.useMutation({ onSuccess: async () => { await pref.refetch(); } });
  // Consentement commercial explicite et révocable (#141) : case distincte de
  // l'abonnement technique, décochée par défaut, jamais présumée.
  const consent = trpc.clientPush.marketingConsent.useQuery();
  const setConsent = trpc.clientPush.setMarketingConsent.useMutation({
    onSuccess: async () => { await consent.refetch(); },
  });
  const consentLabel = {
    fr: "J’accepte de recevoir les offres commerciales et nouveautés SEMEL. Je peux retirer ce consentement à tout moment.",
    en: "I agree to receive SEMEL commercial offers and news. I can withdraw this consent at any time.",
    tr: "SEMEL ticari teklif ve yeniliklerini almayı kabul ediyorum. Bu onayı istediğim zaman geri çekebilirim.",
    ar: "أوافق على تلقي العروض التجارية وأخبار SEMEL. يمكنني سحب هذا الموافقة في أي وقت.",
    ru: "Я согласен получать коммерческие предложения и новости SEMEL. Согласие можно отозвать в любой момент.",
    uk: "Я погоджуюся отримувати комерційні пропозиції та новини SEMEL. Згоду можна відкликати будь-коли.",
  }[locale];
  return <div className="my-5 space-y-3">
    <label className="flex items-center gap-3">
      <input type="checkbox" checked={pref.data === true} disabled={pref.data === undefined || save.isPending}
        onChange={e => save.mutate(e.target.checked)} />{c[0]}
    </label>
    <label className="flex items-start gap-3">
      <input type="checkbox" checked={consent.data?.consent === true}
        disabled={consent.data === undefined || setConsent.isPending}
        onChange={e => setConsent.mutate(e.target.checked)} />{consentLabel}
    </label>
    {(pref.isError || save.isError || consent.isError || setConsent.isError) && <p role="alert">{c[10]}</p>}
  </div>;
}

export function PushCenter() {
  const { locale } = useI18n();
  const [received, opened, unknown] = {
    fr: ["Réception signalée", "Ouverture", "Non confirmée"],
    en: ["Reported receipt", "Opened", "Unconfirmed"],
    tr: ["Alındı bildirimi", "Açılma", "Doğrulanmadı"],
    uk: ["Отримання", "Відкриття", "Не підтверджено"],
    ru: ["Получение", "Открытие", "Не подтверждено"],
    ar: ["إشعار الاستلام", "الفتح", "غير مؤكد"],
  }[locale];
  const dev = {
    fr: ["Appareils enregistrés", "Aucun appareil enregistré", "Application", "Rôle", "Appareils", "Vue agrégée, sans jeton ni identifiant"],
    en: ["Registered devices", "No device registered", "Application", "Role", "Devices", "Aggregated view, no token or identifier"],
    tr: ["Kayıtlı cihazlar", "Kayıtlı cihaz yok", "Uygulama", "Rol", "Cihaz", "Toplu görünüm, belirteç veya kimlik yok"],
    ar: ["الأجهزة المسجّلة", "لا يوجد جهاز مسجّل", "التطبيق", "الدور", "الأجهزة", "عرض مجمّع بلا رمز أو معرّف"],
    ru: ["Зарегистрированные устройства", "Нет зарегистрированных устройств", "Приложение", "Роль", "Устройства", "Сводный вид без токена и идентификатора"],
    uk: ["Зареєстровані пристрої", "Немає зареєстрованих пристроїв", "Застосунок", "Роль", "Пристрої", "Зведений вид без токена та ідентифікатора"],
  }[locale];
  const c = labels[locale];
  const [search, setSearch] = useState("");
  const [selected, select] = useState<Record<string,string>>({});
  const recipients = Object.keys(selected);
  const [when, setWhen] = useState("");
  const [id, review] = useState("");
  const [term, setTerm] = useState("");
  const [productCode, setProduct] = useState("");
  const productLabel = {fr:"Produit", en:"Product", tr:"Ürün", ar:"المنتج", ru:"Товар", uk:"Товар"}[locale];
  const matches = trpc.products.search.useQuery({term:term.trim()}, {
    enabled:!id && !productCode && term.trim().length >= 2,
  });
  const [nowLabel, schedule, queued, cancelLabel, cancelled, confirmCancel] = {
    fr:["Immédiat","Programmer","En attente","Annuler","Annulé","Annuler les envois restants ?"],
    en:["Now","Schedule","Queued","Cancel","Cancelled","Cancel remaining sends?"],
    tr:["Şimdi","Planla","Bekliyor","İptal","İptal edildi","Kalan gönderimler iptal edilsin mi?"],
    ar:["الآن","جدولة","قيد الانتظار","إلغاء","ملغى","إلغاء الإرسال المتبقي؟"],
    ru:["Сейчас","Запланировать","В очереди","Отменить","Отменено","Отменить оставшиеся отправки?"],
    uk:["Зараз","Запланувати","У черзі","Скасувати","Скасовано","Скасувати решту відправлень?"],
  }[locale];
  const displayTime = when ? new Date(when).toLocaleString(locale) : nowLabel;
  const valid = recipients.length > 0 && (!term.trim() || !!productCode) && (!when || new Date(when).getTime() > Date.now());
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const audience = trpc.clientPush.audience.useQuery(search, { enabled: !id });
  const history = trpc.clientPush.history.useQuery(undefined, { refetchInterval: 30000 });
  const devices = trpc.clientPush.devices.useQuery(undefined, { refetchInterval: 60000 });
  const queue = trpc.clientPush.scheduled.useQuery(undefined, {refetchInterval: 30000});
  const refresh = async () => { await Promise.all([history.refetch(), queue.refetch()]); };
  const send = trpc.clientPush.campaign.useMutation({retry:false, onSettled:refresh});
  const cancel = trpc.clientPush.cancel.useMutation({retry:false, onSettled:refresh});
  const status: Record<string,string> = { pending:c[11], scheduled:queued, cancelled, failed:c[10], accepted:c[9], partial:c[16], ineligible:c[12] };
  const field = "input mt-1 w-full";
  const primary = "btn btn--primary btn--sm disabled:opacity-50";
  return <div className="grid gap-5 xl:grid-cols-2">
    <section className="space-y-4 rounded-xl border border-paper/15 bg-steel p-5 text-paper">
      <h2 className="text-xl font-semibold">{c[14]}</h2>
      {!id ? <>
        <label className="block">{c[1]}<input className={field} maxLength={100} value={search}
          onChange={e => setSearch(e.target.value)} /></label>
        <select aria-label={c[1]} className={field} value="" disabled={recipients.length >= 25}
          onChange={e => {
            const user = audience.data?.find(u => u.id === e.target.value);
            if (user) select({...selected, [user.id]:user.email});
          }}>
          <option value="">+ {recipients.length} / 25</option>
          {audience.data?.map(u => <option key={u.id} disabled={!!selected[u.id]} value={u.id}>{u.name} · {u.email} · {u.locale}</option>)}
        </select>
        <div className="flex flex-wrap gap-2">
          {recipients.map(key => <button key={key} className="rounded-lg bg-white/10 px-2 py-1 text-sm break-all"
            onClick={()=>{ const next = {...selected}; delete next[key]; select(next); }}>{selected[key]} ×</button>)}
        </div>
        {audience.data?.length === 0 && <p>{c[2]}</p>}
        <label className="block">{c[3]} · {title.length}/70<input className={field} maxLength={70} value={title} onChange={e=>setTitle(e.target.value)}/></label>
        <label className="block">{c[4]} · {body.length}/220<textarea className={field} rows={4} maxLength={220} value={body} onChange={e=>setBody(e.target.value)}/></label>
        <label className="block">{productLabel}
          <input className={field} maxLength={80} value={term} placeholder="Code / NSN"
            onChange={e=>{setTerm(e.target.value); setProduct("");}}/>
        </label>
        {term.trim() && <div className="max-h-44 overflow-y-auto">
          <button className="btn btn--ghost btn--sm" onClick={()=>{setTerm("");setProduct("");}}>
            {productCode || term} ×
          </button>
          {!productCode && matches.data?.map(p=><button key={p.id} className="block w-full p-2 text-start hover:bg-white/10"
            onClick={()=>{setProduct(p.code);setTerm(p.code);}}>{p.code} · {p.nsn} · {p.nameFr || p.nameEn || p.nameTr}</button>)}
          {!productCode && matches.isError && <p role="alert">{c[13]}</p>}
        </div>}
        <label className="block">{schedule} · {Intl.DateTimeFormat().resolvedOptions().timeZone}
          <input type="datetime-local" className={field} value={when} onChange={e=>setWhen(e.target.value)}/></label>
        {when && <button className="btn btn--ghost btn--sm" onClick={()=>setWhen("")}>{nowLabel}</button>}
        <button className={primary} disabled={!valid || !title.trim() || !body.trim()} onClick={()=>review(crypto.randomUUID())}>{c[5]}</button>
      </> : <>
        <p>{displayTime} · {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
        <p className="break-all">{Object.values(selected).join(" · ")}</p>
        <article className="rounded-2xl bg-white p-4 text-slate-900 break-words">
          <Bell size={16} className="inline"/> SEMEL Client
          <h3 className="mt-2 font-bold">{title}</h3><p className="whitespace-pre-wrap">{body}</p>
          {productCode && <p className="mt-2 font-semibold text-blue-800">{productLabel} · {productCode}</p>}
        </article>
        {send.isIdle ? <div className="flex flex-wrap gap-2">
          <button className="btn btn--ghost btn--sm" onClick={()=>review("")}>{c[7]}</button>
          <button className={primary} disabled={!valid} onClick={()=>send.mutate({
            id, recipients, title, body, productCode:productCode || undefined,
            scheduledAt: when ? new Date(when).toISOString() : undefined,
          })}>{when ? schedule : c[6]} ({recipients.length})</button>
        </div> : send.isPending ? <p role="status">…</p> : <>
          <p role="status">{send.data ? queued + " · " + send.data : c[13]}</p>
          <button className={primary} onClick={()=>{send.reset(); review(""); select({}); setTerm(""); setProduct(""); setWhen(""); setTitle(""); setBody("");}}>{c[14]}</button>
        </>}
      </>}
      {audience.isError && <p role="alert">{c[13]}</p>}
    </section>
    <section className="rounded-xl border border-paper/15 bg-steel p-5 text-paper">
      {(queue.isError || cancel.isError) && <p role="alert">{c[13]}</p>}
      {queue.data?.map(item => <div key={item.campaignId} className="mb-4 rounded-lg border border-paper/15 p-3">
        <strong>{item.title}</strong> · {queued} ({item.remaining})
        <div>{item.scheduledAt?.toLocaleString(locale)}</div>
        <button className="btn btn--ghost btn--sm" disabled={cancel.isPending}
          onClick={()=>{if(item.campaignId && window.confirm(confirmCancel)) cancel.mutate(item.campaignId);}}>{cancelLabel}</button>
      </div>)}
      <h2 className="text-xl font-semibold">{c[8]}</h2>
      <p className="my-3 text-sm opacity-75">{c[17]}</p>
      <section aria-label={dev[0]} className="mb-4 rounded-lg border border-paper/15 p-3">
        <h3 className="font-semibold">{dev[0]}</h3>
        <p className="text-sm opacity-75">{dev[5]}</p>
        {devices.isLoading && <p role="status">…</p>}
        {devices.isError && <p role="alert">{c[13]}</p>}
        {devices.data?.length === 0 && <p>{dev[1]}</p>}
        {devices.data && devices.data.length > 0 && <table className="mt-2 w-full text-sm">
          <thead><tr className="text-start opacity-75">
            <th className="text-start">{dev[2]}</th><th className="text-start">{dev[3]}</th>
            <th className="text-start">{dev[4]}</th><th className="text-start">{c[8]}</th>
          </tr></thead>
          <tbody>{devices.data.map(row => <tr key={row.app + row.role}>
            <td>{row.app}</td><td>{row.role}</td><td>{row.count}</td>
            <td>{row.lastSeen ? new Date(row.lastSeen).toLocaleString(locale) : "—"}</td>
          </tr>)}</tbody>
        </table>}
      </section>
      {history.isError && <p role="alert">{c[13]}</p>}
      {!history.data?.length && history.isSuccess && <p>{c[15]}</p>}
      {history.data?.map(({entry,email})=><details key={entry.id} className="border-t border-white/15 py-3 break-words">
        <summary className="cursor-pointer">{entry.title} · {status[entry.status]}
          <span className="block text-sm opacity-75">{email} · {new Date(entry.createdAt).toLocaleString(locale)}</span>
        </summary>
        <p className="my-2 whitespace-pre-wrap">{entry.body}</p>
        {entry.productCode && <p>{productLabel} · {entry.productCode}</p>}
        <p>{c[9]} : {entry.accepted} · {c[10]} : {entry.failed}</p>
        <p>{received} · {entry.receivedAt ? new Date(entry.receivedAt).toLocaleString(locale) : unknown}</p>
        <p>{opened} · {entry.openedAt ? new Date(entry.openedAt).toLocaleString(locale) : unknown}</p>
      </details>)}
    </section>
  </div>;
}
