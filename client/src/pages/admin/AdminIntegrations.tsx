import { useEffect, useState, type KeyboardEvent } from "react";
import { useLocation, useSearch } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "./AdminDashboard";
import LocalMailDraftSettings from "./LocalMailDraftSettings";
import MailDraftEditorialSettings, { mailDraftTabCopy } from "./MailDraftEditorialSettings";
import ProductionBackupPanel, { productionBackupTabLabel } from "./ProductionBackupPanel";

const COPY = {
  fr: { title:"Canaux de notification", intro:"Connectez l’e-mail transactionnel et WhatsApp Business. Les clés sont chiffrées et ne sont jamais réaffichées.", email:"E-mail · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"Clé API (saisie pour remplacer)", keyHelp:"Clé chiffrée côté serveur; vide = conserver la clé actuelle.", testTo:"Destinataire du test", save:"Enregistrer la connexion", test:"Envoyer un test", ready:"Connecté", missing:"À configurer", phoneId:"Phone Number ID Meta", adminPhone:"WhatsApp interne (format +...)", version:"Version Graph API", newTemplate:"Modèle approuvé · nouvelle commande", statusTemplate:"Modèle approuvé · mise à jour client", photoTemplate:"Modèle approuvé · photo expédition", testTemplate:"Modèle approuvé pour le test", guidance:"Dans Meta Business : associez un numéro à WhatsApp Cloud API, créez et faites approuver les modèles ci-dessus, puis donnez au jeton l’accès whatsapp_business_messaging. Les clients doivent consentir avant les messages WhatsApp.", saved:"Configuration enregistrée.", clear:"Effacer la clé enregistrée", customer:"Les mises à jour client utilisent le modèle WhatsApp si le client a activé cette option.", emailRouting:"Routage et événements e-mail", emailRecipient:"Adresse de réception des commandes et demandes", emailFrom:"Adresse d’expédition vérifiée", notifyNewOrders:"Alerter à chaque nouvelle commande", notifyOrderStatus:"Envoyer au client les changements de statut", notifyQuotes:"Alerter à chaque demande de devis", notifyReturns:"Alerter à chaque demande de retour", saveRouting:"Enregistrer le routage" },
  en: { title:"Notification channels", intro:"Connect transactional email and WhatsApp Business. API keys are encrypted and never shown again.", email:"Email · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"API key (enter to replace)", keyHelp:"Encrypted on the server; leave blank to keep the current key.", testTo:"Test recipient", save:"Save connection", test:"Send a test", ready:"Connected", missing:"Needs setup", phoneId:"Meta Phone Number ID", adminPhone:"Internal WhatsApp (format +...)", version:"Graph API version", newTemplate:"Approved template · new order", statusTemplate:"Approved template · customer update", photoTemplate:"Approved template · shipment photo", testTemplate:"Approved template for tests", guidance:"In Meta Business: connect a number to WhatsApp Cloud API, create and approve the templates above, then grant whatsapp_business_messaging to the token. Customers must opt in before WhatsApp messages.", saved:"Configuration saved.", clear:"Clear saved key", customer:"Customer updates use the WhatsApp template only when the customer opts in.", emailRouting:"Email routing and events", emailRecipient:"Recipient for orders and requests", emailFrom:"Verified sender address", notifyNewOrders:"Notify on every new order", notifyOrderStatus:"Send order status updates to customers", notifyQuotes:"Notify on new quote requests", notifyReturns:"Notify on return requests", saveRouting:"Save routing" },
  tr: { title:"Bildirim kanalları", intro:"İşlemsel e-posta ve WhatsApp Business bağlantısı kurun. API anahtarları şifrelenir ve tekrar gösterilmez.", email:"E-posta · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"API anahtarı (değiştirmek için girin)", keyHelp:"Sunucuda şifrelenir; boş bırakırsanız mevcut anahtar korunur.", testTo:"Test alıcısı", save:"Bağlantıyı kaydet", test:"Test gönder", ready:"Bağlı", missing:"Kurulum gerekli", phoneId:"Meta Phone Number ID", adminPhone:"Dahili WhatsApp (+... biçimi)", version:"Graph API sürümü", newTemplate:"Onaylı şablon · yeni sipariş", statusTemplate:"Onaylı şablon · müşteri güncellemesi", photoTemplate:"Onaylı şablon · sevkiyat fotoğrafı", testTemplate:"Test için onaylı şablon", guidance:"Meta Business içinde numarayı WhatsApp Cloud API’ye bağlayın, yukarıdaki şablonları oluşturup onaylatın ve belirtece whatsapp_business_messaging izni verin. WhatsApp mesajlarından önce müşteri onayı gerekir.", saved:"Yapılandırma kaydedildi.", clear:"Kaydedilmiş anahtarı sil", customer:"Müşteri bildirimleri yalnızca müşteri izin verdiyse WhatsApp şablonunu kullanır.", emailRouting:"E-posta yönlendirme ve olaylar", emailRecipient:"Sipariş ve taleplerin alıcı adresi", emailFrom:"Doğrulanmış gönderici adresi", notifyNewOrders:"Her yeni siparişte bildirim gönder", notifyOrderStatus:"Müşteriye sipariş durumu güncellemeleri gönder", notifyQuotes:"Yeni teklif talebinde bildirim gönder", notifyReturns:"İade taleplerinde bildirim gönder", saveRouting:"Yönlendirmeyi kaydet" },
  ar: { title:"قنوات الإشعارات", intro:"اربط البريد الإلكتروني وواتساب للأعمال. يتم تشفير مفاتيح API ولا يعاد عرضها.", email:"البريد · Resend", wa:"واتساب للأعمال · Meta Cloud API", key:"مفتاح API (أدخله للاستبدال)", keyHelp:"مشفّر على الخادم؛ اتركه فارغًا للاحتفاظ بالمفتاح الحالي.", testTo:"مستلم الاختبار", save:"حفظ الاتصال", test:"إرسال اختبار", ready:"متصل", missing:"يتطلب الإعداد", phoneId:"معرّف رقم الهاتف في Meta", adminPhone:"واتساب داخلي (+...)", version:"إصدار Graph API", newTemplate:"قالب معتمد · طلب جديد", statusTemplate:"قالب معتمد · تحديث العميل", photoTemplate:"قالب معتمد · صورة الشحن", testTemplate:"قالب اختبار معتمد", guidance:"في Meta Business اربط الرقم بـ WhatsApp Cloud API، وأنشئ القوالب أعلاه واعتمدها، ثم امنح الرمز whatsapp_business_messaging. يجب موافقة العميل قبل رسائل واتساب.", saved:"تم حفظ الإعدادات.", clear:"مسح المفتاح المحفوظ", customer:"تُرسل تحديثات واتساب للعميل بعد موافقته فقط.", emailRouting:"توجيه البريد والأحداث", emailRecipient:"مستلم الطلبات والطلبات الخاصة", emailFrom:"عنوان إرسال موثّق", notifyNewOrders:"الإشعار بكل طلب جديد", notifyOrderStatus:"إرسال تحديثات الطلب للعميل", notifyQuotes:"الإشعار بطلبات الأسعار", notifyReturns:"الإشعار بطلبات الإرجاع", saveRouting:"حفظ التوجيه" },
  ru: { title:"Каналы уведомлений", intro:"Подключите почту и WhatsApp Business. Ключи API шифруются и больше не отображаются.", email:"Почта · Resend", wa:"WhatsApp Business · Meta Cloud API", key:"Ключ API (введите для замены)", keyHelp:"Шифруется на сервере; пустое поле сохраняет текущий ключ.", testTo:"Получатель теста", save:"Сохранить подключение", test:"Отправить тест", ready:"Подключено", missing:"Нужна настройка", phoneId:"Meta Phone Number ID", adminPhone:"Внутренний WhatsApp (+...)", version:"Версия Graph API", newTemplate:"Одобренный шаблон · новый заказ", statusTemplate:"Одобренный шаблон · обновление клиента", photoTemplate:"Одобренный шаблон · фото отправки", testTemplate:"Одобренный шаблон для теста", guidance:"В Meta Business подключите номер к WhatsApp Cloud API, создайте и подтвердите шаблоны выше, выдайте токену whatsapp_business_messaging. Перед WhatsApp-сообщениями требуется согласие клиента.", saved:"Настройки сохранены.", clear:"Удалить сохранённый ключ", customer:"Сообщения клиенту в WhatsApp отправляются только при его согласии.", emailRouting:"Маршрутизация почты и события", emailRecipient:"Получатель заказов и обращений", emailFrom:"Подтверждённый адрес отправителя", notifyNewOrders:"Уведомлять о каждом новом заказе", notifyOrderStatus:"Отправлять клиенту изменения статуса", notifyQuotes:"Уведомлять о запросах цены", notifyReturns:"Уведомлять о возвратах", saveRouting:"Сохранить маршрутизацию" },
} as const;

// Libellés de l'onglet « Modes de connexion » (fournisseurs OAuth côté client).
// Les noms de fournisseurs sont des noms propres : seuls les textes d'aide changent.
const FCM_COPY = {
  fr: { title: "Notifications mobiles · Firebase", credential: "JSON du compte de service Firebase", help: "Collez le JSON de la clé de compte de service (pas google-services.json). Il sera chiffré et ne sera jamais réaffiché.", guidance: "Dans Google Cloud, accordez au compte de service le rôle Firebase Cloud Messaging API Admin. Installez ensuite les APK compilés avec la configuration Firebase.", test: "Envoyer un test aux appareils de ce compte", testSent: "Notification test envoyée." },
  en: { title: "Mobile notifications · Firebase", credential: "Firebase service account JSON", help: "Paste the service account key JSON (not google-services.json). It is encrypted and never shown again.", guidance: "In Google Cloud, grant the service account the Firebase Cloud Messaging API Admin role. Install APKs built with the Firebase app configuration.", test: "Send a test to this account’s devices", testSent: "Test notification sent." },
  tr: { title: "Mobil bildirimler · Firebase", credential: "Firebase hizmet hesabı JSON", help: "Hizmet hesabı anahtar JSON’unu yapıştırın (google-services.json değil). Şifrelenir ve tekrar gösterilmez.", guidance: "Google Cloud’da hizmet hesabına Firebase Cloud Messaging API Admin rolünü verin. Firebase yapılandırmasıyla derlenmiş APK’ları yükleyin.", test: "Bu hesabın cihazlarına test gönder", testSent: "Test bildirimi gönderildi." },
  ar: { title: "إشعارات الهاتف · Firebase", credential: "ملف JSON لحساب خدمة Firebase", help: "الصق ملف JSON لمفتاح حساب الخدمة (وليس google-services.json). سيُشفّر ولن يظهر مجددًا.", guidance: "امنح حساب الخدمة دور Firebase Cloud Messaging API Admin في Google Cloud، ثم ثبّت ملفات APK المبنية بإعداد Firebase.", test: "إرسال اختبار إلى أجهزة هذا الحساب", testSent: "تم إرسال إشعار الاختبار." },
  ru: { title: "Мобильные уведомления · Firebase", credential: "JSON сервисного аккаунта Firebase", help: "Вставьте JSON ключа сервисного аккаунта (не google-services.json). Он будет зашифрован и больше не отобразится.", guidance: "Назначьте сервисному аккаунту роль Firebase Cloud Messaging API Admin в Google Cloud и установите APK, собранные с настройками Firebase.", test: "Отправить тест на устройства аккаунта", testSent: "Тестовое уведомление отправлено." },
  uk: { title: "Мобільні сповіщення · Firebase", credential: "JSON сервісного облікового запису Firebase", help: "Вставте JSON ключа сервісного облікового запису (не google-services.json). Він буде зашифрований і більше не відображатиметься.", guidance: "Надайте сервісному обліковому запису роль Firebase Cloud Messaging API Admin у Google Cloud і встановіть APK, зібрані з конфігурацією Firebase.", test: "Надіслати тест на пристрої цього облікового запису", testSent: "Тестове сповіщення надіслано." },
} as const;

const LOGIN_COPY = {
  fr: { tab:"Modes de connexion", intro:"Un client peut créer un compte avec son adresse e-mail, ou se connecter avec un fournisseur ci-dessous. Les identifiants sont chiffrés en base et ne quittent jamais le serveur. Un fournisseur apparaît sur la page de connexion dès que son identifiant client et son secret sont enregistrés.", none:"Aucun fournisseur configuré pour l'instant : seule la connexion par e-mail fonctionne.", clientId:"Identifiant client", secret:"Secret (saisie pour remplacer)", scope:"Portées demandées", save:"Enregistrer", enable:"Activer", disable:"Désactiver", saved:"Enregistré.", failed:"Échec de l'enregistrement.", client:"Connexion des clients", configured:"Configuré", notConfigured:"À configurer" },
  en: { tab:"Sign-in methods", intro:"A customer can create an account with an email address, or sign in with a provider below. Credentials are encrypted in the database and never leave the server. A provider appears on the sign-in page as soon as its client ID and secret are saved.", none:"No provider configured yet: only email sign-in works.", clientId:"Client ID", secret:"Secret (enter to replace)", scope:"Requested scopes", save:"Save", enable:"Enable", disable:"Disable", saved:"Saved.", failed:"Saving failed.", client:"Customer sign-in", configured:"Configured", notConfigured:"Needs setup" },
  tr: { tab:"Giriş yöntemleri", intro:"Müşteri e-posta ile hesap açabilir veya aşağıdaki sağlayıcılarla giriş yapabilir. Kimlik bilgileri veritabanında şifrelenir ve sunucudan çıkmaz. Sağlayıcı, istemci kimliği ve gizli anahtarı kaydedildiğinde giriş sayfasında görünür.", none:"Henüz sağlayıcı yapılandırılmadı: yalnızca e-posta ile giriş çalışır.", clientId:"İstemci kimliği", secret:"Gizli anahtar (değiştirmek için girin)", scope:"İstenen kapsamlar", save:"Kaydet", enable:"Etkinleştir", disable:"Devre dışı bırak", saved:"Kaydedildi.", failed:"Kaydetme başarısız.", client:"Müşteri girişi", configured:"Yapılandırıldı", notConfigured:"Kurulum gerekli" },
  ar: { tab:"طرق تسجيل الدخول", intro:"يمكن للعميل إنشاء حساب بالبريد الإلكتروني أو تسجيل الدخول بأحد المزودين أدناه. تُشفَّر بيانات الاعتماد في قاعدة البيانات ولا تغادر الخادم. يظهر المزود في صفحة الدخول بعد حفظ معرّف العميل والسر.", none:"لا يوجد مزود مُعدّ بعد: يعمل تسجيل الدخول بالبريد فقط.", clientId:"معرّف العميل", secret:"السر (أدخله للاستبدال)", scope:"النطاقات المطلوبة", save:"حفظ", enable:"تفعيل", disable:"تعطيل", saved:"تم الحفظ.", failed:"فشل الحفظ.", client:"تسجيل دخول العملاء", configured:"مُعدّ", notConfigured:"يتطلب الإعداد" },
  ru: { tab:"Способы входа", intro:"Клиент может создать аккаунт по электронной почте или войти через провайдера ниже. Учётные данные шифруются в базе и не покидают сервер. Провайдер появляется на странице входа после сохранения идентификатора клиента и секрета.", none:"Провайдеры пока не настроены: работает только вход по почте.", clientId:"Идентификатор клиента", secret:"Секрет (введите для замены)", scope:"Запрошенные области", save:"Сохранить", enable:"Включить", disable:"Отключить", saved:"Сохранено.", failed:"Не удалось сохранить.", client:"Вход клиентов", configured:"Настроено", notConfigured:"Нужна настройка" },
} as const;

type Provider = "resend" | "whatsapp" | "firebase";
type Draft = { secret: string; clearSecret: boolean; to: string; settings: Record<string, string> };
const EMPTY: Record<Provider, Draft> = { resend:{secret:"",clearSecret:false,to:"",settings:{}}, whatsapp:{secret:"",clearSecret:false,to:"",settings:{graphApiVersion:"v27.0"}}, firebase:{secret:"",clearSecret:false,to:"",settings:{}} };

const integrationTabs = ["channels","login","backups","ai-api"] as const;
type IntegrationTab = (typeof integrationTabs)[number];

export default function AdminIntegrations() {
  const { t, locale } = useI18n(); const copy = COPY[locale==="uk"?"en":locale] ?? COPY.fr; const loginCopy = LOGIN_COPY[locale==="uk"?"en":locale] ?? LOGIN_COPY.fr;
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
  const [,navigate] = useLocation();
  const requestedTab = new URLSearchParams(useSearch()).get("tab");
  const activeTab = integrationTabs.find(tab=>tab===requestedTab) ?? "channels";
  const aiTab = mailDraftTabCopy(locale);
  const tabLabel = (tab:IntegrationTab) => tab === "channels" ? copy.title : tab === "login" ? loginCopy.tab
    : tab === "backups" ? productionBackupTabLabel(locale) : aiTab.tab;
  function setActiveTab(tab: IntegrationTab) {
    navigate(tab === "channels" ? "/admin/integrations" : `/admin/integrations?tab=${tab}`, { replace: true });
  }
  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, tab: IntegrationTab) {
    const index = integrationTabs.indexOf(tab);
    const direction = locale === "ar" ? -1 : 1;
    const next = e.key === "Home" ? 0 : e.key === "End" ? integrationTabs.length-1
      : e.key === "ArrowRight" ? index+direction : e.key === "ArrowLeft" ? index-direction : undefined;
    if (next === undefined) return;
    e.preventDefault();
    const target = integrationTabs[(next+integrationTabs.length) % integrationTabs.length];
    setActiveTab(target);
    document.getElementById(`integration-tab-${target}`)?.focus();
  }
  const save = trpc.integrations.save.useMutation({onSuccess:(_,input)=>{setDraft((v)=>({...v,[input.provider]:{...v[input.provider],secret:"",clearSecret:false}}));setMessage((v)=>({...v,[input.provider]:copy.saved}));void utils.integrations.status.invalidate();},onError:(e,input)=>setMessage((v)=>({...v,[input.provider]:e.message}))});
  const testEmail=trpc.integrations.testEmail.useMutation({onSuccess:(r)=>setMessage(v=>({...v,resend:r.sent?"E-mail de test envoyé.":r.detail??"Échec de l’envoi."})),onError:e=>setMessage(v=>({...v,resend:e.message}))});
  const testWa=trpc.integrations.testWhatsApp.useMutation({onSuccess:(r)=>setMessage(v=>({...v,whatsapp:r.sent?"Message WhatsApp envoyé.":r.detail??"Échec de l’envoi."})),onError:e=>setMessage(v=>({...v,whatsapp:e.message}))});
  const testFcm=trpc.integrations.testPush.useMutation({onSuccess:(r)=>setMessage(v=>({...v,firebase:r.sent?fcmCopy.testSent:r.detail??"Échec de l’envoi."})),onError:e=>setMessage(v=>({...v,firebase:e.message}))});
  const current=(provider:Provider)=>status.data?.find((x)=>x.provider===provider);
  function set(provider:Provider,field:keyof Draft,value:unknown){setDraft(v=>({...v,[provider]:{...v[provider],[field]:value}}));}
  function setSetting(provider:Provider,key:string,value:string){setDraft(v=>({...v,[provider]:{...v[provider],settings:{...v[provider].settings,[key]:value}}}));}
  function init(provider:Provider){const row=current(provider);return {...EMPTY[provider],...draft[provider],settings:{...row?.settings,...draft[provider].settings}};}
  function panel(provider:Provider) {
    const c=init(provider); const row=current(provider); const whatsapp=provider==="whatsapp"; const firebase=provider==="firebase";
    const fields=whatsapp?[["phoneNumberId",copy.phoneId],["adminPhone",copy.adminPhone],["graphApiVersion",copy.version],["newOrderTemplate",copy.newTemplate],["orderStatusTemplate",copy.statusTemplate],["shipmentPhotoTemplate",copy.photoTemplate],["testTemplate",copy.testTemplate]]:[];
    const heading=firebase?fcmCopy.title:whatsapp?copy.wa:"Resend · Marketing";
    return <section key={provider} className="border border-paper/15 bg-steel p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-display text-xl text-paper">{heading}</h3><p className={`mt-1 text-xs ${row?.configured?"text-emerald-300":"text-amber-200"}`}>{row?.configured?copy.ready:copy.missing}</p></div>{row?.updatedAt&&<span className="font-mono text-[0.625rem] text-paper/40">{new Date(row.updatedAt).toLocaleString()}</span>}</div>
      <div className="grid gap-3 sm:grid-cols-2">{fields.map(([key,label])=><label key={key} className="text-xs text-paper/55">{label}<input value={c.settings[key]??""} onChange={e=>setSetting(provider,key,e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>)}<label className="text-xs text-paper/55 sm:col-span-2">{firebase?fcmCopy.credential:copy.key}{firebase?<textarea rows={8} spellCheck={false} autoComplete="off" value={c.secret} onChange={e=>set(provider,"secret",e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink font-mono text-xs text-paper" />:<input type="password" autoComplete="new-password" value={c.secret} onChange={e=>set(provider,"secret",e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />}<span className="mt-1 block text-paper/35">{firebase?fcmCopy.help:row?.configured?copy.keyHelp:"La clé ne sera pas affichée après l’enregistrement."}</span></label>{row?.configured&&<label className="flex items-center gap-2 text-xs text-paper/55 sm:col-span-2"><input type="checkbox" checked={c.clearSecret} onChange={e=>set(provider,"clearSecret",e.target.checked)} />{copy.clear}</label>}</div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" disabled={save.isPending} onClick={()=>save.mutate({provider,secret:c.secret||undefined,clearSecret:c.clearSecret,settings:c.settings})} className="btn btn--primary btn--sm">{copy.save}</button>{!firebase&&<><input aria-label={copy.testTo} value={c.to} onChange={e=>set(provider,"to",e.target.value)} placeholder={whatsapp?"+905...":"admin@example.com"} className="input min-w-48 flex-1 border-paper/20 bg-ink text-paper" /><button type="button" disabled={whatsapp?!row?.configured||testWa.isPending:!vds.data?.configured||testEmail.isPending} onClick={()=>whatsapp?testWa.mutate({to:c.to}):testEmail.mutate({to:c.to})} className="btn btn--ghost btn--sm text-paper">{copy.test}{!whatsapp?" · VDS":""}</button></>} {firebase&&<button type="button" disabled={!row?.configured||testFcm.isPending} onClick={()=>testFcm.mutate()} className="btn btn--ghost btn--sm text-paper">{fcmCopy.test}</button>}</div>
      {message[provider]&&<p role="status" className="mt-3 text-xs text-brand-soft">{message[provider]}</p>}{whatsapp&&<p className="mt-4 border-s border-brand/60 ps-3 text-xs leading-relaxed text-paper/50">{copy.guidance}<br/><br/>{copy.customer}</p>}{firebase&&<p className="mt-4 border-s border-brand/60 ps-3 text-xs leading-relaxed text-paper/50">{fcmCopy.guidance}</p>}
    </section>;
  }
  const mailRows = (mailSettings.data ?? []).filter((row) => row.group === "email");
  const setMail = (key:string,value:string) => setMailDraft(v=>({...v,[key]:value}));
  const field = (key:string,label:string) => <label key={key} className="text-xs text-paper/55">{label}<input type={key === "email.recipient" ? "email" : "text"} value={mailDraft[key] ?? ""} onChange={e=>setMail(key,e.target.value)} className="input mt-1 w-full border-paper/20 bg-ink text-paper" /></label>;
  const toggle = (key:string,label:string) => <label key={key} className="flex items-center gap-2 text-sm text-paper/65"><input type="checkbox" checked={(mailDraft[key] ?? "true") === "true"} onChange={e=>setMail(key,e.target.checked?"true":"false")} />{label}</label>;
  return (
    <AdminShell>
      <div className="mb-6">
        <p className="eyebrow mb-1">{t("adm.navSystem")}</p>
        <h2 className="font-display text-2xl font-semibold text-paper">{activeTab === "ai-api" || activeTab === "backups" ? tabLabel(activeTab) : copy.title}</h2>
        {activeTab !== "backups" && <p className="mt-2 max-w-3xl text-sm text-paper/55">{activeTab === "ai-api" ? aiTab.top : copy.intro}</p>}
      </div>
      {/* Onglets : canaux de notification · modes de connexion des clients.
          La page des fournisseurs OAuth vit désormais ici (elle était une
          entrée séparée du menu admin). */}
      <div role="tablist" aria-label={t("adm.integrations")} className="mb-5 flex flex-wrap gap-1 border-b border-paper/15">
        {integrationTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`integration-tab-${tab}`}
            aria-selected={activeTab === tab}
            aria-controls={`integration-panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            onKeyDown={e=>onTabKey(e,tab)}
            onClick={() => setActiveTab(tab)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm transition-colors ${activeTab === tab ? "border-brand text-paper" : "border-transparent text-paper/50 hover:text-paper/80"}`}
          >
            {tabLabel(tab)}
          </button>
        ))}
      </div>
      {integrationTabs.filter(tab=>tab!==activeTab).map(tab=><div key={tab} hidden
        role="tabpanel" id={`integration-panel-${tab}`} aria-labelledby={`integration-tab-${tab}`} />)}
      <div role="tabpanel" id={`integration-panel-${activeTab}`} aria-labelledby={`integration-tab-${activeTab}`}>
      {activeTab === "backups" ? <ProductionBackupPanel /> : activeTab === "login" ? <LoginProvidersSection copy={loginCopy} />
        : activeTab === "ai-api" ? <><MailDraftEditorialSettings /><LocalMailDraftSettings /></> : (
        <div>
          <section className="mb-5 border border-paper/15 bg-steel p-5"><div className="mb-4"><h3 className="font-display text-xl text-paper">{copy.emailRouting}</h3><p className="mt-1 text-xs text-paper/45">{copy.intro}</p></div>{mailSettings.isLoading?<p className="text-sm text-paper/50">{t("adm.loading")}</p>:<><div className="grid gap-3 sm:grid-cols-2">{field("email.recipient",copy.emailRecipient)}<div>VDS · {vds.data?.configured?copy.ready:copy.missing}<br/>no-reply@semelsavunma.com.tr<br/>contact@semelsavunma.com.tr</div></div><div className="mt-4 grid gap-3 sm:grid-cols-2">{toggle("email.notify.newOrders",copy.notifyNewOrders)}{toggle("email.notify.orderStatus",copy.notifyOrderStatus)}{toggle("email.notify.quotes",copy.notifyQuotes)}{toggle("email.notify.returns",copy.notifyReturns)}</div><button type="button" disabled={saveMail.isPending||mailRows.length===0} onClick={()=>saveMail.mutate({items:mailRows.map(row=>({key:row.key,value:mailDraft[row.key]??row.value,label:row.label,group:row.group,kind:row.kind as "text"|"textarea"|"email"|"tel"|"url"|"toggle"}))})} className="btn btn--primary btn--sm mt-4">{copy.saveRouting}</button></>}</section>
          {status.isLoading?<p className="text-paper/50">{t("adm.loading")}</p>:<div className="grid gap-5 lg:grid-cols-2"><div>{panel("resend")}<div className="flex flex-wrap gap-3 py-3">
            {(["greetings","news"] as const).map(template=><button key={template} className="btn btn--ghost btn--sm" disabled={draftCampaign.isPending} onClick={()=>draftCampaign.mutate({template})}>Resend · Brouillon / Taslak · {template}</button>)}
            <p role="status">{draftCampaign.error?.message??draftCampaign.data?.id}</p>
          </div></div>{panel("whatsapp")}{panel("firebase")}</div>}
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
      <div className="border border-paper/15 bg-steel p-5">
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
    <div className="border border-paper/15 bg-steel">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left"
      >
        <span>
          <span className="font-display text-base text-paper">{label}</span>
          {hint && <span className="mt-1 block font-mono text-[0.625rem] text-paper/40">{hint}</span>}
        </span>
        <span className={`text-xs ${configured ? (row?.enabled ? "text-emerald-300" : "text-amber-200") : "text-paper/40"}`}>
          {configured ? (row?.enabled ? copy.configured : copy.disable) : copy.notConfigured}
        </span>
      </button>

      {open && (
        <div className="grid gap-3 border-t border-paper/10 px-5 py-4 sm:grid-cols-2">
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
