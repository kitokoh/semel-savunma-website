import { useRef, useState } from "react";
import { trpc } from "@/_core/trpc";
import { greetingsDefaultSender, greetingsLocales, type GreetingsMessages, type GreetingsLocale } from "@shared/greetings-campaign";

const labels = {
  fr:["Choisir les destinataires","Coller des adresses","Liste de prospection","Tous les abonnés","Toutes les qualifications","Clients","Prospects","En cours","Seuls les abonnés sont retenus. Les refus et les doublons sont écartés.","Image facultative · JPEG ou PNG","Retirer","Vérifier la liste","Éligibles","Écartés","Recopiez pour confirmer","Envoyer les vœux","Tester dans la boîte locale","Remis au serveur","Ignorés","À vérifier","Vérifiez la liste et les messages, puis recommencez le contrôle.","Remise indisponible","Image illisible ou trop grande","Adresses séparées par des espaces ou des virgules, 500 maximum","Mode local · aucun envoi extérieur","Envoi réel · un message par personne","Utiliser le texte affiché dans toutes les langues","L’image et la liste ne sont pas enregistrées dans le brouillon.","Arrêter après le lot","Vérifiez les remises incertaines avant de poursuivre."],
  en:["Choose recipients","Paste addresses","Prospecting list","All subscribers","All categories","Customers","Prospects","In progress","Subscribers only. Refusals and duplicates are excluded.","Optional image · JPEG or PNG","Remove","Review list","Eligible","Excluded","Type to confirm","Send greetings","Test in local inbox","Submitted","Skipped","Check","Check the list and messages, then review again.","Delivery unavailable","Unreadable or oversized image","Up to 500 addresses separated by spaces or commas","Local only · no external email","Live delivery · one message per person","Use the current text for all languages","The image and list are not saved in the draft.","Stop after batch","Check uncertain deliveries before continuing."],
  tr:["Alıcıları seç","Adresleri yapıştır","Aday listesi","Tüm aboneler","Tüm gruplar","Müşteriler","Adaylar","Görüşülüyor","Yalnızca aboneler. Retler ve tekrarlar hariç tutulur.","İsteğe bağlı görsel · JPEG veya PNG","Kaldır","Listeyi kontrol et","Uygun","Hariç","Onay için yazın","Kutlamaları gönder","Yerel kutuda dene","Sunucuya verildi","Atlandı","Kontrol gerekli","Liste ve mesajları gözden geçirip tekrar kontrol edin.","Gönderim kullanılamıyor","Görsel okunamıyor veya çok büyük","Boşluk veya virgülle ayrılmış en fazla 500 adres","Yerel test · dışarıya gönderilmez","Gerçek gönderim · kişi başına bir mesaj","Bu metni tüm dillerde kullan","Görsel ve liste taslağa kaydedilmez.","Gruptan sonra dur","Devam etmeden önce belirsiz teslimleri kontrol edin."],
  ar:["اختيار المستلمين","لصق العناوين","قائمة العملاء المحتملين","جميع المشتركين","كل الفئات","العملاء","المحتملون","قيد المتابعة","للمشتركين فقط. تُستبعد حالات الرفض والتكرار.","صورة اختيارية · JPEG أو PNG","إزالة","مراجعة القائمة","مؤهل","مستبعد","اكتب للتأكيد","إرسال التهاني","اختبار في البريد المحلي","أُرسل للخادم","تم التخطي","للمراجعة","تحقق من القائمة والرسائل ثم أعد المراجعة.","الإرسال غير متاح","صورة غير صالحة أو كبيرة","حتى 500 عنوان مفصولة بفواصل أو مسافات","اختبار محلي دون إرسال خارجي","إرسال فعلي لكل شخص على حدة","استخدام النص الحالي لكل اللغات","لا تُحفظ الصورة والقائمة في المسودة.","التوقف بعد الدفعة","تحقق من حالات التسليم غير المؤكدة قبل المتابعة."],
  ru:["Выберите получателей","Вставить адреса","Список контактов","Все подписчики","Все группы","Клиенты","Потенциальные","В работе","Только подписчики. Отказы и дубликаты исключены.","Изображение по желанию · JPEG или PNG","Удалить","Проверить список","Подходят","Исключены","Введите для подтверждения","Отправить поздравления","Локальная проверка","Передано серверу","Пропущено","Проверить","Проверьте список и тексты, затем повторите проверку.","Отправка недоступна","Ошибка или слишком большое изображение","До 500 адресов через пробел или запятую","Локально · без внешней почты","Реальная отправка · по одному письму","Этот текст для всех языков","Изображение и список не сохраняются в черновике.","Остановить после группы","Проверьте неопределённые результаты перед продолжением."],
  uk:["Виберіть одержувачів","Вставити адреси","Список контактів","Усі підписники","Усі групи","Клієнти","Потенційні","У роботі","Лише підписники. Відмови й дублікати виключено.","Необов’язкове зображення · JPEG або PNG","Вилучити","Перевірити список","Підходять","Виключено","Введіть для підтвердження","Надіслати привітання","Місцева перевірка","Передано серверу","Пропущено","Перевірити","Перевірте список і тексти, потім повторіть перевірку.","Надсилання недоступне","Зображення не читається або завелике","До 500 адрес через пробіл або кому","Локально · без зовнішньої пошти","Реальне надсилання · по одному листу","Цей текст для всіх мов","Зображення і список не зберігаються в чернетці.","Зупинити після групи","Перевірте непідтверджені результати перед продовженням."],
} as const;

async function artwork(file:File) {
  if(!["image/jpeg","image/png"].includes(file.type) || file.size>6_000_000) throw Error();
  const photo=await createImageBitmap(file);
  try {
    const scale=Math.min(1,900/Math.max(photo.width,photo.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.round(photo.width*scale);
    canvas.height=Math.round(photo.height*scale);
    const ctx=canvas.getContext("2d");
    if(!ctx || Math.min(canvas.width,canvas.height)<8) throw Error();
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(photo,0,0,canvas.width,canvas.height);
    const encoded=canvas.toDataURL("image/jpeg",0.82).split(",")[1];
    if(!encoded || encoded.length>380000) throw Error();
    return encoded;
  } finally {photo.close();}
}

type Qualification="all"|"client"|"prospect"|"in_progress";
type Filter={source:"paste";addresses:string[]}|{source:"subscribers"}|{source:"list";id:string;qualification:Qualification};

export default function GreetingsDispatch({locale,messages,selected,onBusy}:{
  locale:GreetingsLocale; messages:GreetingsMessages; selected:GreetingsLocale; onBusy:(busy:boolean)=>void;
}){
  const c=labels[locale];
  const plan={
    fr:["Programmer les vœux","Date et heure à Istanbul","Confirmer la programmation","Annuler","Envois programmés","Aucun envoi réel en mode local.","Choisis une date future dans les deux ans."],
    en:["Schedule greetings","Date and time in Istanbul","Confirm schedule","Cancel","Scheduled greetings","Local mode does not send real email.","Choose a future date within two years."],
    tr:["Kutlamayı planla","İstanbul tarih ve saati","Planlamayı onayla","İptal","Planlanan kutlamalar","Yerel modda gerçek e-posta gönderilmez.","Önümüzdeki iki yıl içinde bir tarih seçin."],
    ar:["جدولة التهنئة","التاريخ والوقت في إسطنبول","تأكيد الجدولة","إلغاء","التهاني المجدولة","لا يتم إرسال بريد فعلي في الوضع المحلي.","اختر موعدًا مستقبليًا خلال عامين."],
    uk:["Запланувати привітання","Дата й час у Стамбулі","Підтвердити розклад","Скасувати","Заплановані привітання","Локально пошта не надсилається.","Виберіть дату протягом наступних двох років."],
    ru:["Запланировать поздравление","Дата и время в Стамбуле","Подтвердить расписание","Отмена","Поздравления по расписанию","В локальном режиме письма не отправляются.","Выберите дату в пределах следующих двух лет."],
  }[locale];
  const states:Record<string,string>={
    fr:{pending:"Programmé",running:"En cours",sent:"Terminé",cancelled:"Annulé",failed:"Échec",uncertain:"À vérifier",expired:"Expiré"},
    en:{pending:"Scheduled",running:"In progress",sent:"Completed",cancelled:"Cancelled",failed:"Failed",uncertain:"Needs review",expired:"Expired"},
    tr:{pending:"Planlandı",running:"İşleniyor",sent:"Tamamlandı",cancelled:"İptal edildi",failed:"Başarısız",uncertain:"Kontrol gerekli",expired:"Süresi doldu"},
    ar:{pending:"مجدول",running:"قيد التنفيذ",sent:"مكتمل",cancelled:"ملغى",failed:"فشل",uncertain:"يحتاج مراجعة",expired:"منتهي الصلاحية"},
    uk:{pending:"Заплановано",running:"Виконується",sent:"Завершено",cancelled:"Скасовано",failed:"Помилка",uncertain:"Потребує перевірки",expired:"Термін минув"},
    ru:{pending:"Запланировано",running:"Выполняется",sent:"Завершено",cancelled:"Отменено",failed:"Ошибка",uncertain:"Требует проверки",expired:"Срок истёк"},
  }[locale];
  const year=new Date(Date.now()+3*3600000).getUTCFullYear();
  const [later,setLater]=useState(false);
  const [when,setWhen]=useState((year+1)+"-01-01T09:00");
  const [saved,setSaved]=useState(false);
  const time=Date.parse(when+":00+03:00");
  const dateOk=!later || (time>Date.now() && time-Date.now()<=2*366*86400000);
  const scheduled=trpc.greetings.scheduled.useQuery(undefined,{refetchOnWindowFocus:false,retry:false});
  const cancel=trpc.greetings.cancelScheduled.useMutation({onSuccess:()=>{void scheduled.refetch()},onError:()=>setFailed(true)});
  const [list,setList]=useState(()=>new URLSearchParams(window.location.search).get("list")??"");
  const [source,setSource]=useState<Filter["source"]>(list?"list":"paste");
  const [qualification,setQualification]=useState<Qualification>("all");
  const [addresses,setAddresses]=useState("");
  const [oneLanguage,setOneLanguage]=useState(false);
  const [image,setImage]=useState<string>();
  const [encoding,setEncoding]=useState(false);
  const [invalidImage,setInvalidImage]=useState(false);
  const [typed,setTyped]=useState("");
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const [result,setResult]=useState<{sent:number;skipped:number;uncertain:number}|null>(null);
  const stop=useRef(false);
  const review=trpc.greetings.reviewAudience.useMutation();
  const send=trpc.greetings.deliverApproved.useMutation();
  const lists=trpc.prospection.listCampaigns.useQuery(undefined,{enabled:source==="list"});
  const audience:Filter=source==="list" ? {source,id:list,qualification} : source==="paste" ?
    {source,addresses:addresses.split(/[;,\s]+/).filter(Boolean)} : {source};
  const content={
    campaignId:"voeux-"+(later?when.slice(0,4):year),sender:greetingsDefaultSender,image,audience,
    scheduledFor:later && dateOk ? new Date(time).toISOString() : undefined,
    messages:oneLanguage ? Object.fromEntries(greetingsLocales.map(l=>[l,messages[selected]])) as GreetingsMessages : messages,
  };
  const snapshot=JSON.stringify(content);
  const preview=JSON.stringify(review.variables)===snapshot ? review.data : undefined;
  const blocked=busy || review.isPending || encoding;
  const valid=source==="list" ? lists.data?.some(l=>l.id===list) : audience.source!=="paste" || (audience.addresses.length>0 && audience.addresses.length<=500);
  const confirm=preview && dateOk && typed.trim()===preview.phrase && preview.total>0 && preview.mode!=="off";
  async function submit(){
    if(!preview || !confirm || blocked) return;
    stop.current=false;
    setBusy(true); onBusy(true); setFailed(false);setSaved(false);
    const stats={sent:0,skipped:0,uncertain:0};
    setResult({...stats});
    try {
      let offset:number|null=0;
      while(offset!==null && !stop.current){
        const part:{sent:number;skipped:number;uncertain:number;next:number|null;scheduled?:string}=await send.mutateAsync({...content,signature:preview.signature,expires:preview.expires,typed,offset});
        if(part.scheduled){setSaved(true);setResult(null);await scheduled.refetch();break;}
        stats.sent+=part.sent; stats.skipped+=part.skipped; stats.uncertain+=part.uncertain;
        setResult({...stats});
        offset=part.next;
      }
    } catch { setFailed(true); }
    finally {review.reset(); setTyped(""); setBusy(false); onBusy(false);}
  }
  return <div className="mt-5 space-y-3 rounded-xl border border-paper/20 p-4 text-sm">
    <fieldset disabled={blocked} className="min-w-0 space-y-3" onChange={()=>{setFailed(false);setSaved(false);setResult(null);review.reset();setTyped("");}}>
      <legend className="mb-2 font-semibold">{c[0]}</legend>
      <select className="select w-full bg-white text-ink" aria-label={c[0]} value={source} onChange={e=>setSource(e.target.value as Filter["source"])}>
        <option value="paste">{c[1]}</option><option value="list">{c[2]}</option><option value="subscribers">{c[3]}</option>
      </select>
      {source==="paste" && <textarea className="input min-h-24 w-full" aria-label={c[1]} placeholder={c[23]} dir="ltr" maxLength={128000}
         value={addresses} onChange={e=>setAddresses(e.target.value)}/>}
      {source==="list" && <>
        <select className="select w-full bg-white text-ink" aria-label={c[2]} value={list} onChange={e=>setList(e.target.value)}>
          <option value="">—</option>{lists.data?.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <select className="select w-full bg-white text-ink" aria-label={c[4]} value={qualification} onChange={e=>setQualification(e.target.value as Qualification)}>
          <option value="all">{c[4]}</option><option value="client">{c[5]}</option><option value="prospect">{c[6]}</option><option value="in_progress">{c[7]}</option>
        </select>
      </>}
      <p className="text-paper/80">{c[8]}</p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={oneLanguage} onChange={e=>setOneLanguage(e.target.checked)}/>{c[26]} ({selected.toUpperCase()})</label>
      <label className="block">{c[9]}<input type="file" className="mt-1 block max-w-full" accept="image/png,image/jpeg" onChange={async e=>{
        const file=e.currentTarget.files?.[0]; e.currentTarget.value="";
        if(!file) return;
        setImage(undefined);setEncoding(true);setInvalidImage(false);
        try {setImage(await artwork(file));}catch{setInvalidImage(true);}finally{setEncoding(false);}
      }}/></label>
      {image && <img className="max-h-64 max-w-full rounded" alt={c[9]} src={"data:image/jpeg;base64,"+image}/>}
      {invalidImage && <p role="alert">{c[22]}</p>}
      {(image||invalidImage) && <button type="button" className="underline" onClick={()=>{setImage(undefined);setInvalidImage(false);review.reset();setTyped("");}}>{c[10]}</button>}
      <p className="text-xs text-paper/80">{c[27]}</p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={later} onChange={e=>{setLater(e.target.checked);setSaved(false)}}/>{plan[0]}</label>
      {later && <label className="block">{plan[1]} (UTC+3)
        <input type="datetime-local" className="input mt-1 block w-full" value={when} onChange={e=>setWhen(e.target.value)}/>
        {!dateOk && <span role="alert">{plan[6]}</span>}
      </label>}
      <button type="button" className="btn btn--primary btn--sm" disabled={!valid || invalidImage || !dateOk} onClick={()=>{setTyped("");setFailed(false);setResult(null);setSaved(false);review.mutate(content);}}>{c[11]}</button>
    </fieldset>
    {(failed||review.isError||scheduled.isError||lists.isError && source==="list") && <p role="alert" className="text-amber-200">{c[20]}</p>}
    {preview && <div className="space-y-3" aria-live="polite">
      <b>{c[12]} {preview.total} · {c[13]} {preview.excluded}</b>
      <p>{Object.entries(preview.counts).map(([l,n])=>l.toUpperCase()+" "+n).join(" · ")}</p>
      <p className="text-amber-200">{preview.mode==="off"?c[21]:preview.mode==="local"?(later?plan[5]:c[24]):c[25]}</p>
      {preview.total>0 && preview.mode!=="off" && <>
        <p className="select-all rounded bg-paper/10 p-3" dir="auto">{preview.phrase}</p>
        <label className="block">{c[14]}<input className="input w-full" dir="auto" autoComplete="off" disabled={busy} value={typed} onChange={e=>setTyped(e.target.value)}/></label>
        <button type="button" className="btn btn--primary" disabled={!confirm||blocked} onClick={()=>void submit()}>{later?plan[2]:preview.mode==="local"?c[16]:c[15]}</button>
      </>}
    </div>}
    {busy && <button type="button" className="underline" onClick={()=>{stop.current=true;}}>{c[28]}</button>}
    {saved && <p role="status">✓ {plan[4]}</p>}
    {scheduled.data && scheduled.data.length>0 && <section className="space-y-2 border-t border-paper/20 pt-3">
      <h3 className="font-semibold">{plan[4]} · UTC+3</h3>
      {scheduled.data.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-2">
        <span>{item.campaign} · {new Date(item.due).toLocaleString(locale,{timeZone:"Europe/Istanbul"})} · {item.sent}/{item.total} · {states[item.status] ?? states.uncertain}</span>
        {item.status==="pending" && <button type="button" className="btn btn--ghost btn--sm" disabled={cancel.isPending||busy} onClick={()=>cancel.mutate({id:item.id})}>{plan[3]}</button>}
      </div>)}
    </section>}
    {result && <p role="status">{c[17]} {result.sent} · {c[18]} {result.skipped} · {c[19]} {result.uncertain} {result.uncertain>0 && c[29]}</p>}
  </div>;
}
