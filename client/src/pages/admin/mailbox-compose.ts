export function signatureKey(userId: string, account: "info" | "contact") {
  return `semel:mail-signature:v1:${encodeURIComponent(userId)}:${account}`;
}

export function signedBody(message: string, signature: string) {
  const text = message.trim();
  const suffix = signature.trim();
  return text && suffix ? `${text}\n\n-- \n${suffix}` : text;
}

export type MailboxForwardCopy = {
  title: string;
  from: string;
  date: string;
  subject: string;
  unavailable: (names: string) => string;
  blocked: string;
  attachments: string;
};

export const forwardCopy = {
  fr: {
    title: "---------- Message transféré ----------", from: "De", date: "Date", subject: "Objet",
    unavailable: (names: string) => `Pièces jointes indisponibles : ${names}. Elles ne seront pas jointes au transfert.`,
    blocked: "Transférez sans ces pièces ou renoncez au transfert.",
    attachments: "Pièces jointes reprises du message d’origine",
  },
  en: {
    title: "---------- Forwarded message ----------", from: "From", date: "Date", subject: "Subject",
    unavailable: (names: string) => `Unavailable attachments: ${names}. They will not be included in the forward.`,
    blocked: "Forward without those files or cancel the forward.",
    attachments: "Attachments carried over from the original message",
  },
  tr: {
    title: "---------- Aktarılan ileti ----------", from: "Kimden", date: "Tarih", subject: "Konu",
    unavailable: (names: string) => `Kullanılamayan ekler: ${names}. Aktarıma eklenmeyecek.`,
    blocked: "Bu dosyalar olmadan aktarın ya da aktarımdan vazgeçin.",
    attachments: "Özgün iletiden aktarılan ekler",
  },
  ar: {
    title: "---------- رسالة مُعاد توجيهها ----------", from: "من", date: "التاريخ", subject: "الموضوع",
    unavailable: (names: string) => `مرفقات غير متاحة: ${names}. لن تُضاف إلى إعادة التوجيه.`,
    blocked: "أعد التوجيه دون هذه الملفات أو ألغِ العملية.",
    attachments: "مرفقات منقولة من الرسالة الأصلية",
  },
  ru: {
    title: "---------- Пересланное письмо ----------", from: "От", date: "Дата", subject: "Тема",
    unavailable: (names: string) => `Недоступные вложения: ${names}. Они не будут добавлены к пересылке.`,
    blocked: "Перешлите без этих файлов или отмените пересылку.",
    attachments: "Вложения из исходного письма",
  },
  uk: {
    title: "---------- Пересланий лист ----------", from: "Від", date: "Дата", subject: "Тема",
    unavailable: (names: string) => `Недоступні вкладення: ${names}. Їх не буде додано до пересилки.`,
    blocked: "Перешліть без цих файлів або скасуйте пересилку.",
    attachments: "Вкладення з початкового листа",
  },
} as const;

export type ForwardableAttachment = {
  index: number;
  name: string;
  size: number;
  mime: "application/pdf" | "image/png" | "image/jpeg" | "text/plain";
  sha256?: string;
};

export function forwardSubject(subject: string) {
  return /^fwd:/i.test(subject) ? subject : "Fwd: " + subject;
}

// The header of the forwarded block is built from the summary row and the
// opened message only. Every value is a plain string rendered as a text node:
// no markup from the original message can become part of the document.
export function forwardHeader(input: { from: string; date: string; subject: string }, copy: MailboxForwardCopy) {
  const clean = (value: string) => value.replace(/\s+/g, " ").trim();
  return [
    copy.title,
    `${copy.from} : ${clean(input.from)}`,
    `${copy.date} : ${clean(input.date)}`,
    `${copy.subject} : ${clean(input.subject)}`,
  ].join("\n") + "\n\n";
}

export function forwardedMessage(
  input: { from: string; date: string; subject: string; body: string },
  copy: MailboxForwardCopy,
) {
  return forwardHeader(input, copy) + input.body.replace(/\r\n/g, "\n");
}

// A file the reader cannot reach (format, size, count, or a missing
// fingerprint) is named before the user confirms: nothing is silently dropped.
export function forwardAttachmentState(
  attachments: readonly ForwardableAttachment[],
  limited: boolean,
): { carried: ForwardableAttachment[]; unavailable: ForwardableAttachment[]; limited: boolean; pending: boolean } {
  const unavailable = attachments.filter(file => !file.sha256);
  return { carried: attachments.filter(file => !!file.sha256), unavailable, limited, pending: false };
}

export function forwardBlockReason(
  state: { unavailable: ForwardableAttachment[]; limited: boolean },
  copy: MailboxForwardCopy,
) {
  if (state.unavailable.length) {
    return copy.unavailable(state.unavailable.map(file => file.name).join(", "));
  }
  return state.limited ? copy.attachments : "";
}

export function applyMailTemplate(
  draft: { subject: string; body: string },
  template: { subject: string; body: string },
) {
  return {
    subject: draft.subject.trim() ? draft.subject : template.subject,
    body: draft.body.trim() ? `${draft.body.trimEnd()}\n\n${template.body}` : template.body,
  };
}

export const mailboxUi = {
  fr: { intro:"Courriers professionnels sur le serveur SEMEL", signature:"Signature", signatureLocal:"Enregistrée pour cette boîte dans ce navigateur uniquement.", signatureSaved:"Signature enregistrée.", signatureError:"Le navigateur ne peut pas conserver la signature.", includeSignature:"Inclure la signature", filter:"Filtrer cette page", noMatch:"Aucun message ne correspond sur cette page.", draftHelp:"Proposer un brouillon", notes:"Consignes de rédaction", notesHelp:"Saisis des consignes sans données sensibles. Le message d’origine et le destinataire ne sont pas transmis.", tooLong:"Le message et sa signature dépassent 50 000 caractères.", templates:"Modèles", insertTemplate:"Insérer un modèle", templateHelp:"Remplit l’objet s’il est vide et ajoute le texte au message. Aucun envoi automatique." , forwardTitle:"---------- Message transféré ----------", forwardFrom:"De", forwardDate:"Date", forwardSubject:"Objet", forwardUnavailable:"Pièces jointes indisponibles : {names}. Elles ne seront pas jointes au transfert.", forwardBlocked:"Transférez sans ces pièces ou renoncez au transfert.", forwardAttachments:"Pièces jointes reprises du message d’origine" , forwardAttachmentsHelp:"Cochez chaque pièce à joindre au transfert. Les pièces non vérifiées sont signalées.", forwardAttach:"Joindre au transfert", forwardCancel:"Renoncer au transfert" , forwardPending:"Lecture des pièces jointes du message d’origine…", forwardReview:"Vérifier les pièces jointes" },
  en: { intro:"Business mail on the SEMEL server", signature:"Signature", signatureLocal:"Saved for this mailbox in this browser only.", signatureSaved:"Signature saved.", signatureError:"The browser cannot save the signature.", includeSignature:"Include signature", filter:"Filter this page", noMatch:"No matching messages on this page.", draftHelp:"Suggest a draft", notes:"Writing notes", notesHelp:"Enter non-sensitive instructions. The original email and recipient are not sent to the model.", tooLong:"The message including the signature exceeds 50,000 characters.", templates:"Templates", insertTemplate:"Insert a template", templateHelp:"Fills the subject if it is empty and appends the text to the message. Nothing is sent automatically." , forwardTitle:"---------- Forwarded message ----------", forwardFrom:"From", forwardDate:"Date", forwardSubject:"Subject", forwardUnavailable:"Unavailable attachments: {names}. They will not be included in the forward.", forwardBlocked:"Forward without those files or cancel the forward.", forwardAttachments:"Attachments carried over from the original message" , forwardAttachmentsHelp:"Tick each file to include in the forward. Unverified files are reported.", forwardAttach:"Attach to forward", forwardCancel:"Cancel the forward" , forwardPending:"Reading the original message’s attachments…", forwardReview:"Check the attachments" },
  tr: { intro:"SEMEL sunucusunda kurumsal posta", signature:"İmza", signatureLocal:"Yalnızca bu tarayıcıda bu posta kutusu için saklanır.", signatureSaved:"İmza kaydedildi.", signatureError:"Tarayıcı imzayı kaydedemiyor.", includeSignature:"İmzayı ekle", filter:"Bu sayfayı filtrele", noMatch:"Bu sayfada eşleşen ileti yok.", draftHelp:"Taslak öner", notes:"Yazım notları", notesHelp:"Hassas bilgi girmeyin. Özgün ileti ve alıcı modele gönderilmez.", tooLong:"İleti ve imza 50.000 karakteri aşıyor.", templates:"Şablonlar", insertTemplate:"Şablon ekle", templateHelp:"Konu boşsa doldurur ve metni iletiye ekler. Otomatik gönderim yapılmaz." , forwardTitle:"---------- Aktarılan ileti ----------", forwardFrom:"Kimden", forwardDate:"Tarih", forwardSubject:"Konu", forwardUnavailable:"Kullanılamayan ekler: {names}. Aktarıma eklenmeyecek.", forwardBlocked:"Bu dosyalar olmadan aktarın ya da aktarımdan vazgeçin.", forwardAttachments:"Özgün iletiden aktarılan ekler" , forwardAttachmentsHelp:"Aktarıma eklenecek her dosyayı işaretleyin. Doğrulanmamış dosyalar bildirilir.", forwardAttach:"Aktarıma ekle", forwardCancel:"Aktarımdan vazgeç" , forwardPending:"Özgün iletinin ekleri okunuyor…", forwardReview:"Ekleri kontrol et" },
  ar: { intro:"البريد المهني على خادم SEMEL", signature:"التوقيع", signatureLocal:"يُحفظ لهذا الصندوق في هذا المتصفح فقط.", signatureSaved:"تم حفظ التوقيع.", signatureError:"لا يستطيع المتصفح حفظ التوقيع.", includeSignature:"إضافة التوقيع", filter:"تصفية هذه الصفحة", noMatch:"لا توجد رسائل مطابقة في هذه الصفحة.", draftHelp:"اقتراح مسودة", notes:"تعليمات الكتابة", notesHelp:"أدخل تعليمات بلا بيانات حساسة. لا تُرسل الرسالة الأصلية أو المستلِم إلى النموذج.", tooLong:"تتجاوز الرسالة مع التوقيع 50,000 حرف.", templates:"القوالب", insertTemplate:"إدراج قالب", templateHelp:"يملأ الموضوع إن كان فارغًا ويضيف النص إلى الرسالة. لا يُرسل شيء تلقائيًا." , forwardTitle:"---------- رسالة مُعاد توجيهها ----------", forwardFrom:"من", forwardDate:"التاريخ", forwardSubject:"الموضوع", forwardUnavailable:"مرفقات غير متاحة: {names}. لن تُضاف إلى إعادة التوجيه.", forwardBlocked:"أعد التوجيه دون هذه الملفات أو ألغِ العملية.", forwardAttachments:"مرفقات منقولة من الرسالة الأصلية" , forwardAttachmentsHelp:"حدّد كل ملف لإضافته إلى إعادة التوجيه. تُبلَّغ الملفات غير المتحقق منها.", forwardAttach:"إضافة إلى إعادة التوجيه", forwardCancel:"إلغاء إعادة التوجيه" , forwardPending:"جارٍ قراءة مرفقات الرسالة الأصلية…", forwardReview:"تحقّق من المرفقات" },
  ru: { intro:"Рабочая почта на сервере SEMEL", signature:"Подпись", signatureLocal:"Сохраняется для этого ящика только в этом браузере.", signatureSaved:"Подпись сохранена.", signatureError:"Браузер не может сохранить подпись.", includeSignature:"Добавить подпись", filter:"Фильтр страницы", noMatch:"На этой странице совпадений нет.", draftHelp:"Предложить черновик", notes:"Заметки для письма", notesHelp:"Введите инструкции без чувствительных данных. Исходное письмо и получатель не передаются модели.", tooLong:"Письмо с подписью превышает 50 000 символов.", templates:"Шаблоны", insertTemplate:"Вставить шаблон", templateHelp:"Заполняет тему, если она пуста, и добавляет текст в письмо. Автоматической отправки нет.", forwardTitle:"---------- Пересланное письмо ----------", forwardFrom:"От", forwardDate:"Дата", forwardSubject:"Тема", forwardUnavailable:"Недоступные вложения: {names}. Они не будут добавлены к пересылке.", forwardBlocked:"Перешлите без этих файлов или отмените пересылку.", forwardAttachments:"Вложения из исходного письма" , forwardAttachmentsHelp:"Отметьте каждый файл для пересылки. Непроверенные файлы указываются.", forwardAttach:"Добавить к пересылке", forwardCancel:"Отменить пересылку" , forwardPending:"Чтение вложений исходного письма…", forwardReview:"Проверить вложения" },
  uk: { intro:"Робоча пошта на сервері SEMEL", signature:"Підпис", signatureLocal:"Зберігається для цієї скриньки лише в цьому браузері.", signatureSaved:"Підпис збережено.", signatureError:"Браузер не може зберегти підпис.", includeSignature:"Додати підпис", filter:"Фільтр сторінки", noMatch:"На цій сторінці збігів немає.", draftHelp:"Запропонувати чернетку", notes:"Вказівки для листа", notesHelp:"Введіть вказівки без чутливих даних. Початковий лист та адресат не передаються моделі.", tooLong:"Лист із підписом перевищує 50 000 символів.", templates:"Шаблони", insertTemplate:"Вставити шаблон", templateHelp:"Заповнює тему, якщо вона порожня, і додає текст до листа. Автоматичного надсилання немає.", forwardTitle:"---------- Пересланий лист ----------", forwardFrom:"Від", forwardDate:"Дата", forwardSubject:"Тема", forwardUnavailable:"Недоступні вкладення: {names}. Їх не буде додано до пересилки.", forwardBlocked:"Перешліть без цих файлів або скасуйте пересилку.", forwardAttachments:"Вкладення з початкового листа" , forwardAttachmentsHelp:"Позначте кожен файл для пересилки. Неперевірені файли повідомляються.", forwardAttach:"Додати до пересилки", forwardCancel:"Скасувати пересилку" , forwardPending:"Читання вкладень початкового листа…", forwardReview:"Перевірити вкладення" },
} as const;
