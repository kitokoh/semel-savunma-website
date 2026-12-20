import { useState } from "react";
import { Download, FileUp, Paperclip } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { trpc } from "@/_core/trpc";
import { MAILBOX_ATTACHMENT_BYTES, MAILBOX_ATTACHMENT_EXTENSIONS, MAILBOX_ATTACHMENT_LIMIT,
  MAILBOX_ATTACHMENT_TOTAL, attachmentSize } from "@shared/mailboxAttachments";

const copy = {
  fr: { title:"Pièces jointes", add:"Ajouter des fichiers", remove:"Retirer", download:"Télécharger",
    limits:"PDF, PNG, JPEG ou TXT. 3 fichiers maximum, 1 Mio chacun et 2 Mio au total.",
    invalid:"Le fichier n’est pas accepté. Vérifie son format et les limites de taille.",
    proxyLimit:"La passerelle a refusé la taille de l’envoi. Réduis le nombre ou la taille des fichiers.",
    limited:"Certaines pièces jointes ne sont pas disponibles dans Mailbox (format, taille ou nombre).",
    caution:"Ouvre uniquement les fichiers provenant d’une source de confiance. Aucun aperçu n’est chargé.",
    failure:"Impossible de télécharger ce fichier.", preparing:"Préparation des fichiers…" },
  en: { title:"Attachments", add:"Add files", remove:"Remove", download:"Download",
    limits:"PDF, PNG, JPEG or TXT. Up to 3 files, 1 MiB each and 2 MiB total.",
    invalid:"The file is not accepted. Check the format and size limits.",
    proxyLimit:"The gateway rejected the upload size. Try fewer or smaller files.",
    limited:"Some attachments are unavailable in Mailbox (format, size or count).",
    caution:"Open only files from a trusted source. No previews are loaded.",
    failure:"This file could not be downloaded.", preparing:"Preparing files…" },
  tr: { title:"Ekler", add:"Dosya ekle", remove:"Kaldır", download:"İndir",
    limits:"PDF, PNG, JPEG veya TXT. En fazla 3 dosya, dosya başına 1 MiB, toplam 2 MiB.",
    invalid:"Dosya kabul edilmedi. Biçimi ve boyut sınırlarını kontrol edin.",
    proxyLimit:"Ağ geçidi yükleme boyutunu reddetti. Daha az veya daha küçük dosya deneyin.",
    limited:"Bazı ekler Mailbox’ta kullanılamıyor (biçim, boyut veya sayı).",
    caution:"Yalnızca güvendiğiniz kaynaklardan gelen dosyaları açın. Önizleme yüklenmez.",
    failure:"Bu dosya indirilemedi.", preparing:"Dosyalar hazırlanıyor…" },
  ar: { title:"المرفقات", add:"إضافة ملفات", remove:"إزالة", download:"تنزيل",
    limits:"PDF أو PNG أو JPEG أو TXT. 3 ملفات كحد أقصى، 1 ميبيبايت لكل ملف و2 ميبيبايت إجمالاً.",
    invalid:"لم يُقبل الملف. تحقّق من النوع وحدود الحجم.",
    proxyLimit:"رفضت البوابة حجم الإرسال. جرّب ملفات أقل أو أصغر.",
    limited:"بعض المرفقات غير متاحة في Mailbox بسبب النوع أو الحجم أو العدد.",
    caution:"افتح فقط الملفات من مصادر موثوقة. لا تُحمَّل معاينات.",
    failure:"تعذّر تنزيل هذا الملف.", preparing:"جارٍ تجهيز الملفات…" },
  ru: { title:"Вложения", add:"Добавить файлы", remove:"Удалить", download:"Скачать",
    limits:"PDF, PNG, JPEG или TXT. До 3 файлов, по 1 МиБ каждый и 2 МиБ всего.",
    invalid:"Файл не принят. Проверьте формат и допустимый размер.",
    proxyLimit:"Шлюз отклонил запрос из-за размера. Используйте меньше файлов или файлы меньшего размера.",
    limited:"Некоторые вложения недоступны в Mailbox из-за формата, размера или количества.",
    caution:"Открывайте только файлы из надёжных источников. Предпросмотр не загружается.",
    failure:"Не удалось скачать этот файл.", preparing:"Подготовка файлов…" },
  uk: { title:"Вкладення", add:"Додати файли", remove:"Видалити", download:"Завантажити",
    limits:"PDF, PNG, JPEG або TXT. До 3 файлів, до 1 МіБ кожен і 2 МіБ разом.",
    invalid:"Файл не прийнято. Перевірте формат і допустимий розмір.",
    proxyLimit:"Шлюз відхилив запит через розмір. Використайте менше файлів або файли меншого розміру.",
    limited:"Деякі вкладення недоступні у Mailbox через формат, розмір або кількість.",
    caution:"Відкривайте лише файли з надійних джерел. Попередній перегляд не завантажується.",
    failure:"Не вдалося завантажити цей файл.", preparing:"Підготовка файлів…" },
} as const;
export function attachmentCopy(locale:keyof typeof copy) { return copy[locale]; }

const button = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const field = "input w-full border-paper/20 bg-ink text-paper";

export function validAttachmentFiles(files:readonly Pick<File,"name"|"size">[]) {
  return files.length <= MAILBOX_ATTACHMENT_LIMIT
    && files.every(f => f.size > 0 && f.size <= MAILBOX_ATTACHMENT_BYTES && f.name.length <= 255 &&
      MAILBOX_ATTACHMENT_EXTENSIONS.some(e=>f.name.toLowerCase().endsWith(e)))
    && files.reduce((sum,item)=>sum+item.size,0) <= MAILBOX_ATTACHMENT_TOTAL;
}
export async function encodeMailFiles(files: readonly File[]) {
  if (!validAttachmentFiles(files)) throw new Error("attachment invalid");
  return Promise.all(files.map(async file=>{
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength !== file.size) throw new Error("attachment invalid");
    const parts:string[] = [];
    for (let i=0; i<bytes.length; i+=8192) parts.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
    return {name:file.name,base64:btoa(parts.join(""))};
  }));
}

export function MailboxAttachmentPicker({files,change}: {files:File[];change:(files:File[])=>void}) {
  const {locale} = useI18n();
  const c = copy[locale];
  const [warning,warn] = useState(false);
  return <section className="rounded border border-paper/15 px-3 py-2" aria-label={c.title}>
    <label className="block text-sm">
      <span className="mb-1 flex items-center gap-2"><FileUp size={16}/>{c.add}</span>
      <input type="file" className={field} accept={MAILBOX_ATTACHMENT_EXTENSIONS.join(",")} multiple onChange={e=>{
        const input = e.currentTarget;
        const next = [...files,...Array.from(input.files ?? [])];
        input.value = "";
        const valid = validAttachmentFiles(next);
        warn(!valid);
        if (valid) change(next);
      }}/>
    </label>
    <p className="mt-2 text-xs text-paper/75">{c.limits}</p>
    {warning && <p role="alert" className="mt-2 text-sm text-amber-200">{c.invalid}</p>}
    <ul className="mt-1 divide-y divide-paper/15">
      {files.map((file,i)=><li key={i} className="flex items-center justify-between gap-2 py-1">
        <span className="min-w-0 truncate text-sm" dir="auto">{file.name} · {Math.ceil(file.size/1024)} KiB</span>
        <button type="button" className={button} onClick={()=>{warn(false);change(files.filter((_,n)=>i!==n));}}>
          {c.remove}</button>
      </li>)}
    </ul>
  </section>;
}

type Listing = {index:number; name:string; size:number};
export function MailboxAttachmentList({items,limited,account,folder,id}:{
  items:Listing[];limited:boolean;account:"info"|"contact";folder:"inbox"|"sent";id:string;
}) {
  const {locale} = useI18n();
  const c = copy[locale];
  const [failure,setFailure] = useState(false);
  const fetchFile = trpc.mailbox.downloadAttachment.useMutation({retry:false,gcTime:0,onError:()=>setFailure(true),
    onSuccess:file=>{
      if (attachmentSize(file.base64) !== file.size) {setFailure(true); return;}
      try {
        const binary = atob(file.base64);
        const bytes = Uint8Array.from(binary,char=>char.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes],{type:"application/octet-stream"}));
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(()=>URL.revokeObjectURL(url), 1000);
      } catch {setFailure(true);}
      fetchFile.reset();
    }});
  if (!items.length && !limited) return null;
  return <section className="space-y-2 rounded border border-paper/15 p-3">
    <h4 className="flex items-center gap-2 text-sm font-semibold"><Paperclip size={16}/>{c.title}</h4>
    <p className="text-xs text-paper/75">{c.caution}</p>
    {limited && <p className="text-sm text-amber-200">{c.limited}</p>}
    {failure && <p role="alert" className="text-sm text-amber-200">{c.failure}</p>}
    <ul>{items.map(file=><li key={file.index} className="flex items-center justify-between gap-2 py-1">
      <span className="min-w-0 truncate text-sm" dir="ltr">{file.name} · {Math.ceil(file.size/1024)} KiB</span>
      <button type="button" className={button} aria-label={c.download+" "+file.name} disabled={fetchFile.isPending}
        onClick={()=>{setFailure(false);fetchFile.mutate({account,folder,id,index:file.index});}}>
        <Download size={15}/>{c.download}</button>
    </li>)}</ul>
  </section>;
}
