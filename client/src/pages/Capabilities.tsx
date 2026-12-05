import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero, Reveal, SectionHead } from "@/components/ui-kit";

type Tri = { tr: string; fr: string; ar: string };

const PRODUCTION: { n: string; title: Tri; body: Tri; tags: Tri }[] = [
  {
    n: "01",
    title: { tr: "Hassas Talaşlı İmalat", fr: "Usinage de précision", ar: "التشغيل الدقيق" },
    body: {
      tr: "Teknik resim ve parça gereklilikleri doğrultusunda mekanik bileşenlerin işlenmesi.",
      fr: "Usinage de composants mécaniques selon les plans et les exigences de la pièce.",
      ar: "تشغيل المكوّنات الميكانيكية وفق الرسوم الفنية ومتطلبات القطعة.",
    },
    tags: { tr: "Miller · Burçlar · Gövdeler · Bağlantı parçaları", fr: "Arbres · Douilles · Corps · Fixations", ar: "أعمدة · جلب · أجسام · مثبتات" },
  },
  {
    n: "02",
    title: { tr: "Aktarma ve Süspansiyon", fr: "Transmission et suspension", ar: "نقل الحركة والتعليق" },
    body: {
      tr: "Askerî araçların yürüyen aksam, güç aktarımı ve şasi gruplarına yönelik parça üretimi.",
      fr: "Production de pièces pour les trains de roulement, la transmission et les châssis de véhicules militaires.",
      ar: "إنتاج قطع لمجموعات الحركة ونقل القدرة والهياكل في المركبات العسكرية.",
    },
    tags: { tr: "Aktarma organları · Süspansiyon · Şasi", fr: "Organes de transmission · Suspension · Châssis", ar: "أعضاء النقل · التعليق · الهيكل" },
  },
  {
    n: "03",
    title: { tr: "Hidrolik Bileşenler", fr: "Composants hydrauliques", ar: "المكوّنات الهيدروليكية" },
    body: {
      tr: "Araç hidrolik sistemlerinde kullanılan mekanik parçalar ve alt montajlar.",
      fr: "Pièces mécaniques et sous-ensembles utilisés dans les systèmes hydrauliques des véhicules.",
      ar: "قطع ميكانيكية ومجموعات فرعية تُستخدم في الأنظمة الهيدروليكية للمركبات.",
    },
    tags: { tr: "Valf gövdeleri · Bağlantılar · Alt montajlar", fr: "Corps de vannes · Raccords · Sous-ensembles", ar: "أجسام صمامات · وصلات · مجموعات فرعية" },
  },
  {
    n: "04",
    title: { tr: "Kablo ve Elektromekanik", fr: "Câblage et électromécanique", ar: "الكابلات والكهروميكانيك" },
    body: {
      tr: "Araç uygulamalarına yönelik kablo demetleri ve elektromekanik montaj çalışmaları.",
      fr: "Faisceaux de câbles et travaux de montage électromécanique pour applications véhicules.",
      ar: "ضفائر الكابلات وأعمال التجميع الكهروميكانيكي لتطبيقات المركبات.",
    },
    tags: { tr: "Kablo demetleri · Bağlantı grupları · Montaj", fr: "Faisceaux · Groupes de connexion · Montage", ar: "ضفائر · مجموعات توصيل · تجميع" },
  },
  {
    n: "05",
    title: { tr: "Sac Metal ve Yapısal Parçalar", fr: "Tôlerie et pièces structurelles", ar: "الصفائح المعدنية والقطع الهيكلية" },
    body: {
      tr: "Araç ve ekipman ihtiyaçlarına yönelik sac metal bileşenler ve mekanik yapılar.",
      fr: "Composants en tôle et structures mécaniques pour les besoins des véhicules et des équipements.",
      ar: "مكوّنات من الصفائح المعدنية وهياكل ميكانيكية لاحتياجات المركبات والمعدات.",
    },
    tags: { tr: "Muhafazalar · Braketler · Destek parçaları", fr: "Carters · Supports · Pièces d'appui", ar: "أغلفة · حوامل · قطع دعم" },
  },
  {
    n: "06",
    title: { tr: "Yeniden Üretim ve Geliştirme", fr: "Reproduction et développement", ar: "إعادة الإنتاج والتطوير" },
    body: {
      tr: "Tedariki güçleşen parçalar için mevcut doküman ve numune üzerinden üretilebilirlik değerlendirmesi.",
      fr: "Évaluation de fabricabilité à partir des documents et échantillons existants pour les pièces difficiles à approvisionner.",
      ar: "تقييم إمكانية التصنيع من الوثائق والعيّنات المتاحة للقطع الصعبة التوريد.",
    },
    tags: { tr: "Numune inceleme · Teknik değerlendirme · Yeniden üretim", fr: "Analyse d'échantillon · Évaluation technique · Reproduction", ar: "تحليل العيّنة · تقييم فني · إعادة إنتاج" },
  },
];

const SUPPLY: { n: string; title: Tri; body: Tri }[] = [
  {
    n: "01",
    title: { tr: "Araç Parçaları", fr: "Pièces de véhicules", ar: "قطع المركبات" },
    body: {
      tr: "Askerî araçların bakım ve yenileme ihtiyaçlarına yönelik mekanik parçalar, hidrolik bileşenler ve alt montajlar.",
      fr: "Pièces mécaniques, composants hydrauliques et sous-ensembles pour la maintenance et la rénovation des véhicules militaires.",
      ar: "قطع ميكانيكية ومكوّنات هيدروليكية ومجموعات فرعية لصيانة وتجديد المركبات العسكرية.",
    },
  },
  {
    n: "02",
    title: { tr: "Elektronik", fr: "Électronique", ar: "الإلكترونيات" },
    body: {
      tr: "Güç yarı iletkenleri, entegre devreler, mikroişlemciler, pasif komponentler ve radyo frekans bileşenleri.",
      fr: "Semi-conducteurs de puissance, circuits intégrés, microprocesseurs, composants passifs et composants radiofréquence.",
      ar: "أشباه موصلات القدرة والدوائر المتكاملة والمعالجات الدقيقة والمكوّنات السلبية ومكوّنات الترددات الراديوية.",
    },
  },
  {
    n: "03",
    title: { tr: "Elektromekanik", fr: "Électromécanique", ar: "الكهروميكانيك" },
    body: {
      tr: "Konnektörler, kablolar, elektromekanik komponentler, bataryalar, güç kaynakları, adaptörler ve ekranlar.",
      fr: "Connecteurs, câbles, composants électromécaniques, batteries, alimentations, adaptateurs et écrans.",
      ar: "موصلات وكابلات ومكوّنات كهروميكانيكية وبطاريات ومصادر قدرة ومحوّلات وشاشات.",
    },
  },
];

const PLATFORMS = [
  "M113 A1 / A2 / A3", "M577 A2", "M901", "M48A5", "M60", "M88A1 / A2",
  "M109 A1 / A2", "M110 A1 / A2", "M1117", "HMMWV", "M1 Abrams", "Bradley M2A2",
  "Leopard 1A5", "M911", "M939 / 5-TON", "BTR-80", "MRAP (MATV KSA)", "M198",
  "M/S 240GD", "M/S 290GDT",
];

export default function Capabilities() {
  const { t, locale } = useI18n();
  const L = (v: Tri) => v[locale];

  return (
    <main>
      <PageHero
        crumb={t("nav.capabilities")}
        title={
          <>
            {locale === "tr" ? "Üretim, tedarik" : locale === "fr" ? "Production, approvisionnement" : "الإنتاج والتوريد"}
            <br />
            {locale === "tr" ? "ve Ar-Ge." : locale === "fr" ? "et R&D." : "والبحث والتطوير."}
          </>
        }
        sub={
          locale === "tr"
            ? "Askerî araçların bakım ve sürdürülebilirliği için mekanik, hidrolik ve elektromekanik parça üretimi. Konya'dan yurt içi ve yurt dışı projelere üretim desteği."
            : locale === "fr"
              ? "Production de pièces mécaniques, hydrauliques et électromécaniques pour la maintenance et la durabilité des véhicules militaires. Depuis Konya, un support de production pour des projets nationaux et internationaux."
              : "إنتاج قطع ميكانيكية وهيدروليكية وكهروميكانيكية لصيانة المركبات العسكرية واستدامتها. من قونية، دعم إنتاجي لمشاريع محلية ودولية."
        }
        image="/images/workshop.jpg"
      />

      {/* ── PRODUCTION ── */}
      <section id="uretim" className="border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={locale === "tr" ? "01 — Üretim" : locale === "fr" ? "01 — Production" : "01 — الإنتاج"}
              title={
                <>
                  {locale === "tr" ? "Parçadan alt montaja," : locale === "fr" ? "De la pièce au sous-ensemble," : "من القطعة إلى المجموعة،"}
                  <br />
                  {locale === "tr" ? "tamamlayıcı kabiliyetler." : locale === "fr" ? "des capacités complémentaires." : "قدرات متكاملة."}
                </>
              }
              lead={
                locale === "tr"
                  ? "MES Savunma, farklı araç gruplarının parça ihtiyaçlarını üretim ve tedarik kabiliyetleriyle bir arada ele alır. Her talep; uygulama, teknik doküman, miktar ve kalite gereklilikleri doğrultusunda değerlendirilir."
                  : locale === "fr"
                    ? "MES Savunma traite les besoins en pièces de différents groupes de véhicules en combinant capacités de production et d'approvisionnement. Chaque demande est évaluée selon l'application, le dossier technique, la quantité et les exigences qualité."
                    : "تعالج MES Savunma احتياجات القطع لمجموعات مختلفة من المركبات بالجمع بين قدرات الإنتاج والتوريد. ويُقيَّم كل طلب وفق التطبيق والوثائق الفنية والكمية ومتطلبات الجودة."
              }
            />
          </Reveal>

          <div className="grid gap-px bg-hairline sm:grid-cols-2 lg:grid-cols-3">
            {PRODUCTION.map((c, i) => (
              <Reveal key={c.n} delay={i * 50}>
                <article className="group flex h-full flex-col bg-white p-6 transition-colors hover:bg-paper-2">
                  <span className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brass">
                    {c.n} / {locale === "tr" ? "KABİLİYET" : locale === "fr" ? "CAPACITÉ" : "قدرة"}
                  </span>
                  <h3 className="display-sm mt-3 text-ink">{L(c.title)}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{L(c.body)}</p>
                  <p className="mt-4 border-t border-hairline pt-3 font-mono text-[0.625rem] leading-relaxed text-brass/90">
                    {L(c.tags)}
                  </p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── SUPPLY ── */}
      <section id="tedarik" className="border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={locale === "tr" ? "02 — Tedarik" : locale === "fr" ? "02 — Approvisionnement" : "02 — التوريد"}
              title={
                <>
                  {locale === "tr" ? "Yedek parçadan" : locale === "fr" ? "De la pièce de rechange" : "من قطع الغيار"}
                  <br />
                  {locale === "tr" ? "elektronik komponente." : locale === "fr" ? "au composant électronique." : "إلى المكوّن الإلكتروني."}
                </>
              }
              lead={
                locale === "tr"
                  ? "Askerî araç yedek parçaları ve elektronik komponentlerde, tek kalem taleplerden çok kalemli parça listelerine uzanan tedarik desteği. Yurt içi ve yurt dışı kaynaklar."
                  : locale === "fr"
                    ? "Support d'approvisionnement en pièces de rechange et composants électroniques, de la demande à l'unité aux listes multi-références. Sources nationales et internationales."
                    : "دعم توريد قطع الغيار والمكوّنات الإلكترونية، من الطلبات المفردة إلى قوائم القطع المتعددة. مصادر محلية ودولية."
              }
            />
          </Reveal>

          <div className="grid gap-6 md:grid-cols-3">
            {SUPPLY.map((s, i) => (
              <Reveal key={s.n} delay={i * 60}>
                <article className="flex h-full flex-col border border-hairline bg-white p-6">
                  <span className="font-display text-3xl font-semibold text-brass/35">{s.n}</span>
                  <h3 className="display-sm mt-2 text-ink">{L(s.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{L(s.body)}</p>
                </article>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <div className="mt-10 border border-hairline bg-white p-6 md:p-8">
              <p className="eyebrow mb-2">
                {locale === "tr" ? "Temini güç ürünler" : locale === "fr" ? "Produits difficiles à approvisionner" : "المنتجات الصعبة التوريد"}
              </p>
              <h3 className="display-sm text-ink">
                {locale === "tr" ? "Obsolete parçalara yönelik destek." : locale === "fr" ? "Un support pour les pièces obsolètes." : "دعم للقطع المتوقفة عن التصنيع."}
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                {locale === "tr"
                  ? "Obsolete ürünler ve bulunabilirliği sınırlı yedek parçalar için tedarik araştırması yürütürüz. Alternatif ürün seçenekleri, teknik uygunluk değerlendirmesi ve müşteri onayıyla ele alınır."
                  : locale === "fr"
                    ? "Nous menons une recherche d'approvisionnement pour les produits obsolètes et les pièces à disponibilité limitée. Les alternatives sont traitées avec une évaluation de compatibilité technique et l'accord du client."
                    : "نجري بحثًا عن مصادر التوريد للمنتجات المتوقفة والقطع محدودة التوفر. وتُعالَج البدائل بتقييم التوافق الفني وموافقة العميل."}
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── R&D ── */}
      <section id="arge" className="bg-ink py-16 text-paper md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              light
              eyebrow={locale === "tr" ? "03 — Ar-Ge" : locale === "fr" ? "03 — R&D" : "03 — البحث والتطوير"}
              title={
                <>
                  {locale === "tr" ? "Yerlileştirme" : locale === "fr" ? "Localisation" : "التوطين"}
                  <br />
                  {locale === "tr" ? "odağı." : locale === "fr" ? "au cœur de nos travaux." : "في صميم أعمالنا."}
                </>
              }
              lead={
                locale === "tr"
                  ? "Tedarikinde güçlük yaşanan ürünlerin yerli imkânlarla geliştirilmesine ve yeniden üretimine yönelik çalışmalar. Ar-Ge faaliyetlerimizi Konya'daki yerleşkemizde sürdürmekteyiz."
                  : locale === "fr"
                    ? "Travaux de développement et de reproduction avec des moyens locaux pour les produits difficiles à approvisionner. Nos activités de R&D sont menées sur notre site de Konya."
                    : "أعمال تطوير وإعادة إنتاج بالوسائل المحلية للمنتجات الصعبة التوريد. ونجري أنشطة البحث والتطوير في مقرنا بقونية."
              }
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 md:grid-cols-3">
            {[
              {
                t: { tr: "Tersine mühendislik", fr: "Rétro-ingénierie", ar: "الهندسة العكسية" },
                b: {
                  tr: "Mevcut numune ve doküman üzerinden ölçüm, modelleme ve malzeme seçimi.",
                  fr: "Relevé, modélisation et choix matière à partir d'échantillons et de documents existants.",
                  ar: "القياس والنمذجة واختيار المواد من العيّنات والوثائق المتاحة.",
                },
              },
              {
                t: { tr: "Ürün geliştirme", fr: "Développement produit", ar: "تطوير المنتج" },
                b: {
                  tr: "Teknik gerekliliklerin parçaya dönüştürülmesi ve uygunluk değerlendirmesi.",
                  fr: "Traduction des exigences techniques en pièce et évaluation de conformité.",
                  ar: "ترجمة المتطلبات الفنية إلى قطعة وتقييم المطابقة.",
                },
              },
              {
                t: { tr: "Yeniden üretim", fr: "Reproduction", ar: "إعادة الإنتاج" },
                b: {
                  tr: "Temini güç parçaların yerli imkânlarla yeniden üretimi.",
                  fr: "Reproduction avec des moyens locaux des pièces difficiles à approvisionner.",
                  ar: "إعادة إنتاج القطع الصعبة التوريد بالوسائل المحلية.",
                },
              },
            ].map((c, i) => (
              <Reveal key={i} delay={i * 60}>
                <div className="h-full bg-ink p-6 md:p-8">
                  <span className="font-mono text-[0.625rem] text-brass">0{i + 1}</span>
                  <h3 className="display-sm mt-3 text-paper">{L(c.t)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/60">{L(c.b)}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── PLATFORMS ── */}
      <section className="border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={locale === "tr" ? "04 — Platformlar" : locale === "fr" ? "04 — Plateformes" : "04 — المنصات"}
              title={
                <>
                  {locale === "tr" ? "Farklı platformlar." : locale === "fr" ? "Des plateformes différentes." : "منصات مختلفة."}
                  <br />
                  {locale === "tr" ? "Ortak üretim disiplini." : locale === "fr" ? "Une même discipline." : "انضباط واحد."}
                </>
              }
              lead={
                locale === "tr"
                  ? "Üretim ve tedarik kapsamı, talep edilen parça ve teknik gereklilikler doğrultusunda belirlenir."
                  : locale === "fr"
                    ? "Le périmètre de production et d'approvisionnement est défini selon la pièce demandée et les exigences techniques."
                    : "يُحدَّد نطاق الإنتاج والتوريد وفق القطعة المطلوبة والمتطلبات الفنية."
              }
            />
          </Reveal>

          <Reveal>
            <ul className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => (
                <li
                  key={p}
                  className="border border-hairline bg-white px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-ink transition-colors hover:border-brass hover:text-brass"
                  dir="ltr"
                >
                  {p}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <img src="/images/truck-m939.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-20" />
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
