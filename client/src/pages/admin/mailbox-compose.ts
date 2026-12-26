export function signatureKey(userId: string, account: "info" | "contact") {
  return `semel:mail-signature:v1:${encodeURIComponent(userId)}:${account}`;
}

export function signedBody(message: string, signature: string) {
  const text = message.trim();
  const suffix = signature.trim();
  return text && suffix ? `${text}\n\n-- \n${suffix}` : text;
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
  fr: { intro:"Courriers professionnels sur le serveur SEMEL", signature:"Signature", signatureLocal:"Enregistrée pour cette boîte dans ce navigateur uniquement.", signatureSaved:"Signature enregistrée.", signatureError:"Le navigateur ne peut pas conserver la signature.", includeSignature:"Inclure la signature", filter:"Filtrer cette page", noMatch:"Aucun message ne correspond sur cette page.", draftHelp:"Proposer un brouillon", notes:"Consignes de rédaction", notesHelp:"Saisis des consignes sans données sensibles. Le message d’origine et le destinataire ne sont pas transmis.", tooLong:"Le message et sa signature dépassent 50 000 caractères.", templates:"Modèles", insertTemplate:"Insérer un modèle", templateHelp:"Remplit l’objet s’il est vide et ajoute le texte au message. Aucun envoi automatique." },
  en: { intro:"Business mail on the SEMEL server", signature:"Signature", signatureLocal:"Saved for this mailbox in this browser only.", signatureSaved:"Signature saved.", signatureError:"The browser cannot save the signature.", includeSignature:"Include signature", filter:"Filter this page", noMatch:"No matching messages on this page.", draftHelp:"Suggest a draft", notes:"Writing notes", notesHelp:"Enter non-sensitive instructions. The original email and recipient are not sent to the model.", tooLong:"The message including the signature exceeds 50,000 characters.", templates:"Templates", insertTemplate:"Insert a template", templateHelp:"Fills the subject if it is empty and appends the text to the message. Nothing is sent automatically." },
  tr: { intro:"SEMEL sunucusunda kurumsal posta", signature:"İmza", signatureLocal:"Yalnızca bu tarayıcıda bu posta kutusu için saklanır.", signatureSaved:"İmza kaydedildi.", signatureError:"Tarayıcı imzayı kaydedemiyor.", includeSignature:"İmzayı ekle", filter:"Bu sayfayı filtrele", noMatch:"Bu sayfada eşleşen ileti yok.", draftHelp:"Taslak öner", notes:"Yazım notları", notesHelp:"Hassas bilgi girmeyin. Özgün ileti ve alıcı modele gönderilmez.", tooLong:"İleti ve imza 50.000 karakteri aşıyor.", templates:"Şablonlar", insertTemplate:"Şablon ekle", templateHelp:"Konu boşsa doldurur ve metni iletiye ekler. Otomatik gönderim yapılmaz." },
  ar: { intro:"البريد المهني على خادم SEMEL", signature:"التوقيع", signatureLocal:"يُحفظ لهذا الصندوق في هذا المتصفح فقط.", signatureSaved:"تم حفظ التوقيع.", signatureError:"لا يستطيع المتصفح حفظ التوقيع.", includeSignature:"إضافة التوقيع", filter:"تصفية هذه الصفحة", noMatch:"لا توجد رسائل مطابقة في هذه الصفحة.", draftHelp:"اقتراح مسودة", notes:"تعليمات الكتابة", notesHelp:"أدخل تعليمات بلا بيانات حساسة. لا تُرسل الرسالة الأصلية أو المستلِم إلى النموذج.", tooLong:"تتجاوز الرسالة مع التوقيع 50,000 حرف.", templates:"القوالب", insertTemplate:"إدراج قالب", templateHelp:"يملأ الموضوع إن كان فارغًا ويضيف النص إلى الرسالة. لا يُرسل شيء تلقائيًا." },
  ru: { intro:"Рабочая почта на сервере SEMEL", signature:"Подпись", signatureLocal:"Сохраняется для этого ящика только в этом браузере.", signatureSaved:"Подпись сохранена.", signatureError:"Браузер не может сохранить подпись.", includeSignature:"Добавить подпись", filter:"Фильтр страницы", noMatch:"На этой странице совпадений нет.", draftHelp:"Предложить черновик", notes:"Заметки для письма", notesHelp:"Введите инструкции без чувствительных данных. Исходное письмо и получатель не передаются модели.", tooLong:"Письмо с подписью превышает 50 000 символов.", templates:"Шаблоны", insertTemplate:"Вставить шаблон", templateHelp:"Заполняет тему, если она пуста, и добавляет текст в письмо. Автоматической отправки нет." },
  uk: { intro:"Робоча пошта на сервері SEMEL", signature:"Підпис", signatureLocal:"Зберігається для цієї скриньки лише в цьому браузері.", signatureSaved:"Підпис збережено.", signatureError:"Браузер не може зберегти підпис.", includeSignature:"Додати підпис", filter:"Фільтр сторінки", noMatch:"На цій сторінці збігів немає.", draftHelp:"Запропонувати чернетку", notes:"Вказівки для листа", notesHelp:"Введіть вказівки без чутливих даних. Початковий лист та адресат не передаються моделі.", tooLong:"Лист із підписом перевищує 50 000 символів.", templates:"Шаблони", insertTemplate:"Вставити шаблон", templateHelp:"Заповнює тему, якщо вона порожня, і додає текст до листа. Автоматичного надсилання немає." },
} as const;
