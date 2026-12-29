import { useState } from "react";
import { Download, FileUp, Paperclip } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { trpc } from "@/_core/trpc";
import { MAILBOX_ATTACHMENT_EXTENSIONS, MAILBOX_ATTACHMENT_LIMIT,
  MAILBOX_ATTACHMENT_TOTAL, MAILBOX_MIB, attachmentIssueForFiles, attachmentSize, type AttachmentIssue } from "@shared/mailboxAttachments";

const copy = {
  fr: { title:"Pièces jointes", add:"Ajouter des fichiers", remove:"Retirer", download:"Télécharger",
    limits:"PDF, PNG, JPEG ou TXT. 3 fichiers maximum, 3 Mio par fichier et 5 Mio au total.",
    invalid:"Le fichier n’est pas accepté. Vérifie son format et les limites de taille.",
    proxyLimit:"La passerelle a refusé la taille de l’envoi. Réduis le nombre ou la taille des fichiers.",
    limited:"Certaines pièces jointes ne sont pas disponibles dans Mailbox (format, taille ou nombre).",
    caution:"Ouvre uniquement les fichiers provenant d’une source de confiance. Aucun aperçu n’est chargé.",
    unverified:"Vérification du fichier indisponible. Actualise après la mise à jour de la passerelle.", failure:"Impossible de télécharger ce fichier.", preparing:"Préparation des fichiers…",
    count:"Limite de 3 fichiers : retire une pièce jointe ou choisis moins de fichiers.",
    file:"Un fichier dépasse 3 Mio. Réduis sa taille avant de l’ajouter.",
    total:"Les fichiers dépassent 5 Mio au total. Retire ou réduis une pièce jointe.",
    format:"Fichier vide, format non admis ou contenu incompatible. Utilise un PDF simple, PNG, JPEG ou TXT UTF-8.",
    bridge:"La version en cours de la passerelle accepte seulement des pièces jointes plus petites.",
    relay:"Le message complet, y compris l’encodage, dépasse la limite annoncée par le relais local. Retire ou compresse des fichiers.",
    relayRejected:"Le relais local a refusé le message avant sa mise en file. Vérifie la taille ou contacte l’administrateur.",
    unknown:"L’envoi n’est pas confirmé. Vérifie les messages envoyés avant de réessayer.",
    ignore:"Continuer sans cet ajout",
    selected:"Sélection",
    remaining:"Restant",
    unit:"Mio" },
  en: { title:"Attachments", add:"Add files", remove:"Remove", download:"Download",
    limits:"PDF, PNG, JPEG or TXT. Up to 3 files, 3 MiB per file and 5 MiB total.",
    invalid:"The file is not accepted. Check the format and size limits.",
    proxyLimit:"The gateway rejected the upload size. Try fewer or smaller files.",
    limited:"Some attachments are unavailable in Mailbox (format, size or count).",
    caution:"Open only files from a trusted source. No previews are loaded.",
    unverified:"File verification unavailable. Refresh after the mail bridge is updated.", failure:"This file could not be downloaded.", preparing:"Preparing files…",
    count:"The limit is 3 files. Remove an attachment or choose fewer files.",
    file:"A file exceeds 3 MiB. Make it smaller before attaching it.",
    total:"The files exceed 5 MiB in total. Remove or shrink an attachment.",
    format:"The file is empty, unsupported, or its contents do not match. Use a simple PDF, PNG, JPEG, or UTF-8 TXT.",
    bridge:"The running mail bridge only accepts smaller attachments.",
    relay:"The complete encoded message exceeds the local relay’s advertised size limit. Remove or compress attachments.",
    relayRejected:"The local relay rejected the message before queueing it. Check the size or ask the administrator.",
    unknown:"Sending is not confirmed. Check Sent before trying again.",
    ignore:"Continue without this selection",
    selected:"Selected",
    remaining:"Remaining",
    unit:"MiB" },
  tr: { title:"Ekler", add:"Dosya ekle", remove:"Kaldır", download:"İndir",
    limits:"PDF, PNG, JPEG veya TXT. En fazla 3 dosya, dosya başına 3 MiB, toplam 5 MiB.",
    invalid:"Dosya kabul edilmedi. Biçimi ve boyut sınırlarını kontrol edin.",
    proxyLimit:"Ağ geçidi yükleme boyutunu reddetti. Daha az veya daha küçük dosya deneyin.",
    limited:"Bazı ekler Mailbox’ta kullanılamıyor (biçim, boyut veya sayı).",
    caution:"Yalnızca güvendiğiniz kaynaklardan gelen dosyaları açın. Önizleme yüklenmez.",
    unverified:"Dosya doğrulaması kullanılamıyor. Posta köprüsü güncellendikten sonra yenileyin.", failure:"Bu dosya indirilemedi.", preparing:"Dosyalar hazırlanıyor…",
    count:"Sınır 3 dosya. Bir eki kaldırın veya daha az dosya seçin.",
    file:"Bir dosya 3 MiB sınırını aşıyor. Eklemeden önce küçültün.",
    total:"Dosyaların toplamı 5 MiB sınırını aşıyor. Bir eki kaldırın veya küçültün.",
    format:"Dosya boş, desteklenmiyor veya içeriği uyumsuz. Basit bir PDF, PNG, JPEG veya UTF-8 TXT kullanın.",
    bridge:"Çalışan posta köprüsü yalnızca daha küçük ekleri kabul ediyor.",
    relay:"Kodlanmış iletinin tamamı yerel aktarıcının bildirdiği sınırı aşıyor. Ekleri kaldırın veya sıkıştırın.",
    relayRejected:"Yerel aktarıcı iletiyi sıraya almadan önce reddetti. Boyutu kontrol edin veya yöneticinize sorun.",
    unknown:"Gönderim doğrulanmadı. Yeniden denemeden önce Giden kutusunu kontrol edin.",
    ignore:"Bu seçim olmadan devam et",
    selected:"Seçilen",
    remaining:"Kalan",
    unit:"MiB" },
  ar: { title:"المرفقات", add:"إضافة ملفات", remove:"إزالة", download:"تنزيل",
    limits:"PDF أو PNG أو JPEG أو TXT. 3 ملفات كحد أقصى، 3 ميبيبايت لكل ملف و5 ميبيبايت إجمالاً.",
    invalid:"لم يُقبل الملف. تحقّق من النوع وحدود الحجم.",
    proxyLimit:"رفضت البوابة حجم الإرسال. جرّب ملفات أقل أو أصغر.",
    limited:"بعض المرفقات غير متاحة في Mailbox بسبب النوع أو الحجم أو العدد.",
    caution:"افتح فقط الملفات من مصادر موثوقة. لا تُحمَّل معاينات.",
    unverified:"التحقق من الملف غير متاح. حدّث الصفحة بعد تحديث خدمة البريد.", failure:"تعذّر تنزيل هذا الملف.", preparing:"جارٍ تجهيز الملفات…",
    count:"الحد 3 ملفات. احذف مرفقًا أو اختر ملفات أقل.",
    file:"يتجاوز أحد الملفات 3 ميبيبايت. قلّل حجمه قبل إرفاقه.",
    total:"يتجاوز الحجم الإجمالي 5 ميبيبايت. احذف مرفقًا أو قلّل حجمه.",
    format:"الملف فارغ أو تنسيقه أو محتواه غير مدعوم. استخدم PDF بسيطًا أو PNG أو JPEG أو TXT بترميز UTF-8.",
    bridge:"إصدار خدمة البريد الحالي يقبل مرفقات أصغر فقط.",
    relay:"تتجاوز الرسالة بعد ترميزها الحد المعلن لخادم الترحيل المحلي. احذف المرفقات أو اضغطها.",
    relayRejected:"رفض خادم الترحيل المحلي الرسالة قبل وضعها في قائمة الانتظار. تحقّق من الحجم أو اتصل بالمشرف.",
    unknown:"لم يُؤكّد الإرسال. تحقّق من الرسائل المرسلة قبل إعادة المحاولة.",
    ignore:"المتابعة دون هذه الملفات",
    selected:"المحدد",
    remaining:"المتبقي",
    unit:"MiB" },
  ru: { title:"Вложения", add:"Добавить файлы", remove:"Удалить", download:"Скачать",
    limits:"PDF, PNG, JPEG или TXT. До 3 файлов, до 3 МиБ каждый и 5 МиБ всего.",
    invalid:"Файл не принят. Проверьте формат и допустимый размер.",
    proxyLimit:"Шлюз отклонил запрос из-за размера. Используйте меньше файлов или файлы меньшего размера.",
    limited:"Некоторые вложения недоступны в Mailbox из-за формата, размера или количества.",
    caution:"Открывайте только файлы из надёжных источников. Предпросмотр не загружается.",
    unverified:"Проверка файла недоступна. Обновите страницу после обновления почтового шлюза.", failure:"Не удалось скачать этот файл.", preparing:"Подготовка файлов…",
    count:"Не более 3 файлов. Удалите вложение или выберите меньше файлов.",
    file:"Один файл больше 3 МиБ. Уменьшите его перед добавлением.",
    total:"Общий размер превышает 5 МиБ. Удалите или уменьшите одно из вложений.",
    format:"Файл пуст, его формат или содержимое не поддерживается. Используйте простой PDF, PNG, JPEG или TXT UTF-8.",
    bridge:"Текущая версия почтового шлюза принимает только файлы меньшего размера.",
    relay:"Размер закодированного письма превышает лимит локального сервера. Удалите или сожмите вложения.",
    relayRejected:"Локальный сервер отклонил письмо до постановки в очередь. Проверьте размер или обратитесь к администратору.",
    unknown:"Отправка не подтверждена. Проверьте «Отправленные» перед повтором.",
    ignore:"Продолжить без выбранных файлов",
    selected:"Выбрано",
    remaining:"Осталось",
    unit:"МиБ" },
  uk: { title:"Вкладення", add:"Додати файли", remove:"Видалити", download:"Завантажити",
    limits:"PDF, PNG, JPEG або TXT. До 3 файлів, до 3 МіБ кожен і 5 МіБ разом.",
    invalid:"Файл не прийнято. Перевірте формат і допустимий розмір.",
    proxyLimit:"Шлюз відхилив запит через розмір. Використайте менше файлів або файли меншого розміру.",
    limited:"Деякі вкладення недоступні у Mailbox через формат, розмір або кількість.",
    caution:"Відкривайте лише файли з надійних джерел. Попередній перегляд не завантажується.",
    unverified:"Перевірка файла недоступна. Оновіть сторінку після оновлення поштового шлюзу.", failure:"Не вдалося завантажити цей файл.", preparing:"Підготовка файлів…",
    count:"Щонайбільше 3 файли. Видаліть вкладення або виберіть менше файлів.",
    file:"Один файл більший за 3 МіБ. Зменште його перед додаванням.",
    total:"Сумарний розмір перевищує 5 МіБ. Видаліть або зменште вкладення.",
    format:"Файл порожній або формат чи вміст не підтримується. Використайте простий PDF, PNG, JPEG або TXT UTF-8.",
    bridge:"Поточна версія поштового шлюзу приймає лише менші вкладення.",
    relay:"Розмір закодованого листа перевищує ліміт локального сервера. Видаліть або стисніть вкладення.",
    relayRejected:"Локальний сервер відхилив лист до постановки в чергу. Перевірте розмір або зверніться до адміністратора.",
    unknown:"Відправлення не підтверджено. Перевірте «Надіслані» перед повтором.",
    ignore:"Продовжити без вибраних файлів",
    selected:"Вибрано",
    remaining:"Залишилося",
    unit:"МіБ" },
} as const;
export function attachmentCopy(locale:keyof typeof copy) { return copy[locale]; }
const issueLabel = {
  ATTACHMENT_COUNT:"count", ATTACHMENT_FILE_SIZE:"file", ATTACHMENT_TOTAL_SIZE:"total", ATTACHMENT_FORMAT:"format",
  ATTACHMENT_GATEWAY_LIMIT:"proxyLimit", ATTACHMENT_BRIDGE_LIMIT:"bridge",
  ATTACHMENT_SMTP_SIZE:"relay", ATTACHMENT_SMTP_REJECTED:"relayRejected",
} as const;
export function attachmentIssueMessage(locale:keyof typeof copy, issue:AttachmentIssue) {
  return copy[locale][issueLabel[issue]];
}


const button = "btn btn--sm btn--ghost text-paper disabled:opacity-40";
const field = "input w-full border-paper/20 bg-ink text-paper";

export function validAttachmentFiles(files:readonly Pick<File,"name"|"size">[]) {
  return !attachmentIssueForFiles(files);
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

export function MailboxAttachmentPicker({files,change,issue,onIssue}: {
  files:File[]; change:(files:File[])=>void; issue?:AttachmentIssue; onIssue:(issue?:AttachmentIssue)=>void;
}) {
  const {locale} = useI18n();
  const c = copy[locale];
  const format = new Intl.NumberFormat(locale,{maximumFractionDigits:2});
  const total = files.reduce((size,file)=>size+file.size,0);
  const display = (size:number) => size > 0 && size < MAILBOX_MIB/100
    ? `${format.format(Math.ceil(size/1024))} KiB` : `${format.format(size/MAILBOX_MIB)} ${c.unit}`;
  return <section className="rounded border border-paper/15 px-3 py-2" aria-label={c.title}>
    <label className="block text-sm">
      <span className="mb-1 flex items-center gap-2"><FileUp size={16} aria-hidden="true"/>{c.add}</span>
      <input type="file" className={field} accept={MAILBOX_ATTACHMENT_EXTENSIONS.join(",")} multiple onChange={e=>{
        const input = e.currentTarget;
        const picked = Array.from(input.files ?? []);
        input.value = "";
        if (!picked.length) return;
        const next = [...files,...picked];
        const problem = attachmentIssueForFiles(next);
        onIssue(problem);
        if (!problem) change(next);
      }}/>
    </label>
    <p className="mt-2 text-xs text-paper/75">{c.limits}</p>
    <p aria-live="polite" className="mt-1 text-xs text-paper/80">
      {c.selected}: {format.format(files.length)}/{format.format(MAILBOX_ATTACHMENT_LIMIT)} · {display(total)}.{" "}
      {c.remaining}: {display(Math.max(0,MAILBOX_ATTACHMENT_TOTAL-total))}.
    </p>
    {issue && <div className="mt-2">
      <p role="alert" className="text-sm text-amber-200">{attachmentIssueMessage(locale,issue)}</p>
      <button type="button" className={button+" mt-1"} onClick={()=>onIssue(undefined)}>{c.ignore}</button>
    </div>}
    <ul className="mt-1 divide-y divide-paper/15">
      {files.map((file,i)=><li key={i} className="flex items-center justify-between gap-2 py-1">
        <span className="min-w-0 truncate text-sm" dir="auto">{file.name} · {Math.ceil(file.size/1024)} KiB</span>
        <button type="button" className={button} onClick={()=>change(files.filter((_,n)=>i!==n))}>
          {c.remove}</button>
      </li>)}
    </ul>
  </section>;
}

type Listing = {index:number; name:string; size:number; mime: "application/pdf" | "image/png" | "image/jpeg" | "text/plain"; sha256?:string};
export function MailboxAttachmentList({items,limited,account,folder,id}:{
  items:Listing[];limited:boolean;account:"info"|"contact";folder:"inbox"|"sent";id:string;
}) {
  const {locale} = useI18n();
  const c = copy[locale];
  const [failure,setFailure] = useState(false);
  const fetchFile = trpc.mailbox.downloadAttachment.useMutation({retry:false,gcTime:0,onError:()=>setFailure(true),
    onSuccess:(file,request)=>{
      if (attachmentSize(file.base64) !== file.size || file.index !== request.selected.index ||
          file.name !== request.selected.name || file.mime !== request.selected.mime || file.size !== request.selected.size) {
        fetchFile.reset(); setFailure(true); return;
      }
      try {
        const binary = atob(file.base64);
        const bytes = new Uint8Array(binary.length);
        for (let i=0; i<binary.length; i++) bytes[i] = binary.charCodeAt(i);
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
    {items.some(file=>!file.sha256) && <p role="alert" className="text-sm text-amber-200">{c.unverified}</p>}
    {failure && <p role="alert" className="text-sm text-amber-200">{c.failure}</p>}
    <ul>{items.map(file=><li key={file.index} className="flex items-center justify-between gap-2 py-1">
      <span className="min-w-0 truncate text-sm" dir="ltr">{file.name} · {Math.ceil(file.size/1024)} KiB</span>
      <button type="button" className={button} aria-label={c.download+" "+file.name} disabled={fetchFile.isPending || !file.sha256}
        onClick={()=>{if (!file.sha256) return; setFailure(false);fetchFile.mutate({account,folder,id,selected:{...file,sha256:file.sha256}});}}>
        <Download size={15}/>{c.download}</button>
    </li>)}</ul>
  </section>;
}
