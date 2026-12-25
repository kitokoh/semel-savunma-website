import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { integrationSurface } from "./IntegrationPresentation";

const COPY = {
  fr: {
    tab: "e-Fatura", title: "e-Fatura · GİB (entegratör)", intro: "Émission des factures électroniques turques via un prestataire agréé. La clé API est chiffrée et n'est jamais réaffichée.",
    endpoint: "URL de l'API du fournisseur", apiKey: "Clé API (saisie pour remplacer)", keyHelp: "Chiffrée côté serveur ; vide = conserver la clé actuelle.",
    companyVkn: "VKN de l'entreprise", companyName: "Raison sociale", companyTaxOffice: "Bureau des impôts", companyAddress: "Adresse", companyCity: "Ville",
    authMode: "Mode d'authentification", issuePath: "Chemin d'émission (ex. /invoices)", testMode: "Mode test (ne pas émettre de facture réelle)",
    save: "Enregistrer la connexion", saved: "Configuration enregistrée.", ready: "Connecté", missing: "À configurer",
    clear: "Effacer la clé enregistrée", guidance: "Renseignez l'URL et les identifiants fournis par votre prestataire e-Fatura agréé (entegratör). Une facture n'est marquée émise que si le fournisseur répond par un UUID et un statut d'acceptation.",
  },
  en: {
    tab: "e-Fatura", title: "e-Fatura · GİB (integrator)", intro: "Issue Turkish e-invoices through an accredited provider. The API key is encrypted and never shown again.",
    endpoint: "Provider API URL", apiKey: "API key (enter to replace)", keyHelp: "Encrypted on the server; leave blank to keep the current key.",
    companyVkn: "Company VKN", companyName: "Legal name", companyTaxOffice: "Tax office", companyAddress: "Address", companyCity: "City",
    authMode: "Authentication mode", issuePath: "Issue path (e.g. /invoices)", testMode: "Test mode (do not issue real invoices)",
    save: "Save connection", saved: "Configuration saved.", ready: "Connected", missing: "Needs setup",
    clear: "Clear saved key", guidance: "Enter the URL and credentials from your accredited e-Fatura provider (entegratör). An invoice is marked issued only when the provider returns a UUID and an acceptance status.",
  },
  tr: {
    tab: "e-Fatura", title: "e-Fatura · GİB (entegratör)", intro: "Yetkili entegratör üzerinden Türk e-faturası düzenleyin. API anahtarı şifrelenir ve tekrar gösterilmez.",
    endpoint: "Sağlayıcı API adresi", apiKey: "API anahtarı (değiştirmek için girin)", keyHelp: "Sunucuda şifrelenir; boş bırakırsanız mevcut anahtar korunur.",
    companyVkn: "Şirket VKN", companyName: "Ünvan", companyTaxOffice: "Vergi dairesi", companyAddress: "Adres", companyCity: "Şehir",
    authMode: "Kimlik doğrulama modu", issuePath: "Düzenleme yolu (örn. /invoices)", testMode: "Test modu (gerçek fatura düzenleme)",
    save: "Bağlantıyı kaydet", saved: "Yapılandırma kaydedildi.", ready: "Bağlı", missing: "Kurulum gerekli",
    clear: "Kaydedilmiş anahtarı sil", guidance: "Yetkili e-Fatura entegratörünüzün verdiği adresi ve kimlik bilgilerini girin. Bir fatura yalnızca sağlayıcı UUID ve kabul durumu döndürdüğünde düzenlenmiş sayılır.",
  },
  ar: {
    tab: "e-Fatura", title: "e-Fatura · GİB (مزوّد)", intro: "إصدار الفواتير الإلكترونية التركية عبر مزوّد معتمد. يُشفَّر مفتاح API ولا يُعرض مرة أخرى.",
    endpoint: "عنوان API المزوّد", apiKey: "مفتاح API (أدخله للاستبدال)", keyHelp: "مشفّر على الخادم؛ اتركه فارغًا للاحتفاظ بالمفتاح الحالي.",
    companyVkn: "VKN الشركة", companyName: "الاسم القانوني", companyTaxOffice: "مكتب الضرائب", companyAddress: "العنوان", companyCity: "المدينة",
    authMode: "وضع المصادقة", issuePath: "مسار الإصدار (مثل /invoices)", testMode: "وضع الاختبار (عدم إصدار فواتير حقيقية)",
    save: "حفظ الاتصال", saved: "تم حفظ الإعدادات.", ready: "متصل", missing: "يتطلب الإعداد",
    clear: "مسح المفتاح المحفوظ", guidance: "أدخل العنوان وبيانات الاعتماد من مزوّد e-Fatura المعتمد. لا تُعتبر الفاتورة صادرة إلا إذا أعاد المزوّد UUID وحالة قبول.",
  },
  ru: {
    tab: "e-Fatura", title: "e-Fatura · GİB (интегратор)", intro: "Выставление турецких электронных счетов через аккредитованного провайдера. Ключ API шифруется и больше не показывается.",
    endpoint: "URL API провайдера", apiKey: "Ключ API (введите для замены)", keyHelp: "Шифруется на сервере; пустое поле сохраняет текущий ключ.",
    companyVkn: "VKN компании", companyName: "Юридическое название", companyTaxOffice: "Налоговая инспекция", companyAddress: "Адрес", companyCity: "Город",
    authMode: "Режим аутентификации", issuePath: "Путь выставления (напр. /invoices)", testMode: "Тестовый режим (не выставлять реальные счета)",
    save: "Сохранить подключение", saved: "Настройки сохранены.", ready: "Подключено", missing: "Требуется настройка",
    clear: "Удалить сохранённый ключ", guidance: "Укажите URL и учётные данные вашего аккредитованного провайдера e-Fatura. Счёт считается выставленным только если провайдер вернул UUID и статус принятия.",
  },
  uk: {
    tab: "e-Fatura", title: "e-Fatura · GİB (інтегратор)", intro: "Виставлення турецьких електронних рахунків через акредитованого провайдера. Ключ API шифрується і більше не показується.",
    endpoint: "URL API провайдера", apiKey: "Ключ API (введіть для заміни)", keyHelp: "Шифрується на сервері; порожнє поле зберігає поточний ключ.",
    companyVkn: "VKN компанії", companyName: "Юридична назва", companyTaxOffice: "Податкова інспекція", companyAddress: "Адреса", companyCity: "Місто",
    authMode: "Режим автентифікації", issuePath: "Шлях виставлення (напр. /invoices)", testMode: "Тестовий режим (не виставляти реальні рахунки)",
    save: "Зберегти підключення", saved: "Налаштування збережено.", ready: "Підключено", missing: "Потрібне налаштування",
    clear: "Видалити збережений ключ", guidance: "Вкажіть URL та облікові дані вашого акредитованого провайдера e-Fatura. Рахунок вважається виставленим лише якщо провайдер повернув UUID і статус прийняття.",
  },
} as const;

export function efaturaTabLabel(locale: string) {
  return (COPY[locale as keyof typeof COPY] ?? COPY.fr).tab;
}

export default function EfaturaIntegration() {
  const { locale } = useI18n();
  const c = COPY[locale as keyof typeof COPY] ?? COPY.fr;
  const utils = trpc.useUtils();
  const status = trpc.integrations.status.useQuery();
  const row = status.data?.find((x) => x.provider === "efatura");
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [secret, setSecret] = useState("");
  const [clearSecret, setClearSecret] = useState(false);
  const [message, setMessage] = useState("");
  const save = trpc.integrations.save.useMutation({
    onSuccess: () => { setSecret(""); setClearSecret(false); setMessage(c.saved); void utils.integrations.status.invalidate(); },
    onError: (e) => setMessage(e.message),
  });
  const merged = { ...(row?.settings ?? {}), ...settings };
  const field = (key: string, label: string) => (
    <label key={key} className="text-xs text-paper/55">{label}
      <input value={merged[key] ?? ""} onChange={(e) => setSettings((v) => ({ ...v, [key]: e.target.value }))}
        className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
    </label>
  );
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm leading-relaxed text-paper/70">{c.intro}</p>
      <section className={`${integrationSurface} border-amber-400/35`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-xl text-paper">{c.title}</h3>
          <span className={row?.configured ? "text-xs text-emerald-300" : "text-xs text-amber-200"}>{row?.configured ? c.ready : c.missing}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("endpoint", c.endpoint)}
          {field("companyVkn", c.companyVkn)}
          {field("companyName", c.companyName)}
          {field("companyTaxOffice", c.companyTaxOffice)}
          {field("companyAddress", c.companyAddress)}
          {field("companyCity", c.companyCity)}
          {field("issuePath", c.issuePath)}
          <label className="text-xs text-paper/55">{c.authMode}
            <select value={merged.authMode ?? "bearer"} onChange={(e) => setSettings((v) => ({ ...v, authMode: e.target.value }))}
              className="input mt-1 w-full border-paper/20 bg-ink text-paper">
              <option value="bearer">Bearer</option>
              <option value="basic">Basic</option>
              <option value="header">X-Api-Key</option>
            </select>
          </label>
          <label className="text-xs text-paper/55 sm:col-span-2">{c.apiKey}
            <input type="password" autoComplete="new-password" value={secret} onChange={(e) => setSecret(e.target.value)}
              className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
            <span className="mt-1 block text-paper/35">{c.keyHelp}</span>
          </label>
          <label className="flex items-center gap-2 text-sm text-paper/65 sm:col-span-2">
            <input type="checkbox" checked={merged.testMode === "true"} onChange={(e) => setSettings((v) => ({ ...v, testMode: e.target.checked ? "true" : "false" }))} />
            {c.testMode}
          </label>
          {row?.configured && (
            <label className="flex items-center gap-2 text-xs text-paper/55 sm:col-span-2">
              <input type="checkbox" checked={clearSecret} onChange={(e) => setClearSecret(e.target.checked)} />
              {c.clear}
            </label>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" disabled={save.isPending}
            onClick={() => save.mutate({ provider: "efatura", secret: secret || undefined, clearSecret, settings: merged })}
            className="btn btn--primary btn--sm">{c.save}</button>
        </div>
        {message && <p role="status" className="mt-3 text-xs text-brand-soft">{message}</p>}
        <p className="mt-4 border-s border-brand/60 ps-3 text-xs leading-relaxed text-paper/50">{c.guidance}</p>
      </section>
    </div>
  );
}
