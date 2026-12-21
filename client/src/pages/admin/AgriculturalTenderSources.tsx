import type { Locale } from "@/i18n/dictionary";

const scopes = [
  { region: "europe", sources: [
    { name: "France · INRAE", href: "https://www.inrae.fr/achats", kind: "guidance" },
    { name: "UK · Defra", href: "https://www.gov.uk/government/organisations/department-for-environment-food-rural-affairs/about/procurement", kind: "guidance" },
  ] },
  { region: "africa", sources: [
    { name: "South Africa · Department of Agriculture", href: "https://nda.gov.za/index.php/tenders/current-tenders", kind: "directory" },
    { name: "South Africa · Agricultural Research Council", href: "https://arc.agric.za/Pages/Tenders.aspx", kind: "directory" },
    { name: "Kenya · State Department for Agriculture", href: "https://kilimo.go.ke/tenders-for-state-department-for-agriculture/", kind: "directory" },
  ] },
  { region: "americas", sources: [
    { name: "IICA", href: "https://iica.int/es/bidss/", kind: "directory" },
    { name: "USA · USDA FPAC", href: "https://www.fpacbc.usda.gov/about/doing-business-us", kind: "guidance" },
    { name: "Chile · INDAP", href: "https://www.indap.gob.cl/compras-publicas", kind: "guidance" },
  ] },
  { region: "asia", sources: [
    { name: "Philippines · PHilMech", href: "https://www.philmech.gov.ph/?page=bidding", kind: "directory" },
  ] },
  { region: "global", sources: [
    { name: "FAO", href: "https://www.fao.org/unfao/procurement/en", kind: "guidance" },
  ] },
] as const;

// Existing broad portals remain available separately; none is connected.
const GENERAL_PORTALS = [
  { name: "France · BOAMP", href: "https://www.boamp.fr/pages/donnees-ouvertes-et-api/" },
  { name: "UK · Find a Tender", href: "https://www.gov.uk/government/publications/open-contracting" },
  { name: "Canada · CanadaBuys", href: "https://canadabuys.canada.ca/en/procurement-and-contracting-data" },
] as const;

const labels = {
  fr: {
    general: "Portails généraux · consultation manuelle", generalHelp: "Ces portails ne sont pas limités à l’agriculture. Recherchez uniquement les marchés de machinisme agricole civil.",
    title: "Sources officielles par région", manual: "Consultation manuelle · non connectée",
    help: "Ouvrez les sources pour repérer les marchés de machinisme agricole civil. Vérifiez la catégorie, la date limite et les conditions d’éligibilité de chaque avis. Ces liens ne sont pas filtrés et aucun résultat n’est importé.",
    automated: "Seul le pilote TED ci-dessus dispose d’un contrôle automatique. Les sources ci-dessous ne déclenchent aucune alerte.",
    europe: "Europe", africa: "Afrique", americas: "Amériques", asia: "Asie", global: "International",
    directory: "Avis et archives", guidance: "Accès aux marchés et modalités",
  },
  en: {
    general: "General portals · manual review", generalHelp: "These portals are not limited to agriculture. Search only for civilian agricultural machinery tenders.",
    title: "Official sources by region", manual: "Manual review · not connected",
    help: "Open these sources to find civilian agricultural machinery tenders. Check the category, deadline and eligibility of each notice. Links are not prefiltered and no results are imported.",
    automated: "Only the TED pilot above supports automatic checks. The sources below do not trigger alerts.",
    europe: "Europe", africa: "Africa", americas: "Americas", asia: "Asia", global: "International",
    directory: "Notices and archives", guidance: "Procurement access and guidance",
  },
  tr: {
    general: "Genel portallar · elle inceleme", generalHelp: "Bu portallar tarımla sınırlı değildir. Yalnızca sivil tarım makineleri ihalelerini arayın.",
    title: "Bölgelere göre resmî kaynaklar", manual: "Elle inceleme · bağlı değil",
    help: "Sivil tarım makineleri ihalelerini bulmak için kaynakları açın. Her ilanın kategorisini, son tarihini ve uygunluk koşullarını kontrol edin. Bağlantılar önceden filtrelenmez ve sonuçlar içe aktarılmaz.",
    automated: "Yalnızca yukarıdaki TED pilotu otomatik kontrolü destekler. Aşağıdaki kaynaklar uyarı oluşturmaz.",
    europe: "Avrupa", africa: "Afrika", americas: "Amerika kıtaları", asia: "Asya", global: "Uluslararası",
    directory: "İlanlar ve arşiv", guidance: "İhalelere erişim ve rehber",
  },
  ar: {
    general: "بوابات عامة · مراجعة يدوية", generalHelp: "هذه البوابات لا تقتصر على الزراعة. ابحث فقط عن مناقصات الآلات الزراعية المدنية.",
    title: "المصادر الرسمية حسب المنطقة", manual: "مراجعة يدوية · غير متصل",
    help: "افتح المصادر للبحث عن مناقصات الآلات الزراعية المدنية. تحقق من الفئة والموعد النهائي وشروط الأهلية لكل إعلان. الروابط غير مفلترة مسبقًا ولا تُستورد النتائج.",
    automated: "وحده برنامج TED التجريبي أعلاه يدعم الفحص الآلي. المصادر أدناه لا تطلق إشعارات.",
    europe: "أوروبا", africa: "أفريقيا", americas: "الأمريكتان", asia: "آسيا", global: "دولي",
    directory: "الإعلانات والأرشيف", guidance: "الوصول إلى المناقصات والإرشادات",
  },
  ru: {
    general: "Общие порталы · ручная проверка", generalHelp: "Эти порталы не ограничены сельским хозяйством. Ищите только закупки гражданской сельхозтехники.",
    title: "Официальные источники по регионам", manual: "Ручная проверка · не подключено",
    help: "Откройте источники для поиска закупок гражданской сельхозтехники. Проверяйте категорию, срок подачи и условия допуска по каждому объявлению. Ссылки не отфильтрованы, результаты не импортируются.",
    automated: "Автоматическую проверку поддерживает только пилот TED выше. Источники ниже не создают оповещений.",
    europe: "Европа", africa: "Африка", americas: "Северная и Южная Америка", asia: "Азия", global: "Международные",
    directory: "Объявления и архивы", guidance: "Доступ к закупкам и правила",
  },
  uk: {
    general: "Загальні портали · ручна перевірка", generalHelp: "Ці портали не обмежені сільським господарством. Шукайте лише закупівлі цивільної сільгосптехніки.",
    title: "Офіційні джерела за регіонами", manual: "Ручна перевірка · не підключено",
    help: "Відкрийте джерела для пошуку закупівель цивільної сільгосптехніки. Перевіряйте категорію, строк подання й умови участі для кожного оголошення. Посилання не відфільтровані, результати не імпортуються.",
    automated: "Автоматичну перевірку підтримує лише пілот TED вище. Джерела нижче не створюють сповіщень.",
    europe: "Європа", africa: "Африка", americas: "Північна й Південна Америка", asia: "Азія", global: "Міжнародні",
    directory: "Оголошення й архіви", guidance: "Доступ до закупівель і правила",
  },
} as const satisfies Record<Locale, Record<string, string>>;

/** Static navigation only: no directory queries, imports, state or eligibility claims. */
export default function AgriculturalTenderSources({ locale }: { locale: Locale }) {
  const c = labels[locale];
  return <section aria-labelledby="agricultural-regional-sources" className="space-y-3 border-t border-paper/15 pt-4">
    <div className="flex flex-wrap items-center gap-2">
      <h4 id="agricultural-regional-sources" className="font-semibold">{c.title}</h4>
      <span className="rounded-md border border-paper/25 px-2 py-1 text-xs text-paper/85">{c.manual}</span>
    </div>
    <p className="max-w-3xl text-sm leading-relaxed text-paper/80">{c.help}</p>
    <p className="text-sm text-paper/75">{c.automated}</p>
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {scopes.map(({ region, sources }) => <li key={region} className="min-w-0 space-y-2 rounded-lg border border-paper/20 p-3">
        <h5 className="text-sm font-semibold">{c[region]}</h5>
        <ul className="space-y-1">
          {sources.map(({ name, href, kind }) => <li key={href} className="min-w-0">
            <a href={href} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-9 max-w-full items-center break-words text-sm text-brand-soft underline outline-offset-2 focus-visible:outline">
              <bdi>{name}</bdi>
            </a>
            <p className="text-xs text-paper/75">{c[kind]}</p>
          </li>)}
        </ul>
      </li>)}
    </ul>
    <details className="rounded-lg border border-paper/20 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">{c.general}</summary>
      <p className="mt-2 text-paper/75">{c.generalHelp}</p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {GENERAL_PORTALS.map(({ name, href }) => <li key={href}>
          <a href={href} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center text-brand-soft underline outline-offset-2 focus-visible:outline"><bdi>{name}</bdi></a>
        </li>)}
      </ul>
    </details>
  </section>;
}
