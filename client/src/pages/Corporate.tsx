import { Link } from "wouter";
import { useI18n, useCompany } from "@/i18n/I18nProvider";
import { PageNav, Reveal, SectionHead } from "@/components/ui-kit";
import { COMPANY } from "@/content/legal";
import { COPY, T, type Tri } from "./corporateCopy";

/** Contenu éditorial localisé : une entrée par langue. */

const TIMELINE: { year: string; text: Tri }[] = [
  {
    year: "2014",
    text: T(
      "Semel Savunma, Konya'da kuruldu. Askerî araç yedek parçaları ve malzeme tedariki alanında faaliyete başladı.",
      "Création de Semel Savunma à Konya. Début des activités dans les pièces de rechange et les matériels pour véhicules militaires.",
      "تأسست Semel Savunma في قونية، وبدأت نشاطها في قطع غيار ومواد المركبات العسكرية.",
      "Semel Savunma was founded in Konya, starting operations in military vehicle spare parts and material sourcing.",
      "Semel Savunma основана в Конье; началась деятельность в сфере запчастей и материалов для военной техники.", "Компанію Semel Savunma засновано в Коньї. Початок постачання запчастин і матеріалів для військової техніки."),
  },
  {
    year: "2016",
    text: T(
      "Üretim faaliyetlerinin başlaması: mekanik, hidrolik ve elektromekanik parça imalatı.",
      "Démarrage des activités de production : fabrication de pièces mécaniques, hydrauliques et électromécaniques.",
      "انطلاق أنشطة الإنتاج: تصنيع القطع الميكانيكية والهيدروليكية والكهروميكانيكية.",
      "Production begins: manufacturing of mechanical, hydraulic and electromechanical parts.",
      "Начало производства: изготовление механических, гидравлических и электромеханических деталей.", "Початок виробництва механічних, гідравлічних та електромеханічних деталей."),
  },
  {
    year: "2018",
    text: T(
      "Ar-Ge ve yerlileştirme çalışmalarının kurumsallaşması; temini güç parçalar için yeniden üretim.",
      "Structuration des travaux de R&D et de localisation ; reproduction des pièces difficiles à approvisionner.",
      "هيكلة أعمال البحث والتطوير والتوطين؛ إعادة إنتاج القطع الصعبة التوريد.",
      "R&D and localisation work becomes structured; reproduction of hard-to-source parts.",
      "Систематизация НИОКР и локализации; воспроизводство труднодоступных деталей.", "Систематизація досліджень і локалізації виробництва, відтворення важкодоступних деталей."),
  },
  {
    year: "2020",
    text: T(
      "ISO 9001, ISO 14001 ve ISO 45001 belgelerinin alınması.",
      "Obtention des certifications ISO 9001, ISO 14001 et ISO 45001.",
      "الحصول على شهادات ISO 9001 وISO 14001 وISO 45001.",
      "ISO 9001, ISO 14001 and ISO 45001 certifications obtained.",
      "Получены сертификаты ISO 9001, ISO 14001 и ISO 45001.", "Отримано сертифікати ISO 9001, ISO 14001 та ISO 45001."),
  },
  {
    year: "2022",
    text: T(
      "NATO tedarik ekosistemine katılım: NCAGE TN127 kodu ve NSPA eProcurement kaydı.",
      "Intégration à l'écosystème d'approvisionnement de l'OTAN : code NCAGE TN127 et enregistrement NSPA eProcurement.",
      "الانضمام إلى منظومة التوريد في الناتو: رمز NCAGE TN127 والتسجيل في NSPA eProcurement.",
      "Joining the NATO supply ecosystem: NCAGE TN127 code and NSPA eProcurement registration.",
      "Вхождение в систему снабжения НАТО: код NCAGE TN127 и регистрация NSPA eProcurement.", "Приєднання до системи постачання НАТО, отримання коду NCAGE TN127 і реєстрація в NSPA eProcurement."),
  },
  {
    year: "2024",
    text: T(
      "Ürün kapsamının genişletilmesi: elektronik komponentler ve elektromekanik gruplar.",
      "Élargissement de la gamme : composants électroniques et groupes électromécaniques.",
      "توسيع نطاق المنتجات: المكوّنات الإلكترونية والمجموعات الكهروميكانيكية.",
      "Product scope expanded: electronic components and electromechanical groups.",
      "Расширение номенклатуры: электронные компоненты и электромеханические узлы.", "Розширення асортименту електронними компонентами й електромеханічними вузлами."),
  },
];

const VALUES: { title: Tri; body: Tri }[] = [
  {
    title: T("Teknik doğruluk", "Exactitude technique", "الدقة الفنية", "Technical accuracy", "Техническая точность", "Технічна точність"),
    body: T(
      "Parça kimliği; NSN, P/N, üretici ve revizyon bilgileriyle doğrulanmadan teklif kapsamı belirlenmez.",
      "L'identité de la pièce — NSN, P/N, fabricant, révision — est vérifiée avant toute définition de périmètre.",
      "تُتحقَّق هوية القطعة — NSN ورقم القطعة والمصنّع والمراجعة — قبل تحديد أي نطاق للعرض.",
      "Part identity — NSN, P/N, manufacturer, revision — is verified before any scope is defined.",
      "Идентичность детали — NSN, P/N, производитель, ревизия — проверяется до определения объёма.", "Перед визначенням обсягу робіт перевіряємо NSN, артикул, виробника та версію деталі."),
  },
  {
    title: T("Yerli üretim", "Production locale", "الإنتاج المحلي", "Local production", "Местное производство", "Місцеве виробництво"),
    body: T(
      "Temini güç parçalarda üretilebilirlik ve yerlileştirme imkânları değerlendirilir.",
      "Pour les pièces difficiles à approvisionner, la fabricabilité et les possibilités de localisation sont étudiées.",
      "للقطع الصعبة التوريد، تُدرَس إمكانية التصنيع والتوطين.",
      "For hard-to-source parts, manufacturability and localisation options are studied.",
      "Для труднодоступных деталей изучаются технологичность и возможности локализации.", "Вивчаємо можливості виготовлення важкодоступних деталей на місці."),
  },
  {
    title: T("Açık iletişim", "Communication ouverte", "تواصل واضح", "Open communication", "Открытая коммуникация", "Відкрите спілкування"),
    body: T(
      "Teklif kapsamı, belge gereklilikleri ve teslimat beklentileri birlikte belirlenir.",
      "Périmètre de l'offre, exigences documentaires et attentes de livraison sont définis ensemble.",
      "يُحدَّد نطاق العرض ومتطلبات الوثائق وتوقعات التسليم بالتشاور.",
      "Offer scope, documentation requirements and delivery expectations are defined together.",
      "Объём предложения, требования к документации и ожидания по поставке определяются совместно.", "Спільно узгоджуємо зміст пропозиції, вимоги до документації та умови доставки."),
  },
  {
    title: T("Gizlilik", "Confidentialité", "السرية", "Confidentiality", "Конфиденциальность", "Конфіденційність"),
    body: T(
      "Projeler, referanslar ve müşteri bilgileri gizlilik kapsamında ele alınır.",
      "Projets, références et informations clients sont traités sous confidentialité.",
      "تُعالَج المشاريع والمراجع وبيانات العملاء في إطار السرية.",
      "Projects, references and customer information are handled under confidentiality.",
      "Проекты, референсы и данные клиентов обрабатываются конфиденциально.", "Зберігаємо конфіденційність проєктів, рекомендацій та інформації про клієнтів."),
  },
];

/**
 * Visuels de savoir-faire : uniquement des images déjà publiées sur le site
 * (`/images/…`, servies par `client/public`). Aucune photo n'est ajoutée ni
 * générée ici, et la légende reste une description d'atelier, jamais une
 * capacité chiffrée.
 */
const CRAFT: { image: string; width: number; height: number; title: Tri; body: Tri }[] = [
  { image: "/images/cnc-lathe.jpg", width: 1600, height: 1000, title: COPY.craft1Title, body: COPY.craft1Body },
  { image: "/images/hydraulic-assembly.jpg", width: 1600, height: 1000, title: COPY.craft2Title, body: COPY.craft2Body },
  { image: "/images/warehouse.jpg", width: 1600, height: 1000, title: COPY.craft3Title, body: COPY.craft3Body },
  { image: "/images/metrology.jpg", width: 1600, height: 1000, title: COPY.craft4Title, body: COPY.craft4Body },
];

/** Les cinq étapes, dans l'ordre du parcours (libellés locaux). */
const STEPS: { n: string; title: Tri; body: Tri }[] = [
  { n: "01", title: COPY.step1Title, body: COPY.step1Body },
  { n: "02", title: COPY.step2Title, body: COPY.step2Body },
  { n: "03", title: COPY.step3Title, body: COPY.step3Body },
  { n: "04", title: COPY.step4Title, body: COPY.step4Body },
  { n: "05", title: COPY.step5Title, body: COPY.step5Body },
];

export default function Corporate() {
  // Coordonnées saisies dans Admin → Réglages, repli sur les constantes.
  const { read } = useCompany();
  const legalName = read("company.legal", COMPANY.legalName);
  const addressShort = read("contact.address_short", COMPANY.addressShort);
  const taxOffice = read("contact.tax_office", COMPANY.taxOffice);
  const taxNumber = read("contact.tax_number", COMPANY.taxNumber);
  const ncage = read("company.ncage", COMPANY.ncage);
  const { t, locale } = useI18n();
  const L = (v: Tri) => v[locale];

  return (
    <main>
      {/* Bannière : le premier écran dit ce que fait l'entreprise — fabrication
          et vente de pièces — et donne accès au catalogue et au devis. */}
      <section className="relative isolate overflow-hidden border-b border-ink/15 bg-ink text-paper">
        <img
          src="/images/workshop.jpg"
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/85 to-ink/50 rtl:bg-gradient-to-l" />
        <div className="wrap relative flex min-h-[20rem] flex-col justify-center py-14 pb-12 md:min-h-[26rem] md:py-20">
          <nav className="mb-5 flex items-center gap-3 border-s-2 border-brand ps-3 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-paper/60">
            <span>{t("nav.company")}</span>
          </nav>
          <p className="eyebrow mb-4 inline-flex items-center gap-2 text-paper/85">
            <span className="h-1.5 w-1.5 bg-brand" aria-hidden="true" />
            {L(COPY.heroKicker)}
          </p>
          <h1 className="display-xl max-w-4xl text-balance text-paper">
            {L(COPY.heroTitle1)}
            <br />
            {L(COPY.heroTitle2)}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-paper/75 md:text-[1.0625rem]">
            {L(COPY.heroLead)}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/urunler" className="btn btn--primary">
              {L(COPY.heroCtaCatalogue)} <span className="arw">→</span>
            </Link>
            <Link href="/iletisim" className="btn btn--ghost text-paper">
              {L(COPY.heroCtaQuote)} <span className="arw">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* key facts : valeurs et libellés tirés du CMS / dictionnaire */}
      <section id="kunye" className="scroll-mt-24 border-b border-hairline bg-ink text-paper">
        {/* sur mobile le sommaire défile horizontalement : il ne doit pas
            déborder de la bande ; sur bureau il tient sur une ligne */}
        <div className="wrap max-w-full overflow-x-auto">
          <PageNav
            label={t("nav.company")}
            items={[
              { href: "#kunye", label: t("corp.jumpFacts") },
              { href: "#biz-kimiz", label: t("corp.jumpWho") },
              { href: "#faaliyetler", label: t("corp.jumpActivities") },
              { href: "#surec", label: L(COPY.jumpProcess) },
              { href: "#bilgi", label: L(COPY.jumpKnowHow) },
              { href: "#tarihce", label: t("corp.jumpTimeline") },
              { href: "#degerler", label: t("corp.jumpValues") },
              { href: "#kunye-iletisim", label: t("corp.jumpContact") },
            ]}
          />
        </div>
        <div className="wrap grid grid-cols-2 gap-px bg-paper/12 md:grid-cols-4">
          {[
            { v: "2014", l: L(COPY.factSince) },
            { v: "Konya", l: L(COPY.factWhere) },
            { v: ncage, l: L(COPY.factNcage) },
            { v: "3", l: L(COPY.factIso) },
          ].map((s) => (
            <div key={s.l} className="bg-ink px-4 py-7">
              <b className="block font-display text-2xl font-semibold text-paper md:text-3xl" dir="ltr">{s.v}</b>
              <span className="mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-paper/45">{s.l}</span>
            </div>
          ))}
        </div>
      </section>

      {/* who we are */}
      <section id="biz-kimiz" className="scroll-mt-24 border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("pos.eyebrow")}
              title={
                <>
                  {t("pos.title1")}
                  <br />
                  {t("pos.title2")} {t("pos.title3")}
                </>
              }
              lead={
                <>
                  <p>{t("pos.lead1")}</p>
                  <p className="mt-4">{t("pos.lead2")}</p>
                </>
              }
            />
          </Reveal>

          <Reveal>
            <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
              <figure className="group relative overflow-hidden bg-ink">
                <img
                  src="/images/cnc-lathe.jpg"
                  alt=""
                  width={1600}
                  height={1000}
                  className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  loading="lazy"
                  decoding="async"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" aria-hidden="true" />
                <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-white md:p-5">
                  <span>{t("pos.caption")}</span>
                  <span className="border border-white/35 bg-ink/35 px-2.5 py-1.5 backdrop-blur-sm">{t("pos.captionTag")}</span>
                </figcaption>
              </figure>

              <div>
                <h3 className="display-sm mb-5 text-ink">{t("pos.diffTitle")}</h3>
                <ul className="divide-y divide-hairline border-t border-hairline">
                  {[1, 2, 3, 4].map((i) => (
                    <li key={i} className="py-4">
                      <b className="flex items-baseline gap-3 text-[0.9375rem] font-semibold text-ink">
                        <span className="font-mono text-[0.625rem] text-brand">0{i}</span>
                        {t(`pos.diff${i}` as "pos.diff1")}
                      </b>
                      <span className="mt-1 block ps-7 text-sm leading-relaxed text-muted-foreground">
                        {t(`pos.diff${i}s` as "pos.diff1s")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* activités (page /sayfa/kurumsal d'origine) */}
      <section id="faaliyetler" className="scroll-mt-24 border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={L({
                  tr: "01 — Faaliyet alanları", fr: "01 — Domaines d'activité", ar: "٠١ — مجالات النشاط",
                  en: "01 — What we do", ru: "01 — Направления деятельности", uk: "01 — Напрями діяльності",
                })}
              title={
                L({
                  tr: "Üretim, tedarik ve Ar-Ge bir arada.", fr: "Production, approvisionnement et R&D réunis.", ar: "الإنتاج والتوريد والبحث والتطوير معًا.",
                  en: "Production, sourcing and R&D under one roof.", ru: "Производство, снабжение и НИОКР в одной компании.", uk: "Виробництво, постачання й дослідження в одній компанії.",
                })
              }
              lead={
                L({
                  tr: "Semel Savunma, kamu kuruluşları ve özel sektör için askerî araç yedek parçaları, mekanik ve elektromekanik bileşenler ile elektronik komponentler alanında faaliyet gösterir.", fr: "Semel Savunma intervient pour les organismes publics et le secteur privé dans les pièces de rechange de véhicules militaires, les composants mécaniques et électromécaniques et les composants électroniques.", ar: "تعمل Semel Savunma للمؤسسات العامة والقطاع الخاص في قطع غيار المركبات العسكرية والمكونات الميكانيكية والكهروميكانيكية والمكونات الإلكترونية.",
                  en: "Semel Savunma supplies public and private organisations with spare parts for military vehicles and mechanical, electromechanical and electronic components.", ru: "Semel Savunma поставляет государственным и частным организациям запчасти для военной техники, механические, электромеханические и электронные компоненты.", uk: "Semel Savunma постачає державним і приватним організаціям запчастини до військової техніки, механічні, електромеханічні та електронні компоненти.",
                })
              }
            />
          </Reveal>

          <div className="mt-10 grid gap-px border border-hairline bg-hairline md:grid-cols-3">
            {[
              {
                n: "01",
                t: L({
                  tr: "Üretim", fr: "Production", ar: "الإنتاج",
                  en: "Production", ru: "Производство", uk: "Виробництво",
                }),
                h: L({
                  tr: "İhtiyaca yönelik imalat", fr: "Fabrication sur mesure", ar: "تصنيع حسب الحاجة",
                  en: "Custom manufacturing", ru: "Изготовление на заказ", uk: "Виготовлення на замовлення",
                }),
                b:
                  L({
                  tr: "Askerî araçların bakım ve yenileme projeleri için mekanik, hidrolik ve elektromekanik parça üretimi.", fr: "Fabrication de pièces mécaniques, hydrauliques et électromécaniques pour les projets de maintenance et de rénovation des véhicules militaires.", ar: "تصنيع قطع ميكانيكية وهيدروليكية وكهروميكانيكية لمشاريع صيانة وتجديد المركبات العسكرية.",
                  en: "We manufacture mechanical, hydraulic and electromechanical parts for military vehicle maintenance and refurbishment.", ru: "Мы производим механические, гидравлические и электромеханические детали для обслуживания и ремонта военной техники.", uk: "Ми виготовляємо механічні, гідравлічні та електромеханічні деталі для обслуговування й ремонту військової техніки.",
                }),
                href: "/kurumsal/uretim",
                link: L({
                  tr: "Üretim kabiliyetlerimiz", fr: "Nos capacités de production", ar: "قدراتنا الإنتاجية",
                  en: "Our production capabilities", ru: "Наши производственные возможности", uk: "Наші виробничі можливості",
                }),
              },
              {
                n: "02",
                t: L({
                  tr: "Tedarik", fr: "Approvisionnement", ar: "التوريد",
                  en: "Sourcing", ru: "Снабжение", uk: "Постачання",
                }),
                h: L({
                  tr: "Geniş ürün kapsamı", fr: "Une gamme étendue", ar: "نطاق منتجات واسع",
                  en: "A broad product range", ru: "Широкий ассортимент", uk: "Широкий асортимент",
                }),
                b:
                  L({
                  tr: "Yedek parçalardan elektronik komponentlere uzanan ürün gruplarında parça ve proje bazlı tedarik desteği.", fr: "Support d'approvisionnement par pièce et par projet sur des gammes allant des pièces de rechange aux composants électroniques.", ar: "دعم التوريد بالقطعة وبالمشروع في مجموعات تمتد من قطع الغيار إلى المكونات الإلكترونية.",
                  en: "We source individual parts and complete project requirements, from spare parts to electronic components.", ru: "Мы подбираем запчасти и электронные компоненты для разовых заказов и комплексного снабжения проектов.", uk: "Ми добираємо запчастини й електронні компоненти для окремих замовлень та комплексного постачання для проєктів.",
                }),
                href: "/kurumsal/tedarik",
                link: L({
                  tr: "Tedarik faaliyetlerimiz", fr: "Nos activités d'approvisionnement", ar: "أنشطة التوريد لدينا",
                  en: "Our sourcing services", ru: "Наши услуги по снабжению", uk: "Наші послуги з постачання",
                }),
              },
              {
                n: "03",
                t: L({tr:"Ar-Ge",fr:"R&D",en:"R&D",ru:"НИОКР",uk:"Дослідження й розробки",ar:"البحث والتطوير"}),
                h: L({
                  tr: "Yerlileştirme odağı", fr: "Priorité à la localisation", ar: "أولوية التوطين",
                  en: "Local manufacturing first", ru: "Приоритет местному производству", uk: "Пріоритет місцевому виробництву",
                }),
                b:
                  L({
                  tr: "Tedarikinde güçlük yaşanan ürünlerin yerli imkânlarla geliştirilmesine ve yeniden üretimine yönelik çalışmalar.", fr: "Travaux de développement et de reproduction locale de produits difficiles à approvisionner.", ar: "أعمال تطوير وإعادة إنتاج محلية للمنتجات الصعبة التوريد.",
                  en: "We develop and reproduce hard-to-source parts locally.", ru: "Мы разрабатываем и воспроизводим труднодоступные детали на месте.", uk: "Ми розробляємо й відтворюємо важкодоступні деталі на місці.",
                }),
                href: "/kurumsal/arge",
                link: L({
                  tr: "Ar-Ge yaklaşımımız", fr: "Notre approche R&D", ar: "نهجنا في البحث والتطوير",
                  en: "Our approach to R&D", ru: "Наш подход к НИОКР", uk: "Наш підхід до досліджень",
                }),
              },
            ].map((c, i) => (
              <Reveal key={c.n} delay={i * 50}>
                <div className="flex h-full flex-col bg-white p-6 md:p-8">
                  <span className="font-mono text-[0.625rem] tracking-[0.12em] text-brand">{c.n}</span>
                  <p className="mt-2 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-muted-foreground">{c.t}</p>
                  <h3 className="mt-2 font-display text-lg font-semibold text-ink">{c.h}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{c.b}</p>
                  <Link href={c.href} className="mt-5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink hover:text-brand">
                    {c.link} <span className="arw">→</span>
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── 03 : étapes, de la demande à la livraison ── */}
      <section id="surec" className="scroll-mt-24 border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={L(COPY.processEyebrow)}
              title={L(COPY.processTitle)}
              lead={L(COPY.processLead)}
            />
          </Reveal>

          <ol className="grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 50}>
                <li className="flex h-full flex-col bg-white p-5 md:p-6">
                  <span className="font-mono text-[0.625rem] tracking-[0.14em] text-brand">{s.n}</span>
                  <h3 className="mt-2 font-display text-base font-semibold text-ink">{L(s.title)}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{L(s.body)}</p>
                </li>
              </Reveal>
            ))}
          </ol>

          <Reveal>
            <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:items-start">
              <div>
                <p className="eyebrow mb-2">{L({
                  tr: "02 — Çalışma yaklaşımımız", fr: "02 — Notre approche", ar: "٠٢ — نهج العمل",
                  en: "02 — Our approach", ru: "02 — Наш подход", uk: "02 — Наш підхід",
                })}</p>
                <h2 className="display text-ink">
                  {L({
                  tr: "Teknik ihtiyaçları anlar, çözüm kapsamını netleştiririz.", fr: "Comprendre le besoin technique, préciser le périmètre.", ar: "نفهم الاحتياج الفني ونحدد نطاق الحل.",
                  en: "Understand the technical requirements and define the scope.", ru: "Изучаем технические требования и определяем объём работ.", uk: "Вивчаємо технічні вимоги та визначаємо обсяг робіт.",
                })}
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  {L({
                  tr: "Her projeyi kendi teknik ve ticari gereklilikleriyle ele alır; üretim, tedarik ve teslimat kapsamını bu ihtiyaçlar doğrultusunda değerlendiririz.", fr: "Chaque projet est traité selon ses exigences techniques et commerciales ; le périmètre de production, d'approvisionnement et de livraison est évalué à partir de ces besoins.", ar: "نتعامل مع كل مشروع وفق متطلباته الفنية والتجارية، ونقيّم نطاق الإنتاج والتوريد والتسليم على أساس هذه الاحتياجات.",
                  en: "We plan production, sourcing and delivery around the technical and commercial requirements of each project.", ru: "Мы планируем производство, закупки и доставку с учётом технических и коммерческих требований каждого проекта.", uk: "Ми плануємо виробництво, закупівлі й доставку відповідно до технічних та комерційних вимог кожного проєкту.",
                })}
                </p>
              </div>
              <ul className="divide-y divide-hairline border-y border-hairline">
                {[
                  {
                    t: L({
                  tr: "İhtiyacı doğru tanımlama", fr: "Définir précisément le besoin", ar: "تحديد الاحتياج بدقة",
                  en: "Define the requirement", ru: "Уточняем потребности", uk: "Уточнюємо потреби",
                }),
                    b:
                      L({
                  tr: "Parça numarası, kullanım yeri, miktar ve teknik doküman üzerinden değerlendirme.", fr: "Évaluation à partir du numéro de pièce, de l'usage, de la quantité et du dossier technique.", ar: "التقييم انطلاقًا من رقم القطعة ومكان الاستخدام والكمية والوثائق الفنية.",
                  en: "We review the part number, intended use, quantity and technical documentation.", ru: "Проверяем номер детали, назначение, количество и техническую документацию.", uk: "Перевіряємо номер деталі, призначення, кількість і технічну документацію.",
                }),
                  },
                  {
                    t: L({
                  tr: "Yerli üretime katkı", fr: "Contribution à la production locale", ar: "المساهمة في الإنتاج المحلي",
                  en: "Support local production", ru: "Поддерживаем местное производство", uk: "Підтримуємо місцеве виробництво",
                }),
                    b:
                      L({
                  tr: "Temini güç parçalar için üretilebilirlik ve yerlileştirme imkânlarının incelenmesi.", fr: "Étude de la fabricabilité et des possibilités de localisation pour les pièces difficiles à approvisionner.", ar: "دراسة إمكانية التصنيع والتوطين للقطع الصعبة التوريد.",
                  en: "We assess whether hard-to-source parts can be manufactured locally.", ru: "Оцениваем возможность изготовления труднодоступных деталей на месте.", uk: "Оцінюємо можливість місцевого виробництва важкодоступних деталей.",
                }),
                  },
                  {
                    t: L({
                  tr: "Açık iletişim", fr: "Communication ouverte", ar: "تواصل واضح",
                  en: "Open communication", ru: "Открытое общение", uk: "Відкрите спілкування",
                }),
                    b:
                      L({
                  tr: "Teklif kapsamı, belge gereklilikleri ve teslimat beklentilerinin birlikte belirlenmesi.", fr: "Définition conjointe du périmètre du devis, des exigences documentaires et des attentes de livraison.", ar: "تحديد مشترك لنطاق العرض ومتطلبات الوثائق وتوقعات التسليم.",
                  en: "Together we agree on what the quote covers, which documents are needed and when to deliver.", ru: "Вместе согласуем состав предложения, необходимые документы и сроки доставки.", uk: "Разом узгоджуємо зміст пропозиції, потрібні документи й терміни доставки.",
                }),
                  },
                ].map((it, i) => (
                  <li key={it.t} className="py-4">
                    <b className="flex items-baseline gap-3 text-[0.9375rem] font-semibold text-ink">
                      <span className="font-mono text-[0.625rem] text-brand">0{i + 1}</span>
                      {it.t}
                    </b>
                    <span className="mt-1 block ps-7 text-sm leading-relaxed text-muted-foreground">{it.b}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── 04 : savoir-faire, avec les visuels autorisés ── */}
      <section id="bilgi" className="scroll-mt-24 border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={L(COPY.knowEyebrow)}
              title={L(COPY.knowTitle)}
              lead={L(COPY.knowLead)}
            />
          </Reveal>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CRAFT.map((c, i) => (
              <Reveal key={c.image} delay={i * 60}>
                <figure className="group flex h-full flex-col overflow-hidden border border-hairline bg-white">
                  <div className="relative aspect-[4/3] overflow-hidden bg-ink">
                    <img
                      src={c.image}
                      alt=""
                      aria-hidden="true"
                      width={c.width}
                      height={c.height}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" aria-hidden="true" />
                  </div>
                  <figcaption className="flex flex-1 flex-col p-5 md:p-6">
                    <span className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-brand">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-2 font-display text-base font-semibold text-ink">{L(c.title)}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{L(c.body)}</p>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>

          {/* Renvoi aux capacités détaillées, sans dupliquer leur contenu. */}
          <Reveal>
            <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-hairline pt-8">
              <Link href="/kabiliyetler#uretim" className="btn btn--ghost text-ink btn--sm">
                {t("cap.1link")} <span className="arw">→</span>
              </Link>
              <Link href="/kabiliyetler#tedarik" className="btn btn--ghost text-ink btn--sm">
                {t("cap.2link")} <span className="arw">→</span>
              </Link>
              <Link href="/kabiliyetler#arge" className="btn btn--ghost text-ink btn--sm">
                {t("cap.3link")} <span className="arw">→</span>
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* timeline */}
      <section id="tarihce" className="scroll-mt-24 border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("ref.eyebrow")}
              title={
                <>
                  {t("ref.title1")}
                  <br />
                  {t("ref.title2")}
                </>
              }
              lead={t("ref.lead")}
            />
          </Reveal>

          <ol className="relative border-s border-hairline ps-6 md:ps-10">
            {TIMELINE.map((item, i) => (
              <Reveal key={item.year} delay={i * 50}>
                <li className="relative pb-9 last:pb-0">
                  <span className="absolute -start-[1.72rem] top-1.5 h-2.5 w-2.5 border border-brand bg-paper md:-start-[2.72rem]" />
                  <span className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-brand">{item.year}</span>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{L(item.text)}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* values */}
      <section id="degerler" className="scroll-mt-24 bg-ink py-16 text-paper md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              light
              eyebrow={t("pos.diffTitle")}
              title={
                <>
                  {t("pos.title2")}
                  <br />
                  {t("pos.title3")}
                </>
              }
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 sm:grid-cols-2">
            {VALUES.map((v, i) => (
              <Reveal key={i} delay={i * 60}>
                <div className="h-full bg-ink p-6 md:p-8">
                  <span className="font-mono text-[0.625rem] text-brand">0{i + 1}</span>
                  <h3 className="display-sm mt-3 text-paper">{L(v.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/60">{L(v.body)}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* legal + CTA */}
      <section id="kunye-iletisim" className="scroll-mt-24 border-b border-hairline py-16 md:py-20">
        <div className="wrap grid gap-10 md:grid-cols-2">
          <div>
            <p className="eyebrow mb-3">{L(COPY.contactTitle)}</p>
            {/* Marque affichée : Semel Savunma. La raison sociale complète est
                reprise sous elle, telle qu'elle figure au registre du commerce. */}
            <h2 className="display-sm text-ink">SEMEL SAVUNMA</h2>
            <p className="mt-1 text-sm text-muted-foreground">{legalName}</p>
            <dl className="mt-6 divide-y divide-hairline border-t border-hairline text-sm">
              {[
                { k: t("con.address"), v: addressShort },
                { k: L(COPY.taxOffice), v: `${taxOffice} · ${taxNumber}` },
                { k: "NCAGE", v: ncage },
              ].map((r) => (
                <div key={r.k} className="flex flex-wrap justify-between gap-2 py-2.5">
                  <dt className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">{r.k}</dt>
                  <dd className="text-ink" dir="ltr">{r.v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="flex flex-col justify-center border border-hairline bg-paper-2 p-8">
            <p className="eyebrow mb-3">{t("cta.eyebrow")}</p>
            <h2 className="display-sm text-ink">
              {t("cta.title1")} {t("cta.title2")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("cta.body")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/iletisim" className="btn btn--primary">
                {t("cta.send")} <span className="arw">→</span>
              </Link>
              <Link href="/urunler" className="btn btn--ghost text-ink">
                {t("cta.catalogue")} <span className="arw">→</span>
              </Link>
              <Link href="/kabiliyetler" className="btn btn--ghost text-ink">
                {t("nav.capabilities")} <span className="arw">→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
