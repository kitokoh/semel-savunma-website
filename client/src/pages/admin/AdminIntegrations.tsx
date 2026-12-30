import { useEffect, useId, useState } from "react";
import { readFirebaseCredential } from "./firebaseCredential";
import { FirebaseTestStatus } from "./FirebaseTestStatus";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import LocalMailDraftSettings from "./LocalMailDraftSettings";
import MailDraftEditorialSettings, { mailDraftTabCopy } from "./MailDraftEditorialSettings";
import ProductionBackupPanel, { productionBackupTabLabel } from "./ProductionBackupPanel";
import DefensePartsTedIntegration, { defensePartsTedTabLabel } from "./DefensePartsTedIntegration";
import EfaturaIntegration, { efaturaTabLabel } from "./EfaturaIntegration";
import MonitoringIntegrationsPanel, { monitoringTabLabel } from "./MonitoringIntegrationsPanel";
import {
  IntegrationChannelCard, IntegrationTabs, NotificationJumpLinks, integrationChannelGrid,
  integrationFocus, integrationSurface, integrationTabs, resolveIntegrationTab, type IntegrationTab,
} from "./IntegrationPresentation";

const COPY = {
  fr: { title:"Canaux de notification", intro:"Connectez l’e-mail transactionnel et WhatsApp Business. Les clés sont chiffrées et ne sont jamais réaffichées.", email:"E-mail · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"Clé API (saisie pour remplacer)", keyHelp:"Clé chiffrée côté serveur; vide = conserver la clé actuelle.", keyHelpEmpty:"La clé ne sera pas affichée après l’enregistrement.", testTo:"Destinataire du test", save:"Enregistrer la connexion", test:"Envoyer un test", ready:"Connecté", missing:"À configurer", phoneId:"Phone Number ID Meta", adminPhone:"WhatsApp interne (format +...)", version:"Version Graph API", newTemplate:"Modèle approuvé · nouvelle commande", statusTemplate:"Modèle approuvé · mise à jour client", photoTemplate:"Modèle approuvé · photo expédition", testTemplate:"Modèle approuvé pour le test", guidance:"Dans Meta Business : associez un numéro à WhatsApp Cloud API, créez et faites approuver les modèles ci-dessus, puis donnez au jeton l’accès whatsapp_business_messaging. Les clients doivent consentir avant les messages WhatsApp.", saved:"Configuration enregistrée.", clear:"Effacer la clé enregistrée", customer:"Les mises à jour client utilisent le modèle WhatsApp si le client a activé cette option.", emailRouting:"Routage et événements e-mail", emailRecipient:"Adresse de réception des commandes et demandes", emailFrom:"Adresse d’expédition vérifiée", notifyNewOrders:"Alerter à chaque nouvelle commande", notifyOrderStatus:"Envoyer au client les changements de statut", notifyQuotes:"Alerter à chaque demande de devis", notifyReturns:"Alerter à chaque demande de retour", saveRouting:"Enregistrer le routage", testEmailOk:"E-mail de test envoyé.", testWaOk:"Message WhatsApp envoyé.", testFail:"Échec de l’envoi." },
  en: { title:"Notification channels", intro:"Connect transactional email and WhatsApp Business. API keys are encrypted and never shown again.", email:"Email · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"API key (enter to replace)", keyHelp:"Encrypted on the server; leave blank to keep the current key.", keyHelpEmpty:"The key will not be shown after saving.", testTo:"Test recipient", save:"Save connection", test:"Send a test", ready:"Connected", missing:"Needs setup", phoneId:"Meta Phone Number ID", adminPhone:"Internal WhatsApp (format +...)", version:"Graph API version", newTemplate:"Approved template · new order", statusTemplate:"Approved template · customer update", photoTemplate:"Approved template · shipment photo", testTemplate:"Approved template for tests", guidance:"In Meta Business: connect a number to WhatsApp Cloud API, create and approve the templates above, then grant whatsapp_business_messaging to the token. Customers must opt in before WhatsApp messages.", saved:"Configuration saved.", clear:"Clear saved key", customer:"Customer updates use the WhatsApp template only when the customer opts in.", emailRouting:"Email routing and events", emailRecipient:"Recipient for orders and requests", emailFrom:"Verified sender address", notifyNewOrders:"Notify on every new order", notifyOrderStatus:"Send order status updates to customers", notifyQuotes:"Notify on new quote requests", notifyReturns:"Notify on return requests", saveRouting:"Save routing", testEmailOk:"Test email sent.", testWaOk:"WhatsApp message sent.", testFail:"Send failed." },
  tr: { title:"Bildirim kanalları", intro:"İşlemsel e-posta ve WhatsApp Business bağlantısı kurun. API anahtarları şifrelenir ve tekrar gösterilmez.", email:"E-posta · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"API anahtarı (değiştirmek için girin)", keyHelp:"Sunucuda şifrelenir; boş bırakırsanız mevcut anahtar korunur.", keyHelpEmpty:"Anahtar kaydedildikten sonra tekrar gösterilmeyecektir.", testTo:"Test alıcısı", save:"Bağlantıyı kaydet", test:"Test gönder", ready:"Bağlı", missing:"Kurulum gerekli", phoneId:"Meta Phone Number ID", adminPhone:"Dahili WhatsApp (+... biçimi)", version:"Graph API sürümü", newTemplate:"Onaylı şablon · yeni sipariş", statusTemplate:"Onaylı şablon · müşteri güncellemesi", photoTemplate:"Onaylı şablon · sevkiyat fotoğrafı", testTemplate:"Test için onaylı şablon", guidance:"Meta Business içinde numarayı WhatsApp Cloud API’ye bağlayın, yukarıdaki şablonları oluşturup onaylatın ve belirtece whatsapp_business_messaging izni verin. WhatsApp mesajlarından önce müşteri onayı gerekir.", saved:"Yapılandırma kaydedildi.", clear:"Kaydedilmiş anahtarı sil", customer:"Müşteri bildirimleri yalnızca müşteri izin verdiyse WhatsApp şablonunu kullanır.", emailRouting:"E-posta yönlendirme ve olaylar", emailRecipient:"Sipariş ve taleplerin alıcı adresi", emailFrom:"Doğrulanmış gönderici adresi", notifyNewOrders:"Her yeni siparişte bildirim gönder", notifyOrderStatus:"Müşteriye sipariş durumu güncellemeleri gönder", notifyQuotes:"Yeni teklif talebinde bildirim gönder", notifyReturns:"İade taleplerinde bildirim gönder", saveRouting:"Yönlendirmeyi kaydet", testEmailOk:"Test e-postası gönderildi.", testWaOk:"WhatsApp mesajı gönderildi.", testFail:"Gönderim başarısız." },
  ar: { title:"قنوات الإشعارات", intro:"اربط البريد الإلكتروني وواتساب للأعمال. يتم تشفير مفاتيح API ولا يعاد عرضها.", email:"البريد · Resend", wa:"واتساب للأعمال · Meta Cloud API", key:"مفتاح API (أدخله للاستبدال)", keyHelp:"مشفّر على الخادم؛ اتركه فارغًا للاحتفاظ بالمفتاح الحالي.", keyHelpEmpty:"لن يُعرض المفتاح بعد الحفظ.", testTo:"مستلم الاختبار", save:"حفظ الاتصال", test:"إرسال اختبار", ready:"متصل", missing:"يتطلب الإعداد", phoneId:"معرّف رقم الهاتف في Meta", adminPhone:"واتساب داخلي (+...)", version:"إصدار Graph API", newTemplate:"قالب معتمد · طلب جديد", statusTemplate:"قالب معتمد · تحديث العميل", photoTemplate:"قالب معتمد · صورة الشحن", testTemplate:"قالب اختبار معتمد", guidance:"في Meta Business اربط الرقم بـ WhatsApp Cloud API، وأنشئ القوالب أعلاه واعتمدها، ثم امنح الرمز whatsapp_business_messaging. يجب موافقة العميل قبل رسائل واتساب.", saved:"تم حفظ الإعدادات.", clear:"مسح المفتاح المحفوظ", customer:"تُرسل تحديثات واتساب للعميل بعد موافقته فقط.", emailRouting:"توجيه البريد والأحداث", emailRecipient:"مستلم الطلبات والطلبات الخاصة", emailFrom:"عنوان إرسال موثّق", notifyNewOrders:"الإشعار بكل طلب جديد", notifyOrderStatus:"إرسال تحديثات الطلب للعميل", notifyQuotes:"الإشعار بطلبات الأسعار", notifyReturns:"الإشعار بطلبات الإرجاع", saveRouting:"حفظ التوجيه", testEmailOk:"تم إرسال بريد الاختبار.", testWaOk:"تم إرسال رسالة واتساب.", testFail:"فشل الإرسال." },
  ru: { title:"Каналы уведомлений", intro:"Подключите почту и WhatsApp Business. Ключи API шифруются и больше не отображаются.", email:"Почта · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"Ключ API (введите для замены)", keyHelp:"Шифруется на сервере; пустое поле сохраняет текущий ключ.", keyHelpEmpty:"Ключ не будет показан после сохранения.", testTo:"Получатель теста", save:"Сохранить подключение", test:"Отправить тест", ready:"Подключено", missing:"Нужна настройка", phoneId:"Meta Phone Number ID", adminPhone:"Внутренний WhatsApp (+...)", version:"Версия Graph API", newTemplate:"Одобренный шаблон · новый заказ", statusTemplate:"Одобренный шаблон · обновление клиента", photoTemplate:"Одобренный шаблон · фото отправки", testTemplate:"Одобренный шаблон для теста", guidance:"В Meta Business подключите номер к WhatsApp Cloud API, создайте и подтвердите шаблоны выше, выдайте токену whatsapp_business_messaging. Перед WhatsApp-сообщениями требуется согласие клиента.", saved:"Настройки сохранены.", clear:"Удалить сохранённый ключ", customer:"Сообщения клиенту в WhatsApp отправляются только при его согласии.", emailRouting:"Маршрутизация почты и события", emailRecipient:"Получатель заказов и обращений", emailFrom:"Подтверждённый адрес отправителя", notifyNewOrders:"Уведомлять о каждом новом заказе", notifyOrderStatus:"Отправлять клиенту изменения статуса", notifyQuotes:"Уведомлять о запросах цены", notifyReturns:"Уведомлять о возвратах", saveRouting:"Сохранить маршрутизацию", testEmailOk:"Тестовое письмо отправлено.", testWaOk:"Сообщение WhatsApp отправлено.", testFail:"Не удалось отправить." },
  uk: { title:"Канали сповіщень", intro:"Підключіть транзакційну пошту та WhatsApp Business. Ключі API шифруються і більше не показуються.", email:"Пошта · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"Ключ API (введіть для заміни)", keyHelp:"Шифрується на сервері; порожнє поле збереже поточний ключ.", keyHelpEmpty:"Ключ не буде показано після збереження.", testTo:"Одержувач тесту", save:"Зберегти підключення", test:"Надіслати тест", ready:"Підключено", missing:"Потрібне налаштування", phoneId:"Meta Phone Number ID", adminPhone:"Внутрішній WhatsApp (формат +...)", version:"Версія Graph API", newTemplate:"Схвалений шаблон · нове замовлення", statusTemplate:"Схвалений шаблон · оновлення для клієнта", photoTemplate:"Схвалений шаблон · фото відправлення", testTemplate:"Схвалений шаблон для тесту", guidance:"У Meta Business підключіть номер до WhatsApp Cloud API, створіть і схваліть наведені вище шаблони, а потім надайте токену дозвіл whatsapp_business_messaging. Перед повідомленнями WhatsApp потрібна згода клієнта.", saved:"Налаштування збережено.", clear:"Видалити збережений ключ", customer:"Оновлення клієнту у WhatsApp надсилаються лише за його згодою.", emailRouting:"Маршрутизація пошти та події", emailRecipient:"Адреса отримувача замовлень і запитів", emailFrom:"Підтверджена адреса відправника", notifyNewOrders:"Сповіщати про кожне нове замовлення", notifyOrderStatus:"Надсилати клієнту зміни статусу замовлення", notifyQuotes:"Сповіщати про запити ціни", notifyReturns:"Сповіщати про запити на повернення", saveRouting:"Зберегти маршрутизацію", testEmailOk:"Тестовий лист надіслано.", testWaOk:"Повідомлення WhatsApp надіслано.", testFail:"Не вдалося надіслати." },
} as const;

// Libellés de l'onglet « Modes de connexion » (fournisseurs OAuth côté client).
// Les noms de fournisseurs sont des noms propres : seuls les textes d'aide changent.
const FCM_COPY = {
  fr: { title: "Notifications mobiles · Firebase", credential: "JSON du compte de service Firebase", help: "Choisissez le fichier JSON du compte de service. Sa clé sera chiffrée à l’enregistrement.", invalid: "Sélectionnez une clé de compte de service Firebase valide de 8 000 octets maximum.", ready: "Clé prête à enregistrer.", guidance: "Dans Google Cloud, accordez au compte de service le rôle Firebase Cloud Messaging API Admin. Installez ensuite les APK compilés avec la configuration Firebase.", test: "Envoyer un test à un appareil Stock", safety: "Uniquement avec un compte administrateur de recette et un téléphone Stock que vous contrôlez. Ce bouton envoie une vraie notification de test." },
  en: { title: "Mobile notifications · Firebase", credential: "Firebase service account JSON", help: "Choose the service account JSON file. Its key is encrypted when saved.", invalid: "Select a valid Firebase service account key file up to 8,000 bytes.", ready: "Key ready to save.", guidance: "In Google Cloud, grant the service account the Firebase Cloud Messaging API Admin role. Install APKs built with the Firebase app configuration.", test: "Send a test to one Stock device", safety: "Use a dedicated administrator test account and one Stock phone under your control. This button sends a real test notification." },
  tr: { title: "Mobil bildirimler · Firebase", credential: "Firebase hizmet hesabı JSON", help: "Hizmet hesabının JSON dosyasını seçin. Anahtar kaydedilirken şifrelenir.", invalid: "En fazla 8.000 baytlık geçerli bir Firebase hizmet hesabı anahtarı seçin.", ready: "Anahtar kaydedilmeye hazır.", guidance: "Google Cloud’da hizmet hesabına Firebase Cloud Messaging API Admin rolünü verin. Firebase yapılandırmasıyla derlenmiş APK’ları yükleyin.", test: "Bir Stock cihazına test gönder", safety: "Yalnızca bir yönetici test hesabı ve kontrolünüzdeki tek Stock telefonu kullanın. Bu düğme gerçek bir test bildirimi gönderir." },
  ar: { title: "إشعارات الهاتف · Firebase", credential: "ملف JSON لحساب خدمة Firebase", help: "اختر ملف JSON لحساب الخدمة. يُشفَّر المفتاح عند الحفظ.", invalid: "اختر مفتاح حساب خدمة Firebase صالحًا بحجم أقصاه 8000 بايت.", ready: "المفتاح جاهز للحفظ.", guidance: "امنح حساب الخدمة دور Firebase Cloud Messaging API Admin في Google Cloud، ثم ثبّت ملفات APK المبنية بإعداد Firebase.", test: "إرسال اختبار إلى جهاز Stock واحد", safety: "استخدم حساب مسؤول مخصصًا للاختبار وهاتف Stock واحدًا تحت سيطرتك. يرسل هذا الزر إشعار اختبار حقيقيًا." },
  ru: { title: "Мобильные уведомления · Firebase", credential: "JSON сервисного аккаунта Firebase", help: "Выберите JSON-файл сервисного аккаунта. Ключ шифруется при сохранении.", invalid: "Выберите действительный ключ сервисного аккаунта Firebase размером до 8000 байт.", ready: "Ключ готов к сохранению.", guidance: "Назначьте сервисному аккаунту роль Firebase Cloud Messaging API Admin в Google Cloud и установите APK, собранные с настройками Firebase.", test: "Отправить тест на одно устройство Stock", safety: "Используйте выделенную тестовую учётную запись администратора и один контролируемый телефон Stock. Эта кнопка отправляет настоящее тестовое уведомление." },
  uk: { title: "Мобільні сповіщення · Firebase", credential: "JSON сервісного облікового запису Firebase", help: "Виберіть JSON-файл сервісного облікового запису. Ключ шифрується під час збереження.", invalid: "Виберіть дійсний ключ сервісного облікового запису Firebase до 8000 байтів.", ready: "Ключ готовий до збереження.", guidance: "Надайте сервісному обліковому запису роль Firebase Cloud Messaging API Admin у Google Cloud і встановіть APK, зібрані з конфігурацією Firebase.", test: "Надіслати тест на один пристрій Stock", safety: "Використовуйте окремий тестовий обліковий запис адміністратора й один контрольований телефон Stock. Ця кнопка надсилає справжнє тестове сповіщення." },
} as const;

const LOGIN_COPY = {
  fr: { tab:"Modes de connexion", intro:"Un client peut créer un compte avec son adresse e-mail, ou se connecter avec un fournisseur ci-dessous. Les identifiants sont chiffrés en base et ne quittent jamais le serveur. Un fournisseur apparaît sur la page de connexion dès que son identifiant client et son secret sont enregistrés.", none:"Aucun fournisseur configuré pour l'instant : seule la connexion par e-mail fonctionne.", clientId:"Identifiant client", secret:"Secret (saisie pour remplacer)", scope:"Portées demandées", save:"Enregistrer", enable:"Activer", disable:"Désactiver", saved:"Enregistré.", failed:"Échec de l'enregistrement.", client:"Connexion des clients", configured:"Configuré", notConfigured:"À configurer" },
  en: { tab:"Sign-in methods", intro:"A customer can create an account with an email address, or sign in with a provider below. Credentials are encrypted in the database and never leave the server. A provider appears on the sign-in page as soon as its client ID and secret are saved.", none:"No provider configured yet: only email sign-in works.", clientId:"Client ID", secret:"Secret (enter to replace)", scope:"Requested scopes", save:"Save", enable:"Enable", disable:"Disable", saved:"Saved.", failed:"Saving failed.", client:"Customer sign-in", configured:"Configured", notConfigured:"Needs setup" },
  tr: { tab:"Giriş yöntemleri", intro:"Müşteri e-posta ile hesap açabilir veya aşağıdaki sağlayıcılarla giriş yapabilir. Kimlik bilgileri veritabanında şifrelenir ve sunucudan çıkmaz. Sağlayıcı, istemci kimliği ve gizli anahtarı kaydedildiğinde giriş sayfasında görünür.", none:"Henüz sağlayıcı yapılandırılmadı: yalnızca e-posta ile giriş çalışır.", clientId:"İstemci kimliği", secret:"Gizli anahtar (değiştirmek için girin)", scope:"İstenen kapsamlar", save:"Kaydet", enable:"Etkinleştir", disable:"Devre dışı bırak", saved:"Kaydedildi.", failed:"Kaydetme başarısız.", client:"Müşteri girişi", configured:"Yapılandırıldı", notConfigured:"Kurulum gerekli" },
  ar: { tab:"طرق تسجيل الدخول", intro:"يمكن للعميل إنشاء حساب بالبريد الإلكتروني أو تسجيل الدخول بأحد المزودين أدناه. تُشفَّر بيانات الاعتماد في قاعدة البيانات ولا تغادر الخادم. يظهر المزود في صفحة الدخول بعد حفظ معرّف العميل والسر.", none:"لا يوجد مزود مُعدّ بعد: يعمل تسجيل الدخول بالبريد فقط.", clientId:"معرّف العميل", secret:"السر (أدخله للاستبدال)", scope:"النطاقات المطلوبة", save:"حفظ", enable:"تفعيل", disable:"تعطيل", saved:"تم الحفظ.", failed:"فشل الحفظ.", client:"تسجيل دخول العملاء", configured:"مُعدّ", notConfigured:"يتطلب الإعداد" },
  ru: { tab:"Способы входа", intro:"Клиент может создать аккаунт по электронной почте или войти через провайдера ниже. Учётные данные шифруются в базе и не покидают сервер. Провайдер появляется на странице входа после сохранения идентификатора клиента и секрета.", none:"Провайдеры пока не настроены: работает только вход по почте.", clientId:"Идентификатор клиента", secret:"Секрет (введите для замены)", scope:"Запрошенные области", save:"Сохранить", enable:"Включить", disable:"Отключить", saved:"Сохранено.", failed:"Не удалось сохранить.", client:"Вход клиентов", configured:"Настроено", notConfigured:"Нужна настройка" },
  uk: { tab:"Способи входу", intro:"Клієнт може створити обліковий запис за електронною поштою або увійти через одного з наведених нижче провайдерів. Облікові дані шифруються в базі даних і ніколи не залишають сервер. Провайдер з'являється на сторінці входу щойно збережено ідентифікатор клієнта та секрет.", none:"Провайдери ще не налаштовані: працює лише вхід електронною поштою.", clientId:"Ідентифікатор клієнта", secret:"Секрет (введіть для заміни)", scope:"Запитувані області доступу", save:"Зберегти", enable:"Увімкнути", disable:"Вимкнути", saved:"Збережено.", failed:"Не вдалося зберегти.", client:"Вхід клієнтів", configured:"Налаштовано", notConfigured:"Потрібне налаштування" },
} as const;

type Provider = "resend" | "whatsapp" | "firebase";
type Draft = { secret: string; clearSecret: boolean; to: string; settings: Record<string, string> };
const EMPTY: Record<Provider, Draft> = { resend:{secret:"",clearSecret:false,to:"",settings:{}}, whatsapp:{secret:"",clearSecret:false,to:"",settings:{graphApiVersion:"v27.0"}}, firebase:{secret:"",clearSecret:false,to:"",settings:{}} };

export default function AdminIntegrations() {
  const { t, locale } = useI18n(); const copy = COPY[locale as keyof typeof COPY] ?? COPY.fr; const loginCopy = LOGIN_COPY[locale as keyof typeof LOGIN_COPY] ?? LOGIN_COPY.fr;
  const fcmCopy = FCM_COPY[locale as keyof typeof FCM_COPY] ?? FCM_COPY.en;
  const draftCampaign=trpc.campaignDraft.useMutation();
  const vds=trpc.quotes.deliveryStatus.useQuery();
  const status = trpc.integrations.status.useQuery(); const utils = trpc.useUtils();
  const mailSettings = trpc.cms.adminSettings.useQuery();
  const [mailDraft, setMailDraft] = useState<Record<string,string>>({});
  useEffect(() => { if (mailSettings.data) setMailDraft(Object.fromEntries(mailSettings.data.filter((row) => row.group === "email").map((row) => [row.key,row.value]))); }, [mailSettings.data]);
  const saveMail = trpc.cms.saveSettings.useMutation({onSuccess:()=>{setMessage(v=>({...v,resend:copy.saved}));void utils.cms.adminSettings.invalidate();},onError:e=>setMessage(v=>({...v,resend:e.message}))});
  const [draft,setDraft] = useState<Record<Provider,Draft>>(EMPTY);
  const [message,setMessage] = useState<Record<Provider,string>>({resend:"",whatsapp:"",firebase:""});
  const [readingKey, setReadingKey] = useState(false);
  async function chooseFirebaseKey(file: File) {
    testFcm.reset();
    setReadingKey(true);
    setDraft(v => ({...v, firebase: {...v.firebase, secret: "", clearSecret: false}}));
    setMessage(v => ({...v, firebase: ""}));
    const secret = await readFirebaseCredential(file);
    if (secret) set("firebase", "secret", secret);
    setMessage(v => ({...v, firebase: secret ? fcmCopy.ready : fcmCopy.invalid}));
    setReadingKey(false);
  }
  const [,navigate] = useLocation();
  const activeTab = resolveIntegrationTab(useSearch());
  const aiTab = mailDraftTabCopy(locale);
  const tabLabel = (tab:IntegrationTab) => tab === "channels" ? copy.title : tab === "login" ? loginCopy.tab
    : tab === "backups" ? productionBackupTabLabel(locale) : tab === "monitoring" ? monitoringTabLabel(locale) : tab === "defense" ? defensePartsTedTabLabel(locale) : tab === "efatura" ? efaturaTabLabel(locale) : aiTab.tab;
  function setActiveTab(tab: IntegrationTab) {
    navigate(tab === "channels" ? "/admin/integrations" : `/admin/integrations?tab=${tab}`, { replace: true });
  }
  const save = trpc.integrations.save.useMutation({onSuccess:(_,input)=>{if(input.provider==="efatura"){void utils.integrations.status.invalidate();return;}const p=input.provider as Provider;setDraft((v)=>({...v,[p]:{...v[p],secret:"",clearSecret:false}}));setMessage((v)=>({...v,[p]:copy.saved}));void utils.integrations.status.invalidate();},onError:(e,input)=>{if(input.provider==="efatura")return;const p=input.provider as Provider;setMessage((v)=>({...v,[p]:e.message}));}});
  const testEmail=trpc.integrations.testEmail.useMutation({onSuccess:(r)=>setMessage(v=>({...v,resend:r.sent?copy.testEmailOk:r.detail??copy.testFail})),onError:e=>setMessage(v=>({...v,resend:e.message}))});
  const testWa=trpc.integrations.testWhatsApp.useMutation({onSuccess:(r)=>setMessage(v=>({...v,whatsapp:r.sent?copy.testWaOk:r.detail??copy.testFail})),onError:e=>setMessage(v=>({...v,whatsapp:e.message}))});
  const testFcm = trpc.integrations.testPush.useMutation({
    onMutate: () => setMessage(v => ({ ...v, firebase: "" })),
  });
  const current=(provider:Provider)=>status.data?.find((x)=>x.provider===provider);
  function set(provider:Provider,field:keyof Draft,value:unknown){setDraft(v=>({...v,[provider]:{...v[provider],[field]:value}}));}
  function setSetting(provider:Provider,key:string,value:string){setDraft(v=>({...v,[provider]:{...v[provider],settings:{...v[provider].settings,[key]:value}}}));}
  function init(provider:Provider){const row=current(provider);return {...EMPTY[provider],...draft[provider],settings:{...row?.settings,...draft[provider].settings}};}
  function panel(provider:Provider) {
    const c=init(provider); const row=current(provider); const whatsapp=provider==="whatsapp"; const firebase=provider==="firebase";
    const fields=whatsapp?[["phoneNumberId",copy.phoneId],["adminPhone",copy.adminPhone],["graphApiVersion",copy.version],["newOrderTemplate",copy.newTemplate],["orderStatusTemplate",copy.statusTemplate],["shipmentPhotoTemplate",copy.photoTemplate],["testTemplate",copy.testTemplate]]:[];
    const heading=firebase?fcmCopy.title:whatsapp?copy.wa:"Resend · Marketing";
    return <IntegrationChannelCard id={provider} title={heading}
      status={{ text: row?.configured ? copy.ready : copy.missing, ready: !!row?.configured }}
      meta={row?.updatedAt && <time dateTime={new Date(row.updatedAt).toISOString()} className="font-mono text-xs text-paper/60">{new Date(row.updatedAt).toLocaleString(locale)}</time>}>
      <div className="grid gap-3 sm:grid-cols-2">{fields.map(([key,label])=><label key={key} className="text-xs text-paper/55">{label}<input value={c.settings[key]??""} onChange={e=>setSetting(provider,key,e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>)}<label className="text-xs text-paper/55 sm:col-span-2">{firebase?fcmCopy.credential:copy.key}{firebase?<input type="file" accept=".json,application/json" disabled={readingKey || save.isPending || testFcm.isPending} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void chooseFirebaseKey(file);
        }} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />:<input type="password" autoComplete="new-password" value={c.secret} onChange={e=>set(provider,"secret",e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />}<span className="mt-1 block text-paper/35">{firebase?fcmCopy.help:row?.configured?copy.keyHelp:copy.keyHelpEmpty}</span></label>{row?.configured&&<label className="flex items-center gap-2 text-xs text-paper/55 sm:col-span-2"><input type="checkbox" disabled={firebase && (readingKey || save.isPending || testFcm.isPending)} checked={c.clearSecret} onChange={e=>{set(provider,"clearSecret",e.target.checked); if (firebase) {testFcm.reset(); set("firebase","secret",""); setMessage(v=>({...v,firebase:""}));}}} />{copy.clear}</label>}</div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" disabled={save.isPending || (firebase && (readingKey || (!c.secret && !c.clearSecret)))} onClick={()=>save.mutate({provider,secret:c.secret||undefined,clearSecret:c.clearSecret,settings:c.settings})} className="btn btn--primary btn--sm">{copy.save}</button>{!firebase&&<><input aria-label={copy.testTo} value={c.to} onChange={e=>set(provider,"to",e.target.value)} placeholder={whatsapp?"+905...":"admin@example.com"} className="input min-w-0 flex-1 basis-32 border-paper/20 bg-ink text-paper" /><button type="button" disabled={whatsapp?!row?.configured||testWa.isPending:!vds.data?.configured||testEmail.isPending} onClick={()=>whatsapp?testWa.mutate({to:c.to}):testEmail.mutate({to:c.to})} className="btn btn--ghost btn--sm text-paper">{copy.test}{!whatsapp?" · VDS":""}</button></>} {firebase&&<button type="button" disabled={!row?.configured||testFcm.isPending||readingKey||save.isPending||!!c.secret||c.clearSecret} onClick={()=>testFcm.mutate()} className="btn btn--ghost btn--sm text-paper">{fcmCopy.test}</button>}</div>
      {firebase && <>
        <p className="mt-3 text-xs leading-relaxed text-paper/75">{fcmCopy.safety}</p>
        <FirebaseTestStatus locale={locale} pending={testFcm.isPending} error={testFcm.isError} result={testFcm.data} />
      </>}
      {message[provider]&&<p role="status" className="mt-3 text-xs text-brand-soft">{message[provider]}</p>}{whatsapp&&<p className="mt-4 border-s border-brand/60 ps-3 text-xs leading-relaxed text-paper/50">{copy.guidance}<br/><br/>{copy.customer}</p>}{firebase&&<p className="mt-4 border-s border-brand/60 ps-3 text-xs leading-relaxed text-paper/50">{fcmCopy.guidance}</p>}
    </IntegrationChannelCard>;
  }
  const mailRows = (mailSettings.data ?? []).filter((row) => row.group === "email");
  const setMail = (key:string,value:string) => setMailDraft(v=>({...v,[key]:value}));
  const field = (key:string,label:string) => <label key={key} className="text-xs text-paper/55">{label}<input type={key === "email.recipient" ? "email" : "text"} value={mailDraft[key] ?? ""} onChange={e=>setMail(key,e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>;
  const toggle = (key:string,label:string) => <label key={key} className="flex items-center gap-2 text-sm text-paper/65"><input type="checkbox" checked={(mailDraft[key] ?? "true") === "true"} onChange={e=>setMail(key,e.target.checked?"true":"false")} />{label}</label>;
  return (
    <AdminShell>
      <IntegrationTabs activeTab={activeTab} label={t("adm.integrations")} tabLabel={tabLabel}
        rtl={locale === "ar"} onChange={setActiveTab} />
      {integrationTabs.filter(tab=>tab!==activeTab).map(tab=><div key={tab} hidden
        role="tabpanel" id={`integration-panel-${tab}`} aria-labelledby={`integration-tab-${tab}`} />)}
      <div role="tabpanel" id={`integration-panel-${activeTab}`} aria-labelledby={`integration-tab-${activeTab}`}
        tabIndex={0} className={`mt-5 min-w-0 rounded-xl ${integrationFocus}`}>
      {activeTab === "ai-api" && <p className="mb-4 max-w-3xl text-sm leading-relaxed text-paper/70">{aiTab.top}</p>}
      {activeTab === "backups" ? <ProductionBackupPanel /> : activeTab === "login" ? <LoginProvidersSection copy={loginCopy} />
        : activeTab === "ai-api" ? <><MailDraftEditorialSettings /><LocalMailDraftSettings /></>
        : activeTab === "monitoring" ? <MonitoringIntegrationsPanel /> : activeTab === "defense" ? <DefensePartsTedIntegration /> : activeTab === "efatura" ? <EfaturaIntegration /> : (
        <div className="space-y-4">
          <p className="max-w-3xl text-sm leading-relaxed text-paper/70">{copy.intro}</p>
          {!status.isLoading && <NotificationJumpLinks locale={locale}
            labels={{ firebase: fcmCopy.title, whatsapp: copy.wa, email: copy.emailRouting }} />}
          {status.isLoading ? <p role="status" className="text-sm text-paper/65">{t("adm.loading")}</p>
            : <div className={integrationChannelGrid}>{panel("firebase")}{panel("whatsapp")}</div>}
          <IntegrationChannelCard id="email" title={copy.emailRouting}
            status={vds.isLoading ? undefined : { text: `VDS · ${vds.data?.configured ? copy.ready : copy.missing}`, ready: !!vds.data?.configured }}>
            {mailSettings.isLoading?<p className="text-sm text-paper/50">{t("adm.loading")}</p>:<><div className="grid gap-3 sm:grid-cols-2">{field("email.recipient",copy.emailRecipient)}<div dir="ltr" className="text-start text-xs leading-relaxed text-paper/75 [overflow-wrap:anywhere]">no-reply@semelsavunma.com.tr<br/>contact@semelsavunma.com.tr</div></div><div className="mt-4 grid gap-3 sm:grid-cols-2">{toggle("email.notify.newOrders",copy.notifyNewOrders)}{toggle("email.notify.orderStatus",copy.notifyOrderStatus)}{toggle("email.notify.quotes",copy.notifyQuotes)}{toggle("email.notify.returns",copy.notifyReturns)}</div><button type="button" disabled={saveMail.isPending||mailRows.length===0} onClick={()=>saveMail.mutate({items:mailRows.map(row=>({key:row.key,value:mailDraft[row.key]??row.value,label:row.label,group:row.group,kind:row.kind as "text"|"textarea"|"email"|"tel"|"url"|"toggle"}))})} className="btn btn--primary btn--sm mt-4">{copy.saveRouting}</button></>}
          </IntegrationChannelCard>
          {!status.isLoading && <div>{panel("resend")}<div className="flex flex-wrap gap-3 py-3">
            {(["greetings","news"] as const).map(template=><button key={template} className="btn btn--ghost btn--sm" disabled={draftCampaign.isPending} onClick={()=>draftCampaign.mutate({template})}>Resend · Brouillon / Taslak · {template}</button>)}
            <p role="status">{draftCampaign.error?.message??draftCampaign.data?.id}</p>
          </div></div>}
        </div>
      )}
      </div>
    </AdminShell>
  );
}

// Fournisseurs de connexion proposés d'emblée. Les identifiants se saisissent
// ici et sont stockés chiffrés : un fournisseur n'apparaît sur la page de
// connexion que lorsque son identifiant client ET son secret sont enregistrés.
const SUGGESTIONS = [
  { provider: "google", label: "Google", hint: "console.cloud.google.com → Identifiants OAuth 2.0" },
  { provider: "facebook", label: "Facebook", hint: "developers.facebook.com → Connexion Facebook" },
  { provider: "microsoft", label: "Microsoft", hint: "entra.microsoft.com → Inscriptions d'applications" },
  { provider: "apple", label: "Apple", hint: "developer.apple.com → Identifiers → Services ID" },
  { provider: "github", label: "GitHub", hint: "github.com/settings/developers → OAuth Apps" },
  { provider: "linkedin", label: "LinkedIn", hint: "linkedin.com/developers → Auth" },
  { provider: "twitter", label: "X", hint: "developer.x.com → Apps → OAuth 2.0" },
  { provider: "yandex", label: "Yandex", hint: "oauth.yandex.com → Créer une application" },
  { provider: "custom", label: "Autre fournisseur", hint: "Adresses OIDC saisies à la main" },
] as const;

type LoginCopy = Record<keyof (typeof LOGIN_COPY)["fr"], string>;

type ProviderRow = {
  provider: string;
  label: string;
  configured: boolean;
  enabled: boolean;
  clientId: string;
  hasSecret: boolean;
  scope: string;
  authorizeUrl: string;
  tokenUrl: string;
  userInfoUrl: string;
  redirectUri: string;
};

function LoginProvidersSection({ copy }: { copy: LoginCopy }) {
  const utils = trpc.useUtils();
  const providers = trpc.oauth.providers.useQuery();
  const save = trpc.oauth.save.useMutation({
    onSuccess: async () => {
      await utils.oauth.providers.invalidate();
    },
  });

  const rows = (providers.data ?? []) as ProviderRow[];
  const known = new Set(rows.map((r) => r.provider));
  const all = [
    ...SUGGESTIONS.map((s) => ({ ...s, row: rows.find((r) => r.provider === s.provider) })),
    ...rows.filter((r) => !SUGGESTIONS.some((s) => s.provider === r.provider)).map((r) => ({ provider: r.provider, label: r.label, hint: "", row: r })),
  ];

  return (
    <div className="space-y-4 text-paper">
      <div className={`${integrationSurface} border-indigo-400/35`}>
        <h3 className="font-display text-xl text-paper">{copy.client}</h3>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-paper/60">{copy.intro}</p>
        {known.size === 0 && !providers.isLoading && (
          <p className="mt-3 border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">{copy.none}</p>
        )}
      </div>

      {all.map((entry) => (
        <ProviderCard
          key={entry.provider}
          provider={entry.provider}
          label={entry.label}
          hint={entry.hint}
          copy={copy}
          row={entry.row}
          saving={save.isPending}
          onSave={(values) => save.mutateAsync({ provider: entry.provider, ...values })}
        />
      ))}
    </div>
  );
}

function ProviderCard({
  provider,
  label,
  hint,
  copy,
  row,
  saving,
  onSave,
}: {
  provider: string;
  label: string;
  hint: string;
  copy: LoginCopy;
  row?: ProviderRow;
  saving: boolean;
  onSave: (values: {
    clientId?: string;
    secret?: string;
    enabled?: boolean;
    scope?: string;
    authorizeUrl?: string;
    tokenUrl?: string;
    userInfoUrl?: string;
    redirectUri?: string;
  }) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const [clientId, setClientId] = useState(row?.clientId ?? "");
  const [secret, setSecret] = useState("");
  const [scope, setScope] = useState(row?.scope ?? "");
  const [authorizeUrl, setAuthorizeUrl] = useState(row?.authorizeUrl ?? "");
  const [tokenUrl, setTokenUrl] = useState(row?.tokenUrl ?? "");
  const [userInfoUrl, setUserInfoUrl] = useState(row?.userInfoUrl ?? "");
  const [redirectUri, setRedirectUri] = useState(row?.redirectUri ?? "");
  const [done, setDone] = useState<string | null>(null);

  const configured = Boolean(row?.configured);
  const redirect = row?.redirectUri ?? `/api/auth/${provider}/callback`;

  async function submit() {
    setDone(null);
    try {
      await onSave({
        clientId,
        ...(secret.trim() ? { secret: secret.trim() } : {}),
        scope,
        authorizeUrl,
        tokenUrl,
        userInfoUrl,
        redirectUri,
      });
      setSecret("");
      setDone(copy.saved);
    } catch (e) {
      setDone(e instanceof Error ? e.message : copy.failed);
    }
  }

  async function toggle() {
    await onSave({ enabled: !row?.enabled });
  }

  return (
    <div className="min-w-0 rounded-xl border border-paper/15 bg-steel">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`flex w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-start hover:bg-paper/5 sm:px-5 sm:py-4 ${integrationFocus}`}
      >
        <span>
          <span className="font-display text-base text-paper">{label}</span>
          {hint && <span className="mt-1 block font-mono text-xs text-paper/60 [overflow-wrap:anywhere]">{hint}</span>}
        </span>
        <span className={`text-xs ${configured ? (row?.enabled ? "text-emerald-300" : "text-amber-200") : "text-paper/40"}`}>
          {configured ? (row?.enabled ? copy.configured : copy.disable) : copy.notConfigured}
        </span>
      </button>

      {open && (
        <div id={panelId} className="grid gap-3 border-t border-paper/10 px-4 py-4 sm:grid-cols-2 sm:px-5">
          <label className="block text-xs text-paper/60">
            {copy.clientId}
            <input value={clientId} onChange={(e) => setClientId(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
          </label>

          <label className="block text-xs text-paper/60">
            {copy.secret}
            <input type="password" autoComplete="new-password" value={secret} onChange={(e) => setSecret(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
          </label>

          <p className="font-mono text-[0.625rem] text-paper/40 sm:col-span-2" dir="ltr">
            {redirect}
          </p>

          {provider === "custom" && (
            <>
              <label className="block text-xs text-paper/60">
                Authorize URL
                <input value={authorizeUrl} onChange={(e) => setAuthorizeUrl(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
              </label>
              <label className="block text-xs text-paper/60">
                Token URL
                <input value={tokenUrl} onChange={(e) => setTokenUrl(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
              </label>
              <label className="block text-xs text-paper/60">
                UserInfo URL
                <input value={userInfoUrl} onChange={(e) => setUserInfoUrl(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
              </label>
              <label className="block text-xs text-paper/60">
                Redirect URI
                <input value={redirectUri} onChange={(e) => setRedirectUri(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
              </label>
            </>
          )}

          <label className="block text-xs text-paper/60">
            {copy.scope}
            <input value={scope} onChange={(e) => setScope(e.target.value)} dir="ltr" className="mt-1 w-full border border-paper/20 bg-ink px-3 py-2 font-mono text-xs text-paper" />
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button type="button" onClick={submit} disabled={saving} className="btn btn--primary btn--sm">{copy.save}</button>
            {configured && (
              <button type="button" onClick={toggle} disabled={saving} className="border border-paper/25 px-3 py-2 text-xs text-paper/70 hover:border-paper/40 hover:text-paper">
                {row?.enabled ? copy.disable : copy.enable}
              </button>
            )}
            {done && <span className="text-xs text-paper/60">{done}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
