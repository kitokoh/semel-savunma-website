import { MagnifiedPhoto } from "@/components/MagnifiedPhoto";
import { DownloadOriginal, FrameAdjustments, VideoFrame } from "./StudioMedia";
import { canActivateProduct } from "../../../../shared/product-translations";
import {useEffect,useRef,useState} from "react";
import {Camera,Printer,ScanLine,Sparkles,Upload,X} from "lucide-react";
import {trpc} from "@/_core/trpc";
import {useI18n} from "@/i18n/I18nProvider";
import {layouts,labelSvg,outputLabel,labelCodesFit,type LabelLayout,type LabelData} from "@/lib/catalogue-labels";

const messages = {
 fr:["Photo + NSN","Étiquettes","Générer","Prendre une photo","Importer","Deuxième pièce (en bas)","Préparer avec l’IA","Nettoyage local","Avant","Aperçu","Publier","J’ai vérifié les numéros, le marquage et les droits sur cette photo.","Créer une fiche","Ajouter en galerie","Modèles","Imprimer","Enregistrer","Historique","Demander à l’IA","Configurer OpenAI","Effacer la clé","Envoyer la photo à OpenAI pour retouche et suggestion des noms. Des frais API peuvent s’appliquer.","Ajouter le marquage SEMEL","Choisir une fiche","Vérifiez les données et réessayez.","Le NSN doit contenir 13 chiffres.","Nom","Enregistré","Fermer","Nouvelle image","Clé enregistrée","Clé requise pour l’IA","Rechercher","Photo du haut","Risque de doublon ou fiche inactive","Aucune fiche","Générer une petite étiquette pour…","Utiliser l’original"],
 tr:["Fotoğraf + NSN","Etiketler","Oluştur","Fotoğraf çek","Dosya seç","İkinci parça (altta)","Yapay zekâ ile hazırla","Yerel düzenleme","Önce","Önizleme","Yayımla","Numaraları, işaretleri ve fotoğraf kullanım haklarını doğruladım.","Yeni ürün","Galeriye ekle","Şablonlar","Yazdır","Kaydet","Geçmiş","Yapay zekâya sor","OpenAI ayarları","Anahtarı kaldır","Düzenleme ve ad önerileri için fotoğrafı OpenAI’a gönder. API ücreti uygulanabilir.","SEMEL etiketi ekle","Ürün seç","Bilgileri kontrol edip tekrar deneyin.","NSN 13 rakam olmalıdır.","Ad","Kaydedildi","Kapat","Yeni görsel","Anahtar kayıtlı","Yapay zekâ için anahtar gerekli","Ara","Üstteki parça","Mükerrer veya pasif ürün","Ürün bulunamadı","Küçük bir etiket oluştur…","Orijinali kullan"],
 en:["Photo + NSN","Labels","Generate","Take photo","Import","Second part (bottom)","Prepare with AI","Local cleanup","Before","Preview","Publish","I verified the numbers, markings and image rights.","New product","Add to gallery","Templates","Print","Save","History","Ask AI","OpenAI settings","Remove key","Send photo to OpenAI for editing and suggested names. API charges may apply.","Add SEMEL labels","Select product","Check your entries and try again.","Enter a 13-digit NSN.","Name","Saved","Close","New image","Key saved","AI requires a key","Search","Upper part","Duplicate or inactive product","No product","Make a small label for…","Use original"],
 ar:["صورة + NSN","الملصقات","إنشاء","التقاط صورة","استيراد","القطعة الثانية (أسفل)","تحضير بالذكاء الاصطناعي","تنظيف محلي","قبل","معاينة","نشر","تحققت من الأرقام والعلامات وحقوق استخدام الصورة.","منتج جديد","إضافة إلى المعرض","القوالب","طباعة","حفظ","السجل","اسأل الذكاء الاصطناعي","إعدادات OpenAI","حذف المفتاح","إرسال الصورة إلى OpenAI للتحرير واقتراح أسماء. قد تُطبّق رسوم.","إضافة ملصق SEMEL","اختر المنتج","تحقق من البيانات وحاول مجددًا.","أدخل 13 رقمًا.","الاسم","تم الحفظ","إغلاق","صورة جديدة","المفتاح محفوظ","الذكاء الاصطناعي يحتاج مفتاحًا","بحث","القطعة العلوية","منتج مكرر أو غير نشط","لا يوجد منتج","أنشئ ملصقًا صغيرًا…","استخدم الأصل"],
 ru:["Фото + NSN","Этикетки","Создать","Снять фото","Загрузить","Вторая деталь (снизу)","Подготовить с ИИ","Локальная обработка","До","Просмотр","Опубликовать","Я проверил номера, маркировку и права на фото.","Новый товар","В галерею","Шаблоны","Печать","Сохранить","История","Спросить ИИ","Настроить OpenAI","Удалить ключ","Отправить фото в OpenAI для обработки и подбора названий. Возможна оплата API.","Добавить этикетки SEMEL","Выбрать товар","Проверьте данные и повторите.","Введите 13 цифр NSN.","Название","Сохранено","Закрыть","Новое фото","Ключ сохранён","Для ИИ нужен ключ","Поиск","Верхняя деталь","Дубликат или неактивный товар","Товар не найден","Создать небольшую этикетку…","Использовать оригинал"],
 uk:["Фото + NSN","Етикетки","Створити","Зробити фото","Завантажити","Друга деталь (внизу)","Підготувати з ШІ","Локальна обробка","До","Перегляд","Опублікувати","Я перевірив номери, маркування та права на фото.","Новий товар","До галереї","Шаблони","Друк","Зберегти","Історія","Запитати ШІ","Налаштувати OpenAI","Видалити ключ","Надіслати фото до OpenAI для обробки та пропозицій назв. Можлива плата за API.","Додати етикетки SEMEL","Вибрати товар","Перевірте дані й повторіть.","Введіть 13 цифр NSN.","Назва","Збережено","Закрити","Нове фото","Ключ збережено","Для ШІ потрібен ключ","Пошук","Верхня деталь","Дублікат або неактивний товар","Товар не знайдено","Створити малу етикетку…","Використати оригінал"],
};

const names=["nameTr","nameFr","nameEn","nameAr","nameRu","nameUk"] as const;
const families=["hydraulique","mecanique","electromecanique","transmission","structure","logiciel"] as const;
const specs=["specTr","specFr","specEn","specAr","specRu","specUk"] as const;
const fresh=()=>({nameTr:"",nameFr:"",nameEn:"",nameAr:"",nameRu:"",nameUk:"",specTr:"",specFr:"",specEn:"",specAr:"",specRu:"",specUk:"",category:"mecanique" as typeof families[number]});
const clean=(s:string)=>s.trim().replace(/^(\d{4})(\d{2})(\d{3})(\d{4})$/,"$1-$2-$3-$4");
const pattern=/^\d{4}-\d{2}-\d{3}-\d{4}$/;
const btn="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-white/25 bg-white/5 px-3 py-2 text-sm font-medium hover:bg-white/15 disabled:opacity-45";
const primary=btn+" !bg-blue-600 hover:!bg-blue-500";
const field="block w-full rounded-md border border-white/20 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-sky-400";
const api=trpc.catalogueStudio;
type Mode="photo"|"label";

const labelCopy={
 fr:["Options d’impression","Lot","N° de série","Emplacement","Code-barres","Contenu QR","Marge","Largeur","Hauteur","Renseignez seulement les données vérifiées. Laissez les dimensions vides pour utiliser le modèle."],
 en:["Print options","Lot","Serial number","Location","Barcode","QR content","Margin","Width","Height","Enter verified data only. Leave dimensions empty to use the template."],
 tr:["Baskı seçenekleri","Parti","Seri numarası","Konum","Barkod","QR içeriği","Kenar boşluğu","Genişlik","Yükseklik","Yalnızca doğrulanmış verileri girin. Şablonu kullanmak için ölçüleri boş bırakın."],
 ar:["خيارات الطباعة","الدفعة","الرقم التسلسلي","الموقع","الرمز الشريطي","محتوى QR","الهامش","العرض","الارتفاع","أدخل المعلومات المؤكدة فقط. اترك الأبعاد فارغة لاستخدام القالب."],
 ru:["Параметры печати","Партия","Серийный номер","Место хранения","Штрихкод","Содержимое QR","Отступ","Ширина","Высота","Указывайте только проверенные данные. Для размеров шаблона оставьте поля пустыми."],
 uk:["Параметри друку","Партія","Серійний номер","Місце зберігання","Штрихкод","Вміст QR","Поле","Ширина","Висота","Вводьте лише перевірені дані. Щоб використати розміри шаблону, залиште поля порожніми."],
} as const;

// Messages d'échec de l'atelier photo, dans les trois langues de travail.
const failCopy={
 fr:{permission:"Action refusée : votre compte n’a pas les droits pour cette opération. Aucune photo n’a été publiée.",provider:"Le fournisseur d’images est momentanément indisponible. La photo d’origine est conservée : réessayez plus tard."},
 tr:{permission:"İşlem reddedildi: hesabınızın bu işlem için yetkisi yok. Hiçbir fotoğraf yayımlanmadı.",provider:"Görsel sağlayıcısı geçici olarak kullanılamıyor. Orijinal fotoğraf korunuyor: daha sonra tekrar deneyin."},
 en:{permission:"Action refused: your account is not allowed to do this. No photo was published.",provider:"The image provider is temporarily unavailable. The original photo is kept: try again later."},
} as const;
const providerError=(e:unknown)=>{
 const error=e as {data?:{code?:string;httpStatus?:number};message?:string}|null|undefined;
 return error?.data?.code==="BAD_GATEWAY"||error?.data?.httpStatus===502||error?.message==="CATALOGUE_PREVIEW_UNAVAILABLE";
};
const deniedError=(e:unknown)=>{
 const error=e as {data?:{code?:string;httpStatus?:number}|null;message?:string}|null|undefined;
 return error?.data?.code==="FORBIDDEN"||error?.data?.code==="UNAUTHORIZED"||error?.data?.httpStatus===401||error?.data?.httpStatus===403;
};

export function StudioButtons(){
 const {locale}=useI18n(), m=messages[locale];
 const [mode,open]=useState<Mode|null>(null);
 return <div className="flex flex-wrap gap-2">
   <button type="button" className={btn} onClick={()=>open("photo")}><Camera size={16}/>{m[0]}</button>
   <button type="button" className={btn} onClick={()=>open("label")}><Printer size={16}/>{m[1]}</button>
   {mode&&<Studio mode={mode} close={()=>open(null)}/>}
 </div>;
}
function Studio({mode,close}:{mode:Mode;close:()=>void}){
 const {locale,t}=useI18n(),m=messages[locale],isPhoto=mode==="photo";
 const modal=useRef<HTMLDialogElement>(null);
 useEffect(()=>{modal.current?.showModal()},[]);
 const status=api.status.useQuery(),config=api.configure.useMutation({gcTime:0});
 const [model,setModel]=useState<"gpt-image-2.5-flare"|"gpt-image-2.5-sunburst"|"gpt-image-2">("gpt-image-2.5-flare");
 useEffect(()=>{if(status.data)setModel(status.data.model)},[status.data]);
 const [key,setKey]=useState("");
 const [ref1,setRef1]=useState(""),[ref2,setRef2]=useState("");
 const codes=[clean(ref1),...(isPhoto&&ref2.trim()?[clean(ref2)]:[])];
 const valid=codes.every(c=>pattern.test(c)) && new Set(codes).size===codes.length;
 const [term,setTerm]=useState("");
 useEffect(()=>{
   const timer=setTimeout(()=>setTerm(ref1.trim()),280);
   return ()=>clearTimeout(timer);
 },[ref1]);
 const byText=!isPhoto&&!valid&&ref1.trim().length>=2;
 const search=api.findProduct.useQuery(term,{enabled:byText&&term===ref1.trim(),retry:false});
 const info=api.lookup.useQuery(codes,{enabled:valid,retry:false});
 const archive=api.labels.useQuery(undefined,{enabled:!isPhoto,retry:false});
 const save=api.saveLabel.useMutation(),style=api.layout.useMutation();
 const preview=api.prepare.useMutation({gcTime:0,retry:false}),publish=api.publish.useMutation({gcTime:0,retry:false});
 const copy=failCopy[locale as keyof typeof failCopy]??failCopy.fr;
 const utils=trpc.useUtils();
 const [selected,setSelected]=useState<string[]>([]);
 const [draft,setDraft]=useState([fresh(),fresh()]);
 const [original,setOriginal]=useState(""),[edited,setEdited]=useState("");
 const [mark,setMark]=useState(true),[approved,setApproved]=useState(false);
 const [template,setTemplate]=useState<LabelLayout>("semel"),[prompt,setPrompt]=useState("");
 const [error,setError]=useState(""),[success,setSuccess]=useState("");
 const [busy,setBusy]=useState(false),[label,setLabel]=useState<LabelData|null>(null);
 const [opt,setOpt]=useState({lot:"",serial:"",location:"",barcode:"",qr:"",marginMm:"",widthMm:"",heightMm:""});
 const [done,setDone]=useState<string[]>([]);
 const groups=valid?info.data:byText&&term===ref1.trim()&&search.data?[{nsn:term,matches:search.data}]:undefined;
 const choices=groups?.map((g,i)=>g.matches.length===1&&g.matches[0].available?g.matches[0]:g.matches.find(r=>r.id===selected[i]&&r.available));
 const picked=choices?.[0];
 const [sourceVersion,resetSource]=useState(0);
 const ready=!!groups?.length&&groups.every((g,i)=>g.matches.length?!!choices?.[i]:!!draft[i].nameTr.trim()&&!!draft[i].nameFr.trim()&&!!draft[i].nameAr.trim()&&canActivateProduct({...draft[i],nsn:g.nsn}));
 function invalidate(clearNames=true){
   setApproved(false);setEdited("");setDone([]);setError("");setSuccess("");setLabel(null);
   if(clearNames){setSelected([]);setDraft([fresh(),fresh()])}
 }
 async function run(task:()=>Promise<void>){
   if(busy)return;
   setError("");setSuccess("");setBusy(true);
   try{await task()}catch(e){setError(providerError(e)?copy.provider:deniedError(e)?copy.permission:m[24])}finally{setBusy(false)}
 }
 async function configure(remove:boolean){
   try{
    await config.mutateAsync({key:remove?undefined:key.trim()||undefined,model,remove});
    await status.refetch();setSuccess(m[27])
   }finally{config.reset();setKey("")}
 }
 async function file(f:File){
   if(!["image/png","image/jpeg","image/webp"].includes(f.type)||!f.size||f.size>8388608)throw Error();
   const image=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onerror=reject;r.onload=()=>resolve(String(r.result));r.readAsDataURL(f)});
   const check=new Image();check.src=image;await check.decode();
   chooseImage(image);
 }
 function chooseImage(image:string){
   invalidate(false);setOriginal(image);resetSource(n=>n+1);
 }
 async function prepare(kind:"ai"|"local"){
   const response=await preview.mutateAsync({image:original,codes,labels:mark,mode:kind});
   setApproved(false);setEdited(response.image);
   setDraft(current=>current.map((d,i)=>{
    const suggestion=response.items.find(s=>s.nsn===codes[i]);
    if(!suggestion||names.some(k=>d[k]))return d;
    return {...d,...suggestion};
   }));
   preview.reset();
 }
 async function apply(){
   if(!groups?.length||!ready||!approved||!edited)return;
   const result=await publish.mutateAsync({approved:true,image:edited,items:groups.map((g,i)=>{
     const match=choices?.[i];
     return {...draft[i],nsn:g.nsn,id:match?.id??null};
   })});
   setDone(result.codes);setApproved(false);publish.reset();
   await Promise.all([utils.products.invalidate(),utils.cms.publicMedia.invalidate(),utils.catalogueStudio.lookup.invalidate()]);
 }
 async function design(useAI:boolean){
   if(!picked)return;
   const layout=useAI?await style.mutateAsync(prompt):template;
   setTemplate(layout);
   setLabel({code:picked.code,title:picked.nameTr,nsn:clean(picked.nsn?.replace(/[-.\s]/g,"")??""),template:layout,
    optional:{lot:opt.lot.trim()||undefined,serial:opt.serial.trim()||undefined,location:opt.location.trim()||undefined,
      barcode:opt.barcode.trim()||undefined,qr:opt.qr.trim()||undefined},
    marginMm:opt.marginMm===""?undefined:Number(opt.marginMm),
    sizeMm:opt.widthMm!==""&&opt.heightMm!==""?{width:Number(opt.widthMm),height:Number(opt.heightMm)}:undefined});
 }
 const fields=labelCopy[locale];
 const within=(s:string,min:number,max:number)=>/^\d+$/.test(s)&&Number(s)>=min&&Number(s)<=max;
 const dimensionsOk=(!opt.marginMm||within(opt.marginMm,0,10))&&
   ((!opt.widthMm&&!opt.heightMm)||(within(opt.widthMm,20,300)&&within(opt.heightMm,20,300)));
 const codesOk=!label||labelCodesFit(label);
 const codeHint={
   fr:"Code illisible à cette taille. Agrandissez l’étiquette ou raccourcissez le code. Le Code 128 exige des caractères ASCII imprimables.",
   tr:"Kod bu boyutta okunamıyor. Etiketi büyütün veya kodu kısaltın. Code 128 için yalnızca yazdırılabilir ASCII karakterleri kullanın.",
   en:"Code cannot be printed at this size. Enlarge the label or shorten the code. Code 128 needs printable ASCII.",
   ru:"Увеличьте этикетку или сократите код. Для Code 128 допустимы только печатные символы ASCII.",
   uk:"Збільште етикетку або скоротіть код. Для Code 128 дозволено лише друковані символи ASCII.",
   ar:"كبّر الملصق أو اختصر الرمز. استخدم أحرف ASCII القابلة للطباعة فقط لرمز Code 128.",
 }[locale];
 return <dialog ref={modal} aria-labelledby="studio-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}
    className="fixed inset-0 m-auto max-h-[93dvh] w-[min(96vw,860px)] max-w-none overflow-y-auto rounded-xl border border-white/15 bg-[#101e33] p-0 text-white shadow-2xl backdrop:bg-slate-950/75">
  <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#101e33] px-5 py-4">
    <h2 id="studio-title" className="flex items-center gap-3 text-xl font-semibold"><ScanLine className="text-sky-300"/>{m[isPhoto?0:1]}</h2>
    <button type="button" className={btn} aria-label={m[28]} disabled={busy} onClick={close}><X size={17}/></button>
  </header>
  <fieldset disabled={busy} aria-busy={busy} className="m-0 min-w-0 space-y-5 p-4 text-sm sm:p-6">
   <div className="grid gap-3 sm:grid-cols-2">
     <label className="space-y-2"><span>{isPhoto?"NSN":m[32]+" · NSN / P/N / "+m[26]} {isPhoto&&ref2?" · "+m[33]:""}</span>
       <input className={field} dir="ltr" value={ref1} maxLength={isPhoto?16:90} placeholder="2520-01-061-5766" onChange={e=>{invalidate();setRef1(e.target.value)}}/></label>
     {isPhoto?<label className="space-y-2"><span>NSN · {m[5]}</span>
       <input className={field} dir="ltr" value={ref2} maxLength={16} placeholder="2520-01-067-8933" onChange={e=>{invalidate();setRef2(e.target.value)}}/></label>
       :<label className="space-y-2"><span>{m[14]}</span>
       <select className={field} value={template} onChange={e=>{setTemplate(e.target.value as LabelLayout);setLabel(null)}}>
         {Object.entries(layouts).map(([k,v])=><option key={k} value={k}>SEMEL · {v.width} × {v.height} mm</option>)}
       </select></label>}
   </div>
   {!isPhoto&&<details className="rounded-lg border border-white/15 bg-black/10 p-3">
     <summary className="cursor-pointer text-sky-200">{fields[0]} · {fields[1]}, {fields[2]}, {fields[4]}, QR</summary>
     <div className="mt-3 grid gap-2 sm:grid-cols-3">
       {(["lot","serial","location","barcode","qr","marginMm","widthMm","heightMm"] as const).map((k,i)=>
         <label key={k} className="space-y-1 text-xs text-white/70">{fields[i+1]}{i>=5?" (mm)":i===3?" (Code 128)":""}
           <input className={field} dir="auto" value={opt[k]} maxLength={k==="qr"?300:k==="barcode"?90:i>=5?3:60}
             inputMode={k==="marginMm"||k==="widthMm"||k==="heightMm"?"numeric":undefined}
             onChange={e=>{setOpt(v=>({...v,[k]:e.target.value}));setLabel(null)}}/>
         </label>)}
     </div>
     <p className="mt-2 text-xs text-white/65">{fields[9]}</p>
   </details>}
   {!isPhoto&&!dimensionsOk&&<p role="alert" className="text-amber-200">{fields[7]} × {fields[8]} · 20–300 mm · {fields[6]} · 0–10 mm</p>}
   {isPhoto&&ref1&&!valid&&<p className="text-amber-200">{m[25]}</p>}
   {((valid&&info.isFetching)||(byText&&search.isFetching))&&<p>{m[32]}…</p>}
   {((valid&&info.error)||(byText&&search.error))&&<p role="alert">{deniedError((valid?info.error:search.error))?copy.permission:m[24]}</p>}
   {groups?.map((g,i)=><div key={g.nsn} className="rounded-lg border border-white/15 bg-black/10 p-3">
     <div className="flex flex-wrap items-center justify-between gap-2">
       <strong dir="ltr" className="font-mono text-sky-200">{g.nsn}</strong>
       <span>{g.matches.length?(choices?.[i]?isPhoto?m[13]:"✓":isPhoto?(g.matches.length>1?m[23]:m[34]):m[34]):isPhoto?m[12]:m[35]}</span>
     </div>
     {g.matches.length>0?<div className="mt-2 flex flex-wrap items-center gap-3">
        {choices?.[i]?.imageKey&&<MagnifiedPhoto src={choices[i]?.imageKey??""} className="size-14 rounded bg-white object-contain" alt=""/>}
        <select aria-label={m[23]} className={field+" min-w-0 flex-1"} value={choices?.[i]?.id??""}
          onChange={e=>{const copy=[...selected];copy[i]=e.target.value;setSelected(copy);setLabel(null);setApproved(false)}}>
          <option value="">{m[23]}</option>
          {g.matches.map(r=><option key={r.id} value={r.id} disabled={!r.available}>{r.code} · {r.nameTr}</option>)}
        </select>
       </div>:isPhoto&&<div className="mt-3 grid gap-2 sm:grid-cols-2">
          <select className={field+" sm:col-span-2"} aria-label={t("cat.title1")} value={draft[i].category} onChange={e=>{setDraft(old=>old.map((d,j)=>i===j?{...d,category:e.target.value as typeof d.category}:d));setApproved(false)}}>
            {families.map(c=><option value={c} key={c}>{t(`cat.cat.${c}` as "cat.cat.mecanique")}</option>)}
          </select>
          {names.map(k=><input key={k} className={field} value={draft[i][k]} maxLength={160} dir="auto"
            aria-label={m[26]+" "+k.slice(-2)} placeholder={m[26]+" · "+k.slice(-2).toUpperCase()+(["nameTr","nameFr","nameAr"].includes(k)?" *":"")}
            onChange={e=>{const value=e.target.value;setDraft(old=>old.map((d,j)=>i===j?{...d,[k]:value}:d));setApproved(false)}}/>)}
          <p className="sm:col-span-2 text-sky-100">{{
            fr:"Renseignez la description dans au moins une langue où le nom est complet.",
            tr:"Adın girildiği en az bir dilde açıklama ekleyin.",
            en:"Add a description in at least one language with a completed product name.",
            ar:"أضف وصفًا بلغة واحدة على الأقل أدخلت بها اسم المنتج.",
            ru:"Добавьте описание хотя бы на одном языке с заполненным названием.",
            uk:"Додайте опис хоча б однією мовою із заповненою назвою.",
          }[locale]}</p>
          {specs.map(k=><textarea key={k} className={field} rows={2} value={draft[i][k]} maxLength={2000} dir="auto"
            aria-label={t("adm.spec")+" "+k.slice(-2)} placeholder={t("adm.spec")+" · "+k.slice(-2).toUpperCase()}
            onChange={e=>{const value=e.target.value;setDraft(old=>old.map((d,j)=>i===j?{...d,[k]:value}:d));setApproved(false)}}/>)}
        </div>}
   </div>)}
   {isPhoto?<>{!done.length&&<>
     <div className="flex flex-wrap items-center gap-2">
       {[true,false].map(capture=><label className={btn+" relative cursor-pointer focus-within:ring-2"} key={String(capture)}>
        {capture?<Camera size={17}/>:<Upload size={17}/>}{m[capture?3:4]}
        <input type="file" className="absolute inset-0 w-full cursor-pointer opacity-0" accept="image/png,image/jpeg,image/webp"
          capture={capture?"environment":undefined} onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void run(()=>file(f))}}/>
       </label>)}
       <small className="text-white/65">JPEG · PNG · WebP · 8 MiB</small>
       <VideoFrame key={sourceVersion} onPicking={()=>{invalidate(false);setOriginal("")}} onSelect={chooseImage}/>
     </div>
     {original&&<>
       <div className="grid gap-3 sm:grid-cols-2">{[original,edited].map((src,i)=>src&&<figure key={i}>
         <figcaption className="mb-2 text-white/70">{m[8+i]}</figcaption>
         <MagnifiedPhoto className="max-h-80 w-full rounded-md bg-black/15 object-contain" src={src} alt={m[8+i]}/>
       </figure>)}</div>
       <FrameAdjustments key={sourceVersion} original={original} onChange={image=>{setApproved(false);setEdited(image)}}/>
       <label className="flex items-center gap-2"><input type="checkbox" checked={mark} onChange={e=>{invalidate(false);setMark(e.target.checked)}}/>{m[22]}</label>
       <p className="text-xs text-sky-100">{m[21]}</p>
       <div className="flex flex-wrap gap-2">
         <button className={primary} disabled={!status.data?.configured||!valid} onClick={()=>void run(()=>prepare("ai"))}><Sparkles size={16}/>{m[6]}</button>
         <button className={btn} disabled={!valid} onClick={()=>void run(()=>prepare("local"))}>{m[7]}</button>
         <button className={btn} onClick={()=>{setEdited(original);setApproved(false)}}>{m[37]}</button>
       </div>
       {edited&&<>
         <label className="flex gap-3"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>{m[11]}</label>
         <button disabled={!approved||!ready} className={primary} onClick={()=>void run(apply)}>{m[10]} · {codes.length}</button>
       </>}
     </>}
    </>}
    {done.length>0&&<div className="flex flex-wrap items-center gap-3 text-emerald-300">{m[27]}
      {original&&<DownloadOriginal original={original}/>}
      {done.map(code=><a className="underline" key={code} href={`/${locale}/urun/${encodeURIComponent(code)}`} target="_blank" rel="noopener">{code} ↗</a>)}
      <button className={btn} onClick={()=>{invalidate();setOriginal("");setRef1("");setRef2("")}}>{m[29]}</button></div>}
   </>:<>
    <div className="flex flex-wrap gap-2">
      <button className={primary} disabled={!picked||!dimensionsOk} onClick={()=>void run(()=>design(false))}>{m[2]}</button>
      <input aria-label={m[18]} className={field+" min-w-40 flex-1"} value={prompt} maxLength={300} placeholder={m[36]}
        onChange={e=>{setPrompt(e.target.value);setLabel(null);const match=e.target.value.match(/\b(?:\d{4}-\d{2}-\d{3}-\d{4}|\d{13})\b/);if(match&&clean(match[0])!==clean(ref1)){invalidate();setRef1(match[0])}}}/>
      <button className={btn} disabled={!picked||!dimensionsOk||prompt.trim().length<2||!status.data?.configured}
        onClick={()=>void run(()=>design(true))}><Sparkles size={16}/>{m[18]}</button>
    </div>
    {!codesOk&&<p role="alert" className="rounded-lg bg-amber-100 p-3 text-amber-950">{codeHint}</p>}
    {label&&codesOk&&<div className="space-y-3">
      <div className="mx-auto max-w-md overflow-hidden rounded-md bg-white [&_svg]:h-auto [&_svg]:w-full"
        dangerouslySetInnerHTML={{__html:labelSvg(label,"/images/logo-semel-mark.png")}}/>
      <div className="flex flex-wrap justify-center gap-2">
        <button className={primary} onClick={()=>void run(()=>outputLabel(label,true))}><Printer size={16}/>{m[15]}</button>
        <button className={btn} onClick={()=>void run(()=>outputLabel(label,false))}>↓ SVG</button>
        {picked&&picked.code===label.code&&<button className={btn} onClick={()=>void run(async()=>{await save.mutateAsync({id:picked.id,nsn:label.nsn,template:label.template,
          lot:opt.lot.trim()||undefined,serial:opt.serial.trim()||undefined,location:opt.location.trim()||undefined,
          barcode:opt.barcode.trim()||undefined,qr:opt.qr.trim()||undefined,
          marginMm:opt.marginMm===""?undefined:Number(opt.marginMm),
          widthMm:opt.widthMm===""?undefined:Number(opt.widthMm),heightMm:opt.heightMm===""?undefined:Number(opt.heightMm)});await archive.refetch();setSuccess(m[27])})}>{m[16]}</button>}
      </div>
    </div>}
    <details><summary className="cursor-pointer text-sky-200">{m[17]} · {archive.data?.length??0}</summary>
      {archive.isError&&<p>{m[24]}</p>}
      <div className="mt-2 grid max-h-60 gap-1 overflow-auto">{archive.data?.map(a=><button key={a.id} className={btn+" justify-start"} onClick={()=>{setLabel({code:a.code,nsn:a.nsn,title:a.title,template:a.template,
            optional:{lot:a.lot??undefined,serial:a.serial??undefined,location:a.location??undefined,barcode:a.barcode??undefined,qr:a.qr??undefined},
            marginMm:a.marginMm??undefined,sizeMm:a.widthMm!=null&&a.heightMm!=null?{width:a.widthMm,height:a.heightMm}:undefined});
          setOpt({lot:a.lot??"",serial:a.serial??"",location:a.location??"",barcode:a.barcode??"",qr:a.qr??"",marginMm:a.marginMm==null?"":String(a.marginMm),widthMm:a.widthMm==null?"":String(a.widthMm),heightMm:a.heightMm==null?"":String(a.heightMm)});
          setTemplate(a.template);setRef1(a.nsn||a.code);setSelected([])}}>{a.nsn} · {a.title} · {a.widthMm!=null&&a.heightMm!=null?`${a.widthMm} × ${a.heightMm} mm`:layouts[a.template].width+" mm"}</button>)}</div>
    </details>
   </>}
   <div className="border-t border-white/15 pt-4">
    <p className="mb-2 text-xs text-white/65">OpenAI · {status.data?.configured?m[30]:m[31]}</p>
    {status.data?.canManage&&<details>
      <summary className="cursor-pointer">{m[19]}</summary>
      <div className="mt-3 flex flex-wrap gap-2">
        <select className={field} value={model} onChange={e=>setModel(e.target.value as typeof model)}>
          {["gpt-image-2.5-flare","gpt-image-2.5-sunburst","gpt-image-2"].map(s=><option key={s}>{s}</option>)}
        </select>
        <input type="password" className={field+" min-w-40 flex-1"} value={key} autoComplete="new-password" placeholder="OpenAI API · sk-…" onChange={e=>setKey(e.target.value)}/>
        <button className={btn} disabled={!key&&!status.data.configured} onClick={()=>void run(()=>configure(false))}>{m[16]}</button>
        {status.data.configured&&<button className={btn} onClick={()=>{if(confirm(m[20]+" ?"))void run(()=>configure(true))}}>{m[20]}</button>}
      </div>
    </details>}
   </div>
  </fieldset>
  {(busy||error||success)&&<div role={error?"alert":"status"} className="sticky bottom-0 border-t border-white/15 bg-slate-900 p-4 text-center text-sky-100">{busy?"•••":error||success}</div>}
 </dialog>
}
