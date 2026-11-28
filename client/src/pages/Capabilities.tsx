import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero, Reveal, SectionHead } from "@/components/ui-kit";

const MACHINES = [
  { n: "Tournage CNC", d: "Ø 20 – 620 mm · longueur 1 500 mm", tol: "± 0,01 mm" },
  { n: "Fraisage CNC 5 axes", d: "Course 1 200 × 600 × 500 mm", tol: "± 0,015 mm" },
  { n: "Perçage profond", d: "Ø 6 – 60 mm · profondeur 1 200 mm", tol: "± 0,05 mm" },
  { n: "Rectification cylindrique", d: "Ø 10 – 400 mm · Ra 0,2 µm", tol: "± 0,005 mm" },
  { n: "Électro-érosion (EDM)", d: "Course 600 × 400 × 350 mm", tol: "± 0,008 mm" },
  { n: "Traitement thermique", d: "Trempe, revenu, nitruration", tol: "—" },
];

export default function Capabilities() {
  const { t, locale } = useI18n();
  const L = (fr: string, tr: string, ar: string) => (locale === "fr" ? fr : locale === "tr" ? tr : ar);

  return (
    <main>
      <PageHero
        crumb={t("nav.capabilities")}
        title={
          <>
            {L("Ce que nous", "Neler", "ما الذي")}
            <br />
            {L("savons faire.", "yapabiliyoruz.", "نستطيعه.")}
          </>
        }
        sub={L(
          "Usinage, rétro-ingénierie, hydraulique et contrôle qualité : quatre capacités qui se répondent sur le même site, pour un seul objectif — une pièce conforme, documentée, livrée à temps.",
          "İşleme, tersine mühendislik, hidrolik ve kalite kontrol: tek hedef için aynı sahada birbirini tamamlayan dört kabiliyet — uygun, belgelenmiş ve zamanında teslim edilen parça.",
          "التشغيل والهندسة العكسية والهيدروليك ومراقبة الجودة: أربع قدرات متكاملة في الموقع نفسه لهدف واحد — قطعة مطابقة وموثقة ومسلّمة في الوقت.",
        )}
        image="/images/cnc-lathe.jpg"
      />

      {/* ── MACHINING ── */}
      <section id="usinage" className="border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={L("01 — Fabrication", "01 — Üretim", "01 — التصنيع")}
              title={
                <>
                  {L("Usinage", "Hassas", "تشغيل")}
                  <br />
                  {L("de précision.", "işleme.", "دقيق.")}
                </>
              }
              lead={L(
                "Fabrication sur plan ou sur échantillon : pièces mécaniques, sous-ensembles et groupes montés. Nous tenons les tolérances par nos propres moyens, sans sous-traitance des opérations critiques.",
                "Teknik resme veya numuneye göre üretim: mekanik parçalar, alt gruplar ve monte gruplar. Toleransları kritik operasyonları taşerona vermeden kendi imkânlarımızla tutuyoruz.",
                "تصنيع حسب المخطط أو العينة: قطع ميكانيكية ومجموعات فرعية ومجمّعة. نضبط التفاوتات بوسائلنا دون إسناد العمليات الحرجة.",
              )}
            />
          </Reveal>

          <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
            <Reveal>
              <div className="overflow-x-auto border border-hairline bg-white">
                <table className="dtable">
                  <thead>
                    <tr>
                      <th>{L("Moyen", "Tezgâh", "المعدة")}</th>
                      <th>{L("Capacité", "Kapasite", "السعة")}</th>
                      <th>{L("Tolérance", "Tolerans", "التفاوت")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MACHINES.map((m) => (
                      <tr key={m.n}>
                        <td className="font-medium text-ink">{m.n}</td>
                        <td className="text-muted-foreground">{m.d}</td>
                        <td className="whitespace-nowrap font-mono text-[0.75rem] text-brass" dir="ltr">
                          {m.tol}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>

            <Reveal>
              <img src="/images/cnc-lathe.jpg" alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
              <p className="mt-2 border-t border-hairline pt-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
                {L("Atelier d'usinage — Konya", "İşleme atölyesi — Konya", "ورشة التشغيل — قونية")}
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── ENGINEERING ── */}
      <section id="ingenierie" className="bg-ink py-16 text-paper md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              light
              eyebrow={L("02 — Ingénierie", "02 — Mühendislik", "02 — الهندسة")}
              title={
                <>
                  {L("Rétro-ingénierie", "Tersine", "الهندسة")}
                  <br />
                  {L("& R&D.", "mühendislik.", "العكسية.")}
                </>
              }
              lead={L(
                "Beaucoup de pièces de plateformes anciennes n'ont plus de documentation exploitable. Nous relevons la géométrie, reconstituons le modèle 3D, choisissons la matière et validons la fonction avant de lancer la production.",
                "Eski platformların birçok parçasının kullanılabilir dokümantasyonu yoktur. Geometriyi ölçüyor, 3D modeli yeniden oluşturuyor, malzemeyi seçiyor ve üretimden önce işlevi doğruluyoruz.",
                "كثير من قطع المنصات القديمة لم تعد وثائقها صالحة. نقيس الهندسة ونعيد بناء النموذج ثلاثي الأبعاد ونختار المادة ونتحقق من الوظيفة قبل الإنتاج.",
              )}
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 md:grid-cols-4">
            {[
              { n: "01", fr: "Relevé dimensionnel", tr: "Boyutsal ölçüm", ar: "قياس أبعادي" },
              { n: "02", fr: "Modélisation 3D", tr: "3D modelleme", ar: "نمذجة ثلاثية الأبعاد" },
              { n: "03", fr: "Choix matière", tr: "Malzeme seçimi", ar: "اختيار المادة" },
              { n: "04", fr: "Validation fonctionnelle", tr: "Fonksiyonel doğrulama", ar: "تحقق وظيفي" },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 60}>
                <div className="h-full bg-ink p-6">
                  <span className="font-display text-3xl font-semibold text-brass/40">{s.n}</span>
                  <p className="mt-3 text-sm font-medium text-paper">{s[locale]}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── HYDRAULICS ── */}
      <section id="hydraulique" className="border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={L("03 — Hydraulique", "03 — Hidrolik", "03 — الهيدروليك")}
              title={
                <>
                  {L("Circuits sous", "Basınç altında", "دوائر تحت")}
                  <br />
                  {L("pression.", "devreler.", "الضغط.")}
                </>
              }
              lead={L(
                "Vérins, flexibles, raccords et kits de réparation : nous fabriquons et testons les composants hydrauliques à la pression de service, avec essai d'étanchéité documenté.",
                "Silindirler, hortumlar, rakorlar ve tamir takımları: hidrolik bileşenleri çalışma basıncında üretiyor ve belgelenmiş sızdırmazlık testiyle doğruluyoruz.",
                "أسطوانات وخراطيم ووصلات وأطقم إصلاح: نصنّع المكوّنات الهيدروليكية ونختبرها عند ضغط التشغيل مع اختبار إحكام موثق.",
              )}
            />
          </Reveal>

          <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
            <Reveal>
              <img src="/images/hydraulic-assembly.jpg" alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
            </Reveal>
            <Reveal>
              <ul className="divide-y divide-hairline border-t border-hairline">
                {[
                  L("Vérins de direction et de levage jusqu'à 350 bar", "350 bar'a kadar direksiyon ve kaldırma silindirleri", "أسطوانات توجيه ورفع حتى 350 بار"),
                  L("Flexibles tressés inox, âme PTFE", "Paslanmaz örgülü hortumlar, PTFE iç çekirdek", "خراطيم مجدولة من الستانلس مع قلب PTFE"),
                  L("Kits de joints NBR / PTFE pour remise en état", "Revizyon için NBR / PTFE conta takımları", "أطقم حشوات NBR / PTFE لإعادة التأهيل"),
                  L("Essai d'étanchéité et courbe de pression fournis", "Sızdırmazlık testi ve basınç eğrisi birlikte verilir", "اختبار الإحكام ومنحنى الضغط مرفقان"),
                ].map((li) => (
                  <li key={li} className="flex gap-3 py-3.5 text-sm text-muted-foreground">
                    <span className="mt-1.5 h-1 w-1 shrink-0 bg-brass" aria-hidden="true" />
                    {li}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── QUALITY ── */}
      <section id="qualite" className="py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={L("04 — Qualité", "04 — Kalite", "04 — الجودة")}
              title={
                <>
                  {L("Contrôle &", "Kontrol &", "الفحص و")}
                  <br />
                  {L("documentation.", "dokümantasyon.", "التوثيق.")}
                </>
              }
              lead={L(
                "Chaque lot est contrôlé, mesuré et documenté avant emballage. Le dossier de conformité accompagne systématiquement l'expédition.",
                "Her parti ambalajdan önce kontrol edilir, ölçülür ve belgelenir. Uygunluk dosyası her sevkiyata eşlik eder.",
                "كل دفعة تُفحص وتُقاس وتُوثّق قبل التغليف. ملف المطابقة يرافق الشحنة دائمًا.",
              )}
            />
          </Reveal>

          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
            <Reveal>
              <img src="/images/metrology.jpg" alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
            </Reveal>
            <Reveal>
              <div className="grid gap-px border border-hairline bg-hairline sm:grid-cols-2">
                {[
                  { b: "ISO 9001", s: "2015" },
                  { b: "ISO 14001", s: "2015" },
                  { b: "ISO 45001", s: "2018" },
                  { b: "AS9100", s: L("En cours", "Devam ediyor", "قيد الإنجاز") },
                ].map((c) => (
                  <div key={c.b} className="bg-white px-4 py-5">
                    <b className="block font-display text-lg font-semibold text-ink">{c.b}</b>
                    <span className="mt-0.5 block text-[0.6875rem] text-muted-foreground">{c.s}</span>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                {L(
                  "Métrologie dimensionnelle, contrôle matière, essais fonctionnels et dossier de conformité par lot. Les points d'arrêt qualité sont définis avec le client avant lancement.",
                  "Boyutsal metroloji, malzeme kontrolü, fonksiyonel testler ve parti bazında uygunluk dosyası. Kalite duruş noktaları üretimden önce müşteriyle belirlenir.",
                  "قياس أبعادي وفحص مواد واختبارات وظيفية وملف مطابقة لكل دفعة. تُحدد نقاط توقف الجودة مع العميل قبل الإطلاق.",
                )}
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="bg-ink py-14 text-paper">
        <div className="wrap flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="eyebrow mb-2">{t("cta.eyebrow")}</p>
            <h2 className="display text-paper">
              {t("cta.title1")} {t("cta.title2")}
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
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
