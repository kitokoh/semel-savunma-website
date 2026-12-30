import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";

const words = {
  en: "Distributor programme|Delivered orders|Days|Territory|Exclusive rights|Terms|Accept these terms|Decline|Awaiting decision|Accepted|Declined|Expired|Revoked|Offer valid until|Duration from acceptance|Version|Settings|Required orders|Period in days|Allow negotiated discounts|Save|Invite a customer|Email|Territory code|Discount (%)|Validity in days|Send invitation|Revoke|Reason|Saved|Unable to complete this action|The customer has not reached the required number of deliveries.|Eligible for an invitation. Our team reviews each application.|Confirm acceptance of the territory, duration and terms above.|End of agreement|An invitation and your explicit acceptance are required.|Loading…",
  fr: "Programme distributeur|Commandes livrées|Jours|Territoire|Exclusivité|Conditions|Accepter ces conditions|Refuser|À examiner|Acceptée|Refusée|Expirée|Révoquée|Offre valable jusqu’au|Durée dès acceptation|Version|Réglages|Commandes requises|Période en jours|Autoriser les remises négociées|Enregistrer|Inviter un client|Courriel|Code de zone|Remise (%)|Validité en jours|Envoyer l’invitation|Révoquer|Motif|Enregistré|Action impossible|Le client n’a pas atteint le nombre de livraisons requis.|Seuil atteint. Notre équipe peut vous proposer un partenariat.|Je confirme le territoire, la durée et les conditions ci-dessus.|Fin de l’accord|Le statut exige une invitation et votre accord explicite.|Chargement…",
  tr: "Distribütör programı|Teslim edilen siparişler|Gün|Bölge|Münhasır hak|Koşullar|Koşulları kabul et|Reddet|Karar bekliyor|Kabul edildi|Reddedildi|Süresi doldu|İptal edildi|Son kabul tarihi|Kabulden itibaren süre|Sürüm|Ayarlar|Gerekli sipariş sayısı|Dönem (gün)|Anlaşmalı indirime izin ver|Kaydet|Müşteri davet et|E-posta|Bölge kodu|İndirim (%)|Geçerlilik (gün)|Davet gönder|İptal et|Gerekçe|Kaydedildi|İşlem yapılamadı|Müşteri gerekli teslimat sayısına ulaşmadı.|Eşiğe ulaştınız. Ekibimiz ortaklık için davet gönderebilir.|Yukarıdaki bölgeyi, süreyi ve koşulları onaylıyorum.|Sözleşme bitişi|Distribütörlük için davet ve açık onayınız gerekir.|Yükleniyor…",
  uk: "Програма дистриб’юторів|Доставлені замовлення|Днів|Територія|Виключне право|Умови|Прийняти умови|Відхилити|Очікує рішення|Прийнято|Відхилено|Термін минув|Скасовано|Дійсна до|Строк після прийняття|Версія|Налаштування|Необхідні замовлення|Період у днях|Дозволити погоджені знижки|Зберегти|Запросити клієнта|Ел. пошта|Код території|Знижка (%)|Строк у днях|Надіслати запрошення|Скасувати|Причина|Збережено|Не вдалося виконати дію|Недостатньо доставок.|Ви досягли порогу. Команда може надіслати запрошення.|Підтверджую територію, строк і умови вище.|Кінець угоди|Потрібне запрошення та ваша явна згода.|Завантаження…",
  ru: "Программа дистрибьюторов|Доставленные заказы|Дней|Территория|Исключительное право|Условия|Принять условия|Отклонить|Ожидает решения|Принято|Отклонено|Срок истёк|Отозвано|Действует до|Срок с момента принятия|Версия|Настройки|Требуется заказов|Период в днях|Разрешить согласованные скидки|Сохранить|Пригласить клиента|Эл. почта|Код территории|Скидка (%)|Срок в днях|Отправить приглашение|Отозвать|Причина|Сохранено|Не удалось выполнить действие|Недостаточно доставок.|Порог достигнут. Команда может направить приглашение.|Подтверждаю территорию, срок и условия выше.|Конец соглашения|Требуется приглашение и ваше явное согласие.|Загрузка…",
  ar: "برنامج الموزعين|الطلبات المسلّمة|أيام|المنطقة|حقوق حصرية|الشروط|قبول الشروط|رفض|بانتظار القرار|مقبول|مرفوض|منتهي الصلاحية|ملغى|العرض ساري حتى|المدة بعد القبول|الإصدار|الإعدادات|الطلبات المطلوبة|الفترة بالأيام|السماح بالخصومات المتفق عليها|حفظ|دعوة عميل|البريد الإلكتروني|رمز المنطقة|الخصم (%)|الصلاحية بالأيام|إرسال الدعوة|إلغاء|السبب|تم الحفظ|تعذّر إتمام الإجراء|عدد عمليات التسليم غير كافٍ.|بلغت الحد المطلوب. يمكن لفريقنا إرسال دعوة.|أؤكد المنطقة والمدة والشروط أعلاه.|نهاية الاتفاقية|يلزم تلقي دعوة وموافقتك الصريحة.|جار التحميل…",
};

function useLabels() {
  const {locale} = useI18n();
  const [title, delivered, days, territory, exclusive, terms, accept, decline, proposed, accepted,
    declined, expired, revoked, until, duration, version, settings, count, period, allow, save,
    invite, email, code, discount, validity, send, revoke, reason, saved, error, below, eligible,
    consent, end, intro, loading] = (words[locale as keyof typeof words] ?? words.en).split("|");
  return {title, delivered, days, territory, exclusive, terms, accept, decline, until, duration, version,
    settings, count, period, allow, save, invite, email, code, discount, validity, send, revoke, reason,
    saved, error, below, eligible, consent, end, intro, loading,
    date:(iso:string|number)=>new Date(iso).toLocaleString(locale),
    status:(state:string)=>({proposed,accepted,declined,expired,revoked} as Record<string,string>)[state]};
}

const button = "rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
export function DistributorProfile() {
  const l = useLabels();
  const mine = trpc.distributor.mine.useQuery();
  const [notice,setNotice] = useState("");
  const onSuccess = ({ok}:{ok:boolean}) => { setNotice(ok ? l.saved : l.error); void mine.refetch(); };
  const onError = () => setNotice(l.error);
  const accept = trpc.distributor.accept.useMutation({onSuccess,onError});
  const decline = trpc.distributor.decline.useMutation({onSuccess,onError});
  const busy = accept.isPending || decline.isPending || mine.isFetching;
  const progress = mine.data?.progress;
  return <section className="my-6 rounded-xl border border-current/15 p-5">
    <h2 className="text-lg font-semibold">{l.title}</h2>
    {!progress ? <p>{mine.isError ? l.error : l.loading}</p> : <>
      <p className="mt-3 text-sm">{l.delivered} · {progress.deliveredCount} / {progress.threshold} · {progress.periodDays} {l.days}</p>
      <progress className="w-full accent-blue-600" value={progress.percent} max={100} aria-label={l.delivered}/>
      <p className="text-sm">{progress.eligible ? l.eligible : l.intro}</p>
    </>}
    {mine.data?.offers.map(({id,state,terms:t,validUntil,decidedAt})=>
      <article key={id} className="mt-5 border-t pt-4 text-sm">
        <h3 className="text-base font-semibold">{t.zone.label} · <bdi>{t.zone.code}</bdi> · {l.status(state)}</h3>
        <p>{l.version} {t.version} · {l.duration} · {t.durationDays} {l.days}{t.zone.exclusive && " · "+l.exclusive}</p>
        <p className="my-3 whitespace-pre-wrap break-words">{t.commitment}</p>
        {t.benefits.map((b,i)=><p key={i}>{b.kind==="offer_discount" ? l.discount+" · "+b.label : b.label}</p>)}
        {state==="accepted" && decidedAt && <p>{l.end} · {l.date(Date.parse(decidedAt)+t.durationDays*86400000)}</p>}
        {state==="proposed" && <form onSubmit={e=>{
          e.preventDefault();
          accept.mutate({proposalId:id,acceptedVersion:t.version,acceptedZoneCode:t.zone.code,acceptedDurationDays:t.durationDays});
        }}>
          <p>{l.until} · {l.date(validUntil)}</p>
          <label className="my-3 block"><input type="checkbox" required/> {l.consent}</label>
          <button className={button} disabled={busy}>{l.accept}</button>
          <button type="button" className="mx-3 underline" disabled={busy} onClick={()=>decline.mutate({proposalId:id})}>{l.decline}</button>
        </form>}
      </article>)}
    <p role="status">{notice}</p>
  </section>;
}

export function DistributorAdmin() {
  const l = useLabels();
  const [open,setOpen] = useState(false);
  const [notice,setNotice] = useState("");
  const q = trpc.distributor.overview.useQuery(undefined,{enabled:open});
  const onSuccess = ({ok,error}:{ok:boolean;error?:string|null})=>{
    setNotice(ok ? l.saved : error==="NOT_ELIGIBLE" ? l.below : l.error);
    if(ok) void q.refetch();
  };
  const onError = ()=>setNotice(l.error);
  const settings = trpc.distributor.settings.useMutation({onSuccess,onError});
  const issue = trpc.distributor.issue.useMutation({onSuccess,onError});
  const revoke = trpc.distributor.revoke.useMutation({onSuccess,onError});
  const busy = settings.isPending || issue.isPending || revoke.isPending || q.isFetching;
  const config=q.data?.settings;
  return <details className="mb-4 rounded-lg border border-paper/20 p-4 text-paper" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary className="cursor-pointer font-semibold">{l.title}</summary>
    <p role="status" className="my-2">{q.isError ? l.error : q.isLoading ? l.loading : notice}</p>
    {config && <>
      <form key={config.updatedAt} className="flex flex-wrap items-end gap-3 text-sm" onSubmit={e=>{
        e.preventDefault();const d=new FormData(e.currentTarget);
        settings.mutate({threshold:Number(d.get("threshold")),periodDays:Number(d.get("period")),benefitsApproved:d.has("allow")});
      }}>
        <label>{l.count}<input className="input" name="threshold" type="number" min={1} max={50} required defaultValue={config.threshold}/></label>
        <label>{l.period}<input className="input" name="period" type="number" min={30} max={1095} required defaultValue={config.periodDays}/></label>
        <label className="py-2"><input type="checkbox" name="allow" defaultChecked={config.benefitsApproved}/> {l.allow}</label>
        <button className={button} disabled={busy}>{l.save}</button>
      </form>
      <h3 className="mb-3 mt-6 font-semibold">{l.invite}</h3>
      <form className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3" onSubmit={e=>{
        e.preventDefault();const form=e.currentTarget;const d=new FormData(form);
        const field=(key:string)=>String(d.get(key)??"").trim();
        issue.mutate({email:field("email"),zone:field("zone"),label:field("label"),version:field("version"),
          duration:Number(field("duration")),daysValid:Number(field("valid")),discount:Number(field("discount")),
          commitment:field("terms"),exclusive:d.has("exclusive")},{onSuccess:r=>{if(r.ok)form.reset();}});
      }}>
        <label>{l.email}<input className="input" name="email" type="email" required/></label>
        <label>{l.code}<input className="input" name="zone" placeholder="TR-KONYA" maxLength={48} required/></label>
        <label>{l.territory}<input className="input" name="label" maxLength={120} required/></label>
        <label>{l.version}<input className="input" name="version" maxLength={64} required/></label>
        <label>{l.duration}<input className="input" name="duration" type="number" min={1} max={3650} required defaultValue={365}/></label>
        <label>{l.validity}<input className="input" name="valid" type="number" min={1} max={365} required defaultValue={14}/></label>
        {config.benefitsApproved && <label>{l.discount}<input className="input" name="discount" type="number" min={0} max={60} step={0.01} defaultValue={0}/></label>}
        <label className="col-span-full">{l.terms}<textarea className="input" name="terms" maxLength={2000} required/></label>
        <label><input type="checkbox" name="exclusive"/> {l.exclusive}</label>
        <button disabled={busy} className={button}>{l.send}</button>
      </form>
      {q.data?.offers.map(o=><div key={o.id} className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-paper/15 pt-3 text-sm">
        <bdi>{o.email} · {o.zone} · {o.version}</bdi><span>{l.status(o.state)}</span>
        {["accepted","proposed"].includes(o.state) && <form className="flex gap-2" onSubmit={e=>{
          e.preventDefault();revoke.mutate({proposalId:o.id,reason:String(new FormData(e.currentTarget).get("reason")??"").trim()});
        }}>
          <input name="reason" required className="input" placeholder={l.reason} aria-label={l.reason} maxLength={500}/>
          <button className="underline" disabled={busy}>{l.revoke}</button>
        </form>}
      </div>)}
    </>}
  </details>;
}
