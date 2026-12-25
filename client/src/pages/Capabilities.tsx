import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { PageHero, Reveal, SectionHead } from "@/components/ui-kit";

/** Contenu éditorial localisé : une entrée par langue, sans repli silencieux. */
type Tri = Record<Locale, string>;
const T = (tr: string, fr: string, ar: string, en: string, ru: string): Tri => ({
  tr,
  fr,
  ar,
  en,
  ru,
  uk: en,
});

const PRODUCTION: { n: string; title: Tri; body: Tri; tags: Tri }[] = [
  {
    n: "01",
    title: T(
      "Hassas Talaşlı İmalat",
      "Usinage de précision",
      "التشغيل الدقيق",
      "Precision machining",
      "Точная механообработка",
    ),
    body: T(
      "Teknik resim ve parça gereklilikleri doğrultusunda mekanik bileşenlerin işlenmesi.",
      "Usinage de composants mécaniques selon les plans et les exigences de la pièce.",
      "تشغيل المكوّنات الميكانيكية وفق الرسوم الفنية ومتطلبات القطعة.",
      "Machining of mechanical components to drawings and part requirements.",
      "Обработка механических компонентов по чертежам и требованиям к детали.",
    ),
    tags: T(
      "Miller · Burçlar · Gövdeler · Bağlantı parçaları",
      "Arbres · Douilles · Corps · Fixations",
      "أعمدة · جلب · أجسام · مثبتات",
      "Shafts · Bushings · Bodies · Fasteners",
      "Валы · Втулки · Корпуса · Крепёж",
    ),
  },
  {
    n: "02",
    title: T(
      "Aktarma ve Süspansiyon",
      "Transmission et suspension",
      "نقل الحركة والتعليق",
      "Transmission & suspension",
      "Трансмиссия и подвеска",
    ),
    body: T(
      "Askerî araçların yürüyen aksam, güç aktarımı ve şasi gruplarına yönelik parça üretimi.",
      "Production de pièces pour les trains de roulement, la transmission et les châssis de véhicules militaires.",
      "إنتاج قطع لمجموعات الحركة ونقل القدرة والهياكل في المركبات العسكرية.",
      "Production of parts for running gear, power transmission and chassis groups of military vehicles.",
      "Производство деталей для ходовой части, трансмиссии и шасси военной техники.",
    ),
    tags: T(
      "Aktarma organları · Süspansiyon · Şasi",
      "Organes de transmission · Suspension · Châssis",
      "أعضاء النقل · التعليق · الهيكل",
      "Drivetrain · Suspension · Chassis",
      "Трансмиссия · Подвеска · Шасси",
    ),
  },
  {
    n: "03",
    title: T(
      "Hidrolik Bileşenler",
      "Composants hydrauliques",
      "المكوّنات الهيدروليكية",
      "Hydraulic components",
      "Гидравлические компоненты",
    ),
    body: T(
      "Araç hidrolik sistemlerinde kullanılan mekanik parçalar ve alt montajlar.",
      "Pièces mécaniques et sous-ensembles utilisés dans les systèmes hydrauliques des véhicules.",
      "قطع ميكانيكية ومجموعات فرعية تُستخدم في الأنظمة الهيدروليكية للمركبات.",
      "Mechanical parts and sub-assemblies used in vehicle hydraulic systems.",
      "Механические детали и узлы, применяемые в гидравлических системах техники.",
    ),
    tags: T(
      "Valf gövdeleri · Bağlantılar · Alt montajlar",
      "Corps de vannes · Raccords · Sous-ensembles",
      "أجسام صمامات · وصلات · مجموعات فرعية",
      "Valve bodies · Fittings · Sub-assemblies",
      "Корпуса клапанов · Фитинги · Узлы",
    ),
  },
  {
    n: "04",
    title: T(
      "Kablo ve Elektromekanik",
      "Câblage et électromécanique",
      "الكابلات والكهروميكانيك",
      "Wiring & electromechanics",
      "Кабели и электромеханика",
    ),
    body: T(
      "Araç uygulamalarına yönelik kablo demetleri ve elektromekanik montaj çalışmaları.",
      "Faisceaux de câbles et travaux de montage électromécanique pour applications véhicules.",
      "ضفائر الكابلات وأعمال التجميع الكهروميكانيكي لتطبيقات المركبات.",
      "Cable harnesses and electromechanical assembly work for vehicle applications.",
      "Кабельные жгуты и электромеханическая сборка для автомобильных применений.",
    ),
    tags: T(
      "Kablo demetleri · Bağlantı grupları · Montaj",
      "Faisceaux · Groupes de connexion · Montage",
      "ضفائر · مجموعات توصيل · تجميع",
      "Harnesses · Connector groups · Assembly",
      "Жгуты · Разъёмы · Сборка",
    ),
  },
  {
    n: "05",
    title: T(
      "Sac Metal ve Yapısal Parçalar",
      "Tôlerie et pièces structurelles",
      "الصفائح المعدنية والقطع الهيكلية",
      "Sheet metal & structural parts",
      "Листовой металл и конструкционные детали",
    ),
    body: T(
      "Araç ve ekipman ihtiyaçlarına yönelik sac metal bileşenler ve mekanik yapılar.",
      "Composants en tôle et structures mécaniques pour les besoins des véhicules et des équipements.",
      "مكوّنات من الصفائح المعدنية وهياكل ميكانيكية لاحتياجات المركبات والمعدات.",
      "Sheet-metal components and mechanical structures for vehicle and equipment needs.",
      "Компоненты из листового металла и механические конструкции для техники и оборудования.",
    ),
    tags: T(
      "Muhafazalar · Braketler · Destek parçaları",
      "Carters · Supports · Pièces d'appui",
      "أغلفة · حوامل · قطع دعم",
      "Housings · Brackets · Support parts",
      "Корпуса · Кронштейны · Опорные детали",
    ),
  },
  {
    n: "06",
    title: T(
      "Yeniden Üretim ve Geliştirme",
      "Reproduction et développement",
      "إعادة الإنتاج والتطوير",
      "Reproduction & development",
      "Воспроизводство и разработка",
    ),
    body: T(
      "Tedariki güçleşen parçalar için mevcut doküman ve numune üzerinden üretilebilirlik değerlendirmesi.",
      "Évaluation de fabricabilité à partir des documents et échantillons existants pour les pièces difficiles à approvisionner.",
      "تقييم إمكانية التصنيع من الوثائق والعيّنات المتاحة للقطع الصعبة التوريد.",
      "Manufacturability assessment from existing documents and samples for hard-to-source parts.",
      "Оценка технологичности по имеющимся документам и образцам для труднодоступных деталей.",
    ),
    tags: T(
      "Numune inceleme · Teknik değerlendirme · Yeniden üretim",
      "Analyse d'échantillon · Évaluation technique · Reproduction",
      "تحليل العيّنة · تقييم فني · إعادة إنتاج",
      "Sample analysis · Technical assessment · Reproduction",
      "Анализ образца · Техническая оценка · Воспроизводство",
    ),
  },
];

const SUPPLY: { n: string; title: Tri; body: Tri }[] = [
  {
    n: "01",
    title: T(
      "Araç Parçaları",
      "Pièces de véhicules",
      "قطع المركبات",
      "Vehicle parts",
      "Детали техники",
    ),
    body: T(
      "Askerî araçların bakım ve yenileme ihtiyaçlarına yönelik mekanik parçalar, hidrolik bileşenler ve alt montajlar.",
      "Pièces mécaniques, composants hydrauliques et sous-ensembles pour la maintenance et la rénovation des véhicules militaires.",
      "قطع ميكانيكية ومكوّنات هيدروليكية ومجموعات فرعية لصيانة وتجديد المركبات العسكرية.",
      "Mechanical parts, hydraulic components and sub-assemblies for the maintenance and refurbishment of military vehicles.",
      "Механические детали, гидравлические компоненты и узлы для обслуживания и восстановления военной техники.",
    ),
  },
  {
    n: "02",
    title: T("Elektronik", "Électronique", "الإلكترونيات", "Electronics", "Электроника"),
    body: T(
      "Güç yarı iletkenleri, entegre devreler, mikroişlemciler, pasif komponentler ve radyo frekans bileşenleri.",
      "Semi-conducteurs de puissance, circuits intégrés, microprocesseurs, composants passifs et composants radiofréquence.",
      "أشباه موصلات القدرة والدوائر المتكاملة والمعالجات الدقيقة والمكوّنات السلبية ومكوّنات الترددات الراديوية.",
      "Power semiconductors, integrated circuits, microprocessors, passive components and RF components.",
      "Силовые полупроводники, интегральные схемы, микропроцессоры, пассивные и ВЧ-компоненты.",
    ),
  },
  {
    n: "03",
    title: T(
      "Elektromekanik",
      "Électromécanique",
      "الكهروميكانيك",
      "Electromechanics",
      "Электромеханика",
    ),
    body: T(
      "Konnektörler, kablolar, elektromekanik komponentler, bataryalar, güç kaynakları, adaptörler ve ekranlar.",
      "Connecteurs, câbles, composants électromécaniques, batteries, alimentations, adaptateurs et écrans.",
      "موصلات وكابلات ومكوّنات كهروميكانيكية وبطاريات ومصادر قدرة ومحوّلات وشاشات.",
      "Connectors, cables, electromechanical components, batteries, power supplies, adapters and displays.",
      "Разъёмы, кабели, электромеханические компоненты, аккумуляторы, блоки питания, адаптеры и дисплеи.",
    ),
  },
];

const PLATFORMS = [
  "M113 A1 / A2 / A3",
  "M577 A2",
  "M901",
  "M48A5",
  "M60",
  "M88A1 / A2",
  "M109 A1 / A2",
  "M110 A1 / A2",
  "M1117",
  "HMMWV",
  "M1 Abrams",
  "Bradley M2A2",
  "Leopard 1A5",
  "M911",
  "M939 / 5-TON",
  "BTR-80",
  "MRAP (MATV KSA)",
  "M198",
  "M/S 240GD",
  "M/S 290GDT",
];

export default function Capabilities() {
  const { t, locale } = useI18n();
  const L = (v: Tri) => v[locale];
  const softwareDetails = [
    { title: t("cap.4item1title"), body: t("cap.4item1body") },
    { title: t("cap.4item2title"), body: t("cap.4item2body") },
    { title: t("cap.4item3title"), body: t("cap.4item3body") },
  ];

  return (
    <main id="main-content" tabIndex={-1}>
      <PageHero
        crumb={t("nav.capabilities")}
        title={
          <>
            {t("cap.title1")}
            <br />
            {t("cap.title2")}
          </>
        }
        sub={t("cap.lead")}
        image="/images/hero-vehicle.jpg"
      />

      <div className="wrap relative z-20 -mt-6">
        <nav aria-label={t("nav.capabilities")}>
          <ol className="grid gap-1 rounded-xl border border-hairline bg-white p-1 shadow-[0_12px_32px_rgba(13,17,23,0.1)] sm:grid-cols-2 lg:grid-cols-6">
            {[
              { href: "#uretim", label: t("cap.jumpProduction") },
              { href: "#tedarik", label: t("cap.jumpSupply") },
              { href: "#arge", label: t("cap.jumpRd") },
              { href: "#yazilim", label: t("cap.jumpSoftware") },
              { href: "#platformlar", label: t("cap.jumpPlatforms") },
              { href: "#teklif", label: t("cap.jumpCta") },
            ].map((item, i) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="group flex h-full items-center justify-between gap-2 rounded-lg px-3 py-3 transition-colors hover:bg-paper-2"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono text-[0.625rem] text-brand">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate text-xs font-semibold text-ink">{item.label}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-brand/60 transition-transform group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      {/* ── PRODUCTION ── */}
      <section id="uretim" className="scroll-mt-24 border-b border-hairline py-16 md:py-20">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("cap.1num")}
              title={
                <>
                  {t("cap.1title")}
                  <br />
                  {t("cap.1link")}
                </>
              }
              lead={t("cap.1body")}
            />
          </Reveal>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PRODUCTION.map((c, i) => (
              <Reveal key={c.n} delay={i * 50}>
                <article className="group flex h-full flex-col border border-hairline border-t-2 border-t-brand/70 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-28px_rgba(13,17,23,0.5)] md:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">
                      {c.n} / {t("cap.eyebrow")}
                    </span>
                    <span
                      aria-hidden="true"
                      className="font-display text-2xl font-semibold text-brand/25"
                    >
                      {c.n}
                    </span>
                  </div>
                  <h3 className="display-sm mt-4 text-ink">{L(c.title)}</h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {L(c.body)}
                  </p>
                  <p className="mt-5 border-t border-hairline pt-4 font-mono text-[0.625rem] leading-relaxed text-brand-navy">
                    {L(c.tags)}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── SUPPLY ── */}
      <section
        id="tedarik"
        className="scroll-mt-24 border-b border-hairline bg-paper-2 py-16 md:py-24"
      >
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("cap.2num")}
              title={
                <>
                  {t("cap.2title")}
                  <br />
                  {t("cap.2link")}
                </>
              }
              lead={t("cap.2body")}
            />
          </Reveal>

          <div className="grid gap-6 md:grid-cols-3">
            {SUPPLY.map((s, i) => (
              <Reveal key={s.n} delay={i * 60}>
                <article className="flex h-full flex-col border border-hairline bg-white p-6">
                  <span className="font-display text-3xl font-semibold text-brand/35">{s.n}</span>
                  <h3 className="display-sm mt-2 text-ink">{L(s.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{L(s.body)}</p>
                </article>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <div className="mt-10 border border-hairline bg-white p-6 md:p-8">
              <p className="eyebrow mb-2">{t("cat.ctaEyebrow")}</p>
              <h3 className="display-sm text-ink">
                {t("cat.ctaTitle1")} {t("cat.ctaTitle2")}
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                {t("cat.ctaBody")}
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── R&D ── */}
      <section
        id="arge"
        className="scroll-mt-24 border-b border-hairline bg-paper-2 py-16 md:py-24"
      >
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("cap.3num")}
              title={
                <>
                  {t("cap.3title")}
                  <br />
                  {t("cap.3link")}
                </>
              }
              lead={t("cap.3body")}
            />
          </Reveal>

          <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-stretch">
            <Reveal>
              <figure className="group relative h-full min-h-[20rem] overflow-hidden bg-ink">
                <img
                  src="/images/metrology.jpg"
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent"
                  aria-hidden="true"
                />
                <figcaption className="absolute inset-x-0 bottom-0 p-5 text-white md:p-7">
                  <span className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-white/70">
                    {t("cap.3num")}
                  </span>
                  <p className="display-sm mt-2 max-w-sm">{t("cap.3title")}</p>
                </figcaption>
              </figure>
            </Reveal>
            <div className="flex flex-col gap-3">
              {[
                {
                  t: T(
                    "Tersine mühendislik",
                    "Rétro-ingénierie",
                    "الهندسة العكسية",
                    "Reverse engineering",
                    "Обратный инжиниринг",
                  ),
                  b: T(
                    "Mevcut numune ve doküman üzerinden ölçüm, modelleme ve malzeme seçimi.",
                    "Relevé, modélisation et choix matière à partir d'échantillons et de documents existants.",
                    "القياس والنمذجة واختيار المواد من العيّنات والوثائق المتاحة.",
                    "Measurement, modelling and material selection from existing samples and documents.",
                    "Обмер, моделирование и выбор материала по имеющимся образцам и документам.",
                  ),
                },
                {
                  t: T(
                    "Ürün geliştirme",
                    "Développement produit",
                    "تطوير المنتج",
                    "Product development",
                    "Разработка продукта",
                  ),
                  b: T(
                    "Teknik gerekliliklerin parçaya dönüştürülmesi ve uygunluk değerlendirmesi.",
                    "Traduction des exigences techniques en pièce et évaluation de conformité.",
                    "ترجمة المتطلبات الفنية إلى قطعة وتقييم المطابقة.",
                    "Turning technical requirements into a part and assessing conformity.",
                    "Преобразование технических требований в деталь и оценка соответствия.",
                  ),
                },
                {
                  t: T(
                    "Yeniden üretim",
                    "Reproduction",
                    "إعادة الإنتاج",
                    "Reproduction",
                    "Воспроизводство",
                  ),
                  b: T(
                    "Temini güç parçaların yerli imkânlarla yeniden üretimi.",
                    "Reproduction avec des moyens locaux des pièces difficiles à approvisionner.",
                    "إعادة إنتاج القطع الصعبة التوريد بالوسائل المحلية.",
                    "Reproduction with local means of hard-to-source parts.",
                    "Воспроизводство труднодоступных деталей местными средствами.",
                  ),
                },
              ].map((c, i) => (
                <Reveal key={i} delay={i * 60}>
                  <div className="h-full border border-hairline bg-white p-5 md:p-6">
                    <div className="flex items-start gap-4">
                      <span className="font-mono text-xs text-brand">0{i + 1}</span>
                      <div>
                        <h3 className="display-sm text-ink">{L(c.t)}</h3>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          {L(c.b)}
                        </p>
                      </div>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── SOFTWARE & EMBEDDED SYSTEMS ── */}
      <section id="yazilim" className="scroll-mt-24 border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead eyebrow={t("cap.4num")} title={t("cap.4title")} lead={t("cap.4body")} />
          </Reveal>
          <div className="grid gap-3 md:grid-cols-3">
            {softwareDetails.map((item, i) => (
              <Reveal key={item.title} delay={(i + 1) * 60}>
                <article className="h-full border border-hairline border-t-2 border-t-brand/70 bg-white p-6 md:p-7">
                  <span className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brand">
                    0{i + 1}
                  </span>
                  <h3 className="display-sm mt-4 text-ink">{item.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
          <div className="mt-7">
            <Link href="/iletisim" className="btn btn--ghost btn--sm">
              {t("cap.4link")} <span className="arw">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── PLATFORMS ── */}
      <section id="platformlar" className="scroll-mt-24 border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("plat.eyebrow")}
              title={
                <>
                  {t("plat.title1")}
                  <br />
                  {t("plat.title2")}
                </>
              }
              lead={t("plat.lead")}
            />
          </Reveal>

          <Reveal>
            <ul className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => (
                <li key={p}>
                  <Link
                    href={`/urunler?q=${encodeURIComponent(p)}`}
                    title={`${t("cap.platformSearch")} — ${p}`}
                    className="inline-flex items-center gap-2 border border-hairline bg-white px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-ink transition-colors hover:border-brand hover:text-brand"
                    dir="ltr"
                  >
                    {p}
                    <span aria-hidden="true" className="text-brand/60">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ── CTA ── */}
      <section id="teklif" className="scroll-mt-24 relative overflow-hidden bg-ink text-paper">
        <img
          src="/images/truck-m939.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/50" />
        <div className="wrap relative grid gap-8 py-16 md:grid-cols-[1.3fr_1fr] md:items-center md:py-20">
          <div>
            <p className="eyebrow mb-3">{t("cta.eyebrow")}</p>
            <h2 className="display text-paper">
              {t("cta.title1")}
              <br />
              {t("cta.title2")}
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-paper/65">{t("cta.body")}</p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link href="/iletisim" className="btn btn--primary">
              {t("cta.send")} <span className="arw">→</span>
            </Link>
            <Link href="/urunler" className="btn btn--ghost text-paper">
              {t("cta.catalogue")} <span className="arw">→</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
