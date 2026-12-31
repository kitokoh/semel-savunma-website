import { useState } from "react";
import { useAuth } from "@/_core/useAuth";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";

const copy = {
 fr:["Dossiers partagés","Une seule fiche par adresse, même entre campagnes. Les droits d’envoi restent inchangés.","Rechercher un contact","Aucun contact","Prendre en charge","Privé ou indisponible. Actualiser","Responsable","Collaborateur","Accès privé","Partager","Retirer l’accès","Compte client de même adresse","Confirmer le rattachement","Retirer le lien","Aucun compte correspondant","Nouveau","Vérifié","À relancer","Clos","Activité récente","Attribution","Partage","Compte client","Étape","Un changement est intervenu. Actualisez le dossier.","Compte lié","Chargement…","Contact"],
 en:["Shared cases","One record per address across campaigns. Sending permissions remain unchanged.","Find a contact","No contacts","Take ownership","Private or unavailable. Refresh","Owner","Collaborator","Private access","Share","Revoke access","Customer account with matching email","Confirm link","Unlink","No matching account","New","Reviewed","Follow up","Closed","Recent activity","Assignment","Sharing","Customer account","Stage","The case changed. Refresh to continue.","Account linked","Loading…","Contact"],
 tr:["Paylaşılan dosyalar","Kampanyalar arasında her adres için tek kayıt. Gönderim izinleri değişmez.","Kişi ara","Kişi yok","Üstlen","Özel veya kullanılamıyor. Yenile","Sorumlu","İş birliği","Özel erişim","Paylaş","Erişimi kaldır","Aynı e-postalı müşteri hesabı","Bağlantıyı onayla","Bağlantıyı kaldır","Eşleşen hesap yok","Yeni","İncelendi","Takip edilecek","Kapalı","Son işlemler","Atama","Paylaşım","Müşteri hesabı","Aşama","Dosya değişti. Yenileyin.","Hesap bağlı","Yükleniyor…","Kişi"],
 ar:["الملفات المشتركة","ملف واحد لكل عنوان عبر الحملات. لا تتغير أذونات الإرسال.","ابحث عن جهة اتصال","لا توجد جهات اتصال","تولّي الملف","خاص أو غير متاح. تحديث","المسؤول","المتعاون","وصول خاص","مشاركة","سحب الوصول","حساب عميل بنفس البريد","تأكيد الربط","إلغاء الربط","لا يوجد حساب مطابق","جديد","تمت المراجعة","للمتابعة","مغلق","النشاط الأخير","تعيين","مشاركة","حساب العميل","المرحلة","تغير الملف. حدّث الصفحة.","تم ربط الحساب","جارٍ التحميل…","جهة الاتصال"],
 ru:["Общие дела","Одна запись для каждого адреса во всех кампаниях. Разрешения на рассылку не меняются.","Найти контакт","Нет контактов","Взять в работу","Закрыто или недоступно. Обновить","Ответственный","Коллега","Личный доступ","Поделиться","Закрыть доступ","Клиент с таким же адресом","Подтвердить связь","Отвязать","Аккаунт не найден","Новый","Проверено","Связаться","Закрыто","Последние действия","Назначение","Доступ","Клиент","Этап","Дело изменилось. Обновите.","Аккаунт привязан","Загрузка…","Контакт"],
 uk:["Спільні справи","Один запис на адресу в усіх кампаніях. Дозволи на розсилку не змінюються.","Знайти контакт","Контактів немає","Взяти в роботу","Приватно або недоступно. Оновити","Відповідальний","Колега","Приватний доступ","Поділитися","Забрати доступ","Клієнт із такою самою адресою","Підтвердити зв’язок","Від’єднати","Збігів немає","Новий","Перевірено","Зв’язатися","Закрито","Останні дії","Призначення","Доступ","Клієнт","Етап","Справа змінилася. Оновіть.","Обліковий запис прив’язано","Завантаження…","Контакт"],
} as const;
const field="block w-full min-w-0 rounded-lg border border-paper/25 bg-ink p-2.5 text-sm text-paper";
const button="min-h-10 rounded-lg border border-brand-soft/60 bg-brand-soft/10 px-3 text-sm text-paper hover:bg-brand-soft/20 disabled:opacity-50";
const stages=["new","reviewed","follow_up","closed"] as const;

export default function ProspectCRM({contacts}:{contacts:{id:string;email:string}[]}) {
  const {user,adminSessionUnavailable,adminSessionChecking}=useAuth();
  const {locale}=useI18n(), c=copy[locale];
  const [term,setTerm]=useState(""), [id,setId]=useState("");
  if(!user || user.role!=="admin" || adminSessionChecking || adminSessionUnavailable) return null;
  const matches=contacts.filter(r=>r.email.toLowerCase().includes(term.trim().toLowerCase()));
  const selected=matches.find(r=>r.id===id);
  return <section className="space-y-4 rounded-xl border border-paper/20 bg-steel p-4 text-paper">
    <h3 className="font-display text-xl font-bold">{c[0]}</h3>
    <p className="text-sm text-paper/80">{c[1]}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <input type="search" className={field} aria-label={c[2]} placeholder={c[2]} value={term}
        onChange={e=>{setTerm(e.target.value);setId("")}} />
      <select className={field} aria-label={c[27]} value={selected?.id??""} onChange={e=>setId(e.target.value)}>
        <option value="">{matches.length ? c[27]+" ("+matches.length+")" : c[3]}</option>
        {matches.map(r=><option key={r.id} value={r.id}>{r.email}</option>)}
      </select>
    </div>
    {selected && <CaseDetail key={user.id+selected.id} viewerId={user.id} contactId={selected.id} email={selected.email}/>}
  </section>;
}

function CaseDetail({viewerId,contactId,email}:{viewerId:string;contactId:string;email:string}) {
  const {locale}=useI18n(), c=copy[locale];
  const identity={viewerId,contactId};
  const [target,setTarget]=useState("");
  const q=trpc.prospectCrm.detail.useQuery(identity,{retry:false,gcTime:0,refetchOnMount:"always",refetchInterval:30000});
  const [error,setError]=useState(false);
  const opts={onSuccess:async()=>{setTarget("");setError(false);await q.refetch()},onError:()=>setError(true)};
  const claim=trpc.prospectCrm.claim.useMutation(opts);
  const change=trpc.prospectCrm.change.useMutation(opts);
  if(error || q.isError || q.isPaused) return <button className={button} onClick={()=>{setError(false);void q.refetch()}}>{error?c[24]:c[5]}</button>;
  const data=q.data;
  if(!q.isFetchedAfterMount || q.isPlaceholderData || !data || data.viewerId!==viewerId || data.contactId!==contactId) return <p role="status">{c[26]}</p>;
  const record=data.record;
  if(!record) return <button className={button} disabled={claim.isPending} onClick={()=>claim.mutate(identity)}>{c[4]}</button>;
  const base={...identity,revision:record.revision};
  const labels:Record<string,string>={"crm.claim":c[20],"crm.share":c[21],"crm.link":c[22],"crm.stage":c[23]};
  return <fieldset disabled={change.isPending} className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper/20 pt-4">
      <div><bdi className="break-all font-medium">{email}</bdi><p className="text-sm text-brand-soft">{record.owner?c[6]:c[7]}</p></div>
      <select className={field+" sm:max-w-48"} value={record.stage} aria-label={c[23]}
        onChange={e=>change.mutate({...base,action:"stage",stage:e.target.value as typeof stages[number]})}>
        {stages.map((stage,i)=><option key={stage} value={stage}>{c[15+i]}</option>)}
      </select>
    </div>
    {record.owner && <div className="grid gap-3 md:grid-cols-2">
      <div className="space-y-3 rounded-lg border border-paper/20 p-3">
        <strong>{c[7]}</strong>
        {record.colleague ? <><p>{data.admins.find(a=>a.id===record.colleague)?.label??"—"}</p>
          <button className={button} onClick={()=>change.mutate({...base,action:"share",colleagueId:null})}>{c[10]}</button></> :
          <><select aria-label={c[7]} className={field} value={target} onChange={e=>setTarget(e.target.value)}>
            <option value="">{c[8]}</option>{data.admins.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
          </select><button className={button} disabled={!target} onClick={()=>change.mutate({...base,action:"share",colleagueId:target})}>{c[9]}</button></>}
      </div>
      <div className="space-y-3 rounded-lg border border-paper/20 p-3">
        <strong>{c[22]}</strong>
        <p className="text-sm text-paper/80">{record.linked?c[25]:record.candidate?c[11]:c[14]}</p>
        {(record.linked || record.candidate) && <button className={button}
          onClick={()=>change.mutate({...base,action:"link",customerId:record.linked?null:record.candidate})}>
          {record.linked?c[13]:c[12]}</button>}
      </div>
    </div>}
    <h4 className="font-medium">{c[19]}</h4>
    <ol className="divide-y divide-paper/10 text-sm">{data.history.map(h=><li key={h.revision}
      className="flex flex-wrap justify-between gap-2 py-2"><span>{labels[h.action]} · <bdi>{h.actor}</bdi></span>
      <time className="text-paper/75">{new Date(h.at).toLocaleString(locale)}</time></li>)}</ol>
  </fieldset>;
}
