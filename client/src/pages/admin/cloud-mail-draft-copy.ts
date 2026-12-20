export const cloudDraftCopy = {
  fr: {
    engine: "Moteur de rédaction", local: "IA locale · serveur SEMEL", browser: "IA locale · Chrome",
    title: "Brouillons IA · fournisseurs externes", on: "Configuré sur le serveur", off: "Désactivé",
    statusError: "État indisponible",
    rule: "Le fournisseur externe reçoit uniquement tes consignes et les réglages généraux de style, jamais le mail, les pièces jointes ni le carnet d’adresses. N’inclus aucune donnée personnelle ou confidentielle.",
    consent: "J’autorise l’envoi de ces seules consignes non confidentielles à",
    account: "Un administrateur du serveur doit configurer une clé dédiée sur une offre gratuite et désactiver la conservation des données chez le fournisseur. Les quotas gratuits peuvent bloquer la rédaction.",
    terms: "Politique de confidentialité", failed: "Brouillon externe indisponible. Vérifie les consignes et le quota, choisis un moteur local ou rédige le message à la main.",
  },
  en: {
    engine: "Draft engine", local: "Local AI · SEMEL server", browser: "Local AI · Chrome",
    title: "AI drafts · external providers", on: "Configured on server", off: "Off",
    statusError: "Status unavailable",
    rule: "The external provider receives only your instructions and general style settings, never the email, attachments or address book. Do not include personal or confidential information.",
    consent: "I allow these non-confidential instructions alone to be sent to",
    account: "A server administrator must configure a dedicated key on a free plan and disable provider data retention. Free quotas may block drafting.",
    terms: "Privacy policy", failed: "External draft unavailable. Check the instructions and quota, choose a local engine, or write the message manually.",
  },
  tr: {
    engine: "Taslak motoru", local: "Yerel yapay zekâ · SEMEL sunucusu", browser: "Yerel yapay zekâ · Chrome",
    title: "Yapay zekâ taslakları · harici sağlayıcılar", on: "Sunucuda yapılandırıldı", off: "Kapalı",
    statusError: "Duruma ulaşılamıyor",
    rule: "Harici sağlayıcı sadece yazım talimatlarını ve genel biçim ayarlarını alır; e-posta, ekler ve adres defteri gönderilmez. Kişisel veya gizli bilgi girmeyin.",
    consent: "Yalnızca bu gizli olmayan talimatların şu sağlayıcıya gönderilmesini onaylıyorum:",
    account: "Sunucu yöneticisi ücretsiz bir plana özel anahtar ayarlamalı ve sağlayıcının veri saklama özelliğini kapatmalıdır. Ücretsiz kotalar taslak oluşturmayı durdurabilir.",
    terms: "Gizlilik politikası", failed: "Harici taslak kullanılamıyor. Talimatları ve kotayı kontrol edin, yerel motoru seçin veya mesajı kendiniz yazın.",
  },
  ar: {
    engine: "محرك المسودات", local: "ذكاء اصطناعي محلي · خادم SEMEL", browser: "ذكاء اصطناعي محلي · Chrome",
    title: "مسودات الذكاء الاصطناعي · مزوّدون خارجيون", on: "مهيأ على الخادم", off: "معطّل",
    statusError: "الحالة غير متاحة",
    rule: "يتلقى المزوّد الخارجي تعليماتك وإعدادات الأسلوب العامة فقط، ولا يتلقى الرسالة أو المرفقات أو دفتر العناوين. لا تدرج معلومات شخصية أو سرية.",
    consent: "أوافق على إرسال هذه التعليمات غير السرية فقط إلى",
    account: "على مسؤول الخادم إعداد مفتاح مخصص لخطة مجانية وتعطيل الاحتفاظ بالبيانات لدى المزوّد. قد تمنع حدود الخطة المجانية إنشاء المسودة.",
    terms: "سياسة الخصوصية", failed: "المسودة الخارجية غير متاحة. راجع التعليمات والحصة أو اختر محركًا محليًا أو اكتب الرسالة يدويًا.",
  },
  ru: {
    engine: "Модель для черновиков", local: "Локальный ИИ · сервер SEMEL", browser: "Локальный ИИ · Chrome",
    title: "Черновики ИИ · внешние поставщики", on: "Настроено на сервере", off: "Отключено",
    statusError: "Статус недоступен",
    rule: "Внешний поставщик получает только ваши инструкции и общие настройки стиля, но не письмо, вложения или адресную книгу. Не включайте личные и конфиденциальные данные.",
    consent: "Я разрешаю отправить только эти неконфиденциальные инструкции поставщику",
    account: "Администратор сервера должен настроить отдельный ключ на бесплатном тарифе и отключить хранение данных поставщиком. Исчерпание квоты может остановить создание черновиков.",
    terms: "Политика конфиденциальности", failed: "Внешний черновик недоступен. Проверьте инструкции и квоту, выберите локальную модель или напишите письмо вручную.",
  },
  uk: {
    engine: "Модель для чернеток", local: "Локальний ШІ · сервер SEMEL", browser: "Локальний ШІ · Chrome",
    title: "Чернетки ШІ · зовнішні постачальники", on: "Налаштовано на сервері", off: "Вимкнено",
    statusError: "Стан недоступний",
    rule: "Зовнішній постачальник отримує лише ваші вказівки та загальні параметри стилю, а не лист, вкладення чи адресну книгу. Не вказуйте особисті або конфіденційні дані.",
    consent: "Дозволяю передати лише ці неконфіденційні вказівки постачальнику",
    account: "Адміністратор сервера має налаштувати окремий ключ на безплатному тарифі та вимкнути зберігання даних постачальником. Вичерпання квоти може зупинити створення чернеток.",
    terms: "Політика конфіденційності", failed: "Зовнішня чернетка недоступна. Перевірте вказівки й квоту, виберіть локальну модель чи напишіть лист вручну.",
  },
} as const;

export const cloudProviders = {
  openrouter: { label: "OpenRouter Free", privacy: "https://openrouter.ai/privacy" },
  groq: { label: "GroqCloud Free", privacy: "https://console.groq.com/docs/your-data" },
} as const;

export type CloudProvider = keyof typeof cloudProviders;
export type MailDraftEngine = "server" | "browser" | CloudProvider;
