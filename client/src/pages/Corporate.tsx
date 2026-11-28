import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero, Reveal, SectionHead } from "@/components/ui-kit";

const TIMELINE = [
  { year: "2005", fr: "Création de l'atelier d'usinage à Konya, spécialisé dans les pièces de rechange pour engins de travaux publics.", tr: "Konya'da iş makinesi yedek parçalarına odaklı işleme atölyesinin kuruluşu.", ar: "تأسيس ورشة التشغيل في قونية، متخصصة في قطع غيار آلات الأشغال العامة." },
  { year: "2011", fr: "Premières commandes pour des ateliers de maintenance de véhicules blindés. Mise en place du dossier de conformité par lot.", tr: "Zırhlı araç bakım atölyeleri için ilk siparişler. Parti bazında uygunluk dosyası uygulaması.", ar: "أولى الطلبات من ورش صيانة المركبات المدرعة. اعتماد ملف مطابقة لكل دفعة." },
  { year: "2016", fr: "Certification ISO 9001 et ouverture du bureau d'études dédié à la rétro-ingénierie.", tr: "ISO 9001 sertifikasyonu ve tersine mühendisliğe ayrılmış teknik ofisin açılışı.", ar: "الحصول على شهادة ISO 9001 وافتتاح المكتب الهندسي المخصص للهندسة العكسية." },
  { year: "2020", fr: "Nouveau site industriel de 18 000 m² : usinage, traitement de surface, métrologie et logistique sous un même toit.", tr: "18 000 m²'lik yeni sanayi tesisi: işleme, yüzey işleme, metroloji ve lojistik tek çatı altında.", ar: "موقع صناعي جديد بمساحة 18,000 م²: تشغيل ومعالجة سطحية وقياس ولوجستيات تحت سقف واحد." },
  { year: "2024", fr: "Plus de 1 400 références au catalogue interne et six familles de plateformes couvertes.", tr: "İç katalogda 1 400'ün üzerinde referans ve altı platform ailesi kapsanıyor.", ar: "أكثر من 1400 مرجع في الكتالوج الداخلي وست عائلات منصات مغطاة." },
];

const VALUES = [
  { fr: ["Conformité avant tout", "Une pièce qui ne tient pas la tolérance n'est pas une pièce livrable. Le contrôle est un point d'arrêt, pas une formalité."], tr: ["Her şeyden önce uygunluk", "Toleransı tutmayan parça teslim edilebilir bir parça değildir. Kontrol bir formalite değil, duruş noktasıdır."], ar: ["المطابقة أولًا", "القطعة التي لا تحقق التفاوت ليست قطعة قابلة للتسليم. الفحص نقطة توقف لا إجراء شكلي."] },
  { fr: ["Documentation systématique", "Chaque lot porte son dossier matière, ses relevés et son certificat. Sans dossier, pas d'expédition."], tr: ["Sistematik dokümantasyon", "Her parti malzeme dosyasını, ölçüm kayıtlarını ve sertifikasını taşır. Dosya yoksa sevkiyat da yok."], ar: ["توثيق منهجي", "كل دفعة تحمل ملف موادها وسجلات قياسها وشهادتها. لا ملف، لا شحن."] },
  { fr: ["Interlocuteur unique", "Un ingénieur suit le dossier du premier échange à l'expédition. Le client ne répète jamais son besoin."], tr: ["Tek muhatap", "Bir mühendis dosyayı ilk görüşmeden sevkiyata kadar takip eder. Müşteri ihtiyacını asla tekrar etmez."], ar: ["جهة اتصال واحدة", "مهندس واحد يتابع الملف من أول اتصال حتى الشحن. العميل لا يكرر حاجته أبدًا."] },
  { fr: ["Discrétion", "Programmes, références et volumes clients sont couverts par des accords de confidentialité."], tr: ["Gizlilik", "Programlar, referanslar ve müşteri hacimleri gizlilik anlaşmaları kapsamındadır."], ar: ["السرية", "البرامج والمراجع وأحجام العملاء مشمولة باتفاقيات سرية."] },
];

export default function Corporate() {
  const { t, locale } = useI18n();


  return (
    <main>
      <PageHero
        crumb={t("nav.company")}
        title={
          <>
            {locale === "fr" ? "Un industriel," : locale === "tr" ? "Bir sanayici," : "صناعي،"}
            <br />
            {locale === "fr" ? "pas un intermédiaire." : locale === "tr" ? "aracı değil." : "لا وسيط."}
          </>
        }
        sub={
          locale === "fr"
            ? "Depuis 2005, Semel Savunma usine et assemble à Konya des pièces de rechange pour véhicules militaires. Notre métier est de rendre une plateforme immobilisée à nouveau opérationnelle."
            : locale === "tr"
              ? "2005'ten bu yana Semel Savunma, Konya'da askeri araçlar için yedek parça işliyor ve monte ediyor. İşimiz, duran bir platformu yeniden operasyonel hale getirmek."
              : "منذ عام 2005، تشغّل سيميل سافونما وتجمّع في قونية قطع غيار للمركبات العسكرية. مهمتنا إعادة منصة متوقفة إلى العمل."
        }
        image="/images/welding.jpg"
      />

      <section className="border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={locale === "fr" ? "01 — Histoire" : locale === "tr" ? "01 — Tarihçe" : "01 — التاريخ"}
              title={
                <>
                  {locale === "fr" ? "Vingt ans" : locale === "tr" ? "Yirmi yıl" : "عشرون عامًا"}
                  <br />
                  {locale === "fr" ? "d'atelier." : locale === "tr" ? "atölyede." : "في الورشة."}
                </>
              }
              lead={
                locale === "fr"
                  ? "L'entreprise est née d'un atelier d'usinage classique et s'est spécialisée progressivement dans les pièces critiques de véhicules blindés, là où la documentation manque et où la tolérance ne pardonne pas."
                  : locale === "tr"
                    ? "Şirket klasik bir işleme atölyesinden doğdu ve zamanla, dokümantasyonun eksik olduğu ve toleransın affetmediği zırhlı araç kritik parçalarında uzmanlaştı."
                    : "وُلدت الشركة من ورشة تشغيل تقليدية وتخصصت تدريجيًا في القطع الحرجة للمركبات المدرعة، حيث تنقص الوثائق ولا تغتفر التفاوتات."
              }
            />
          </Reveal>

          <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
            <Reveal>
              <img src="/images/metrology.jpg" alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
            </Reveal>

            <Reveal>
              <ol className="border-t border-hairline">
                {TIMELINE.map((e) => (
                  <li key={e.year} className="flex gap-5 border-b border-hairline py-4">
                    <span className="w-14 shrink-0 font-mono text-[0.75rem] font-medium text-brass">{e.year}</span>
                    <p className="text-sm leading-relaxed text-muted-foreground">{e[locale]}</p>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="bg-ink py-16 text-paper md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              light
              eyebrow={locale === "fr" ? "02 — Valeurs" : locale === "tr" ? "02 — Değerler" : "02 — القيم"}
              title={
                <>
                  {locale === "fr" ? "Quatre règles" : locale === "tr" ? "Dört kural" : "أربع قواعد"}
                  <br />
                  {locale === "fr" ? "non négociables." : locale === "tr" ? "tartışılamaz." : "غير قابلة للتفاوض."}
                </>
              }
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 sm:grid-cols-2">
            {VALUES.map((v, i) => (
              <Reveal key={i} delay={i * 60}>
                <div className="h-full bg-ink p-6 md:p-8">
                  <span className="font-mono text-[0.625rem] text-brass">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-3 font-display text-xl font-semibold text-paper">{v[locale][0]}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/60">{v[locale][1]}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={locale === "fr" ? "03 — Organisation" : locale === "tr" ? "03 — Organizasyon" : "03 — التنظيم"}
              title={
                <>
                  {locale === "fr" ? "Une équipe," : locale === "tr" ? "Tek ekip," : "فريق واحد،"}
                  <br />
                  {locale === "fr" ? "un seul bâtiment." : locale === "tr" ? "tek bina." : "مبنى واحد."}
                </>
              }
              lead={
                locale === "fr"
                  ? "Bureau d'études, usinage, traitement de surface, métrologie et logistique travaillent sur le même site. C'est ce qui permet de tenir un délai court sans sacrifier le contrôle."
                  : locale === "tr"
                    ? "Teknik ofis, işleme, yüzey işleme, metroloji ve lojistik aynı sahada çalışır. Kontrolden ödün vermeden kısa termin tutmayı sağlayan budur."
                    : "المكتب الهندسي والتشغيل والمعالجة السطحية والقياس واللوجستيات تعمل في الموقع نفسه. هذا ما يتيح الالتزام بمهلة قصيرة دون التضحية بالفحص."
              }
            />
          </Reveal>

          <div className="grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "120+", fr: "Collaborateurs", tr: "Çalışan", ar: "موظفًا" },
              { n: "18 000 m²", fr: "Surface industrielle", tr: "Endüstriyel alan", ar: "مساحة صناعية" },
              { n: "6", fr: "Familles de plateformes", tr: "Platform ailesi", ar: "عائلات منصات" },
              { n: "99,2 %", fr: "Conformité au premier passage", tr: "İlk geçişte uygunluk", ar: "مطابقة من المحاولة الأولى" },
            ].map((s) => (
              <div key={s.n} className="bg-white px-5 py-6">
                <b className="block font-display text-2xl font-semibold text-ink">{s.n}</b>
                <span className="mt-1 block text-[0.6875rem] leading-snug text-muted-foreground">{s[locale]}</span>
              </div>
            ))}
          </div>

          <Reveal>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/kabiliyetler" className="btn btn--dark">
                {t("nav.capabilities")} <span className="arw">→</span>
              </Link>
              <Link href="/iletisim" className="btn btn--ghost text-ink">
                {t("nav.quote")} <span className="arw">→</span>
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  );
}
