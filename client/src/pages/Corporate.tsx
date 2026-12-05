import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero, Reveal, SectionHead } from "@/components/ui-kit";

type Tri = { tr: string; fr: string; ar: string };

const TIMELINE: { year: string; text: Tri }[] = [
  {
    year: "2014",
    text: {
      tr: "MES Savunma, Konya'da kuruldu. Askerî araç yedek parçaları ve malzeme tedariki alanında faaliyete başladı.",
      fr: "Création de MES Savunma à Konya. Début des activités dans les pièces de rechange et les matériels pour véhicules militaires.",
      ar: "تأسست MES Savunma في قونية، وبدأت نشاطها في قطع غيار ومواد المركبات العسكرية.",
    },
  },
  {
    year: "2016",
    text: {
      tr: "Üretim faaliyetlerinin başlaması: mekanik, hidrolik ve elektromekanik parça imalatı.",
      fr: "Démarrage des activités de production : fabrication de pièces mécaniques, hydrauliques et électromécaniques.",
      ar: "انطلاق أنشطة الإنتاج: تصنيع القطع الميكانيكية والهيدروليكية والكهروميكانيكية.",
    },
  },
  {
    year: "2018",
    text: {
      tr: "Ar-Ge ve yerlileştirme çalışmalarının kurumsallaşması; temini güç parçalar için yeniden üretim.",
      fr: "Structuration des travaux de R&D et de localisation ; reproduction des pièces difficiles à approvisionner.",
      ar: "هيكلة أعمال البحث والتطوير والتوطين؛ إعادة إنتاج القطع الصعبة التوريد.",
    },
  },
  {
    year: "2020",
    text: {
      tr: "ISO 9001, ISO 14001 ve ISO 45001 belgelerinin alınması.",
      fr: "Obtention des certifications ISO 9001, ISO 14001 et ISO 45001.",
      ar: "الحصول على شهادات ISO 9001 وISO 14001 وISO 45001.",
    },
  },
  {
    year: "2022",
    text: {
      tr: "NATO tedarik ekosistemine katılım: NCAGE TL832 kodu ve NSPA eProcurement kaydı.",
      fr: "Intégration à l'écosystème d'approvisionnement de l'OTAN : code NCAGE TL832 et enregistrement NSPA eProcurement.",
      ar: "الانضمام إلى منظومة التوريد في الناتو: رمز NCAGE TL832 والتسجيل في NSPA eProcurement.",
    },
  },
  {
    year: "2024",
    text: {
      tr: "Ürün kapsamının genişletilmesi: elektronik komponentler ve elektromekanik gruplar.",
      fr: "Élargissement de la gamme : composants électroniques et groupes électromécaniques.",
      ar: "توسيع نطاق المنتجات: المكوّنات الإلكترونية والمجموعات الكهروميكانيكية.",
    },
  },
];

const VALUES: { title: Tri; body: Tri }[] = [
  {
    title: { tr: "Teknik doğruluk", fr: "Exactitude technique", ar: "الدقة الفنية" },
    body: {
      tr: "Parça kimliği; NSN, P/N, üretici ve revizyon bilgileriyle doğrulanmadan teklif kapsamı belirlenmez.",
      fr: "L'identité de la pièce — NSN, P/N, fabricant, révision — est vérifiée avant toute définition de périmètre.",
      ar: "تُتحقَّق هوية القطعة — NSN ورقم القطعة والمصنّع والمراجعة — قبل تحديد أي نطاق للعرض.",
    },
  },
  {
    title: { tr: "Yerli üretim", fr: "Production locale", ar: "الإنتاج المحلي" },
    body: {
      tr: "Temini güç parçalarda üretilebilirlik ve yerlileştirme imkânları değerlendirilir.",
      fr: "Pour les pièces difficiles à approvisionner, la fabricabilité et les possibilités de localisation sont étudiées.",
      ar: "للقطع الصعبة التوريد، تُدرَس إمكانية التصنيع والتوطين.",
    },
  },
  {
    title: { tr: "Açık iletişim", fr: "Communication ouverte", ar: "تواصل واضح" },
    body: {
      tr: "Teklif kapsamı, belge gereklilikleri ve teslimat beklentileri birlikte belirlenir.",
      fr: "Périmètre de l'offre, exigences documentaires et attentes de livraison sont définis ensemble.",
      ar: "يُحدَّد نطاق العرض ومتطلبات الوثائق وتوقعات التسليم بالتشاور.",
    },
  },
  {
    title: { tr: "Gizlilik", fr: "Confidentialité", ar: "السرية" },
    body: {
      tr: "Projeler, referanslar ve müşteri bilgileri gizlilik kapsamında ele alınır.",
      fr: "Projets, références et informations clients sont traités sous confidentialité.",
      ar: "تُعالَج المشاريع والمراجع وبيانات العملاء في إطار السرية.",
    },
  },
];

export default function Corporate() {
  const { t, locale } = useI18n();
  const L = (v: Tri) => v[locale];

  return (
    <main>
      <PageHero
        crumb={t("nav.company")}
        title={
          <>
            {locale === "tr" ? "Yerli üretim gücü." : locale === "fr" ? "Une force de production locale." : "قوة إنتاج محلية."}
            <br />
            {locale === "tr" ? "Uzun vadeli çözüm ortaklığı." : locale === "fr" ? "Un partenariat de long terme." : "شراكة طويلة الأمد."}
          </>
        }
        sub={
          locale === "tr"
            ? "2014'ten bu yana savunma sanayisinin yedek parça ve malzeme ihtiyaçlarına üretim, tedarik ve Ar-Ge desteği sunuyoruz."
            : locale === "fr"
              ? "Depuis 2014, nous apportons un support de production, d'approvisionnement et de R&D aux besoins en pièces de rechange et en matériels de l'industrie de défense."
              : "منذ عام 2014، نقدّم دعمًا في الإنتاج والتوريد والبحث والتطوير لاحتياجات صناعة الدفاع من قطع الغيار والمواد."
        }
        image="/images/workshop.jpg"
      />

      {/* key facts */}
      <section className="border-b border-hairline bg-ink text-paper">
        <div className="wrap grid grid-cols-2 gap-px bg-paper/12 md:grid-cols-4">
          {[
            { v: "2014", l: locale === "tr" ? "Kuruluş" : locale === "fr" ? "Création" : "التأسيس" },
            { v: "Konya", l: locale === "tr" ? "Merkez" : locale === "fr" ? "Siège" : "المقر" },
            { v: "TL832", l: "NCAGE" },
            { v: "3", l: "ISO 9001 · 14001 · 45001" },
          ].map((s) => (
            <div key={s.l} className="bg-ink px-4 py-7">
              <b className="block font-display text-2xl font-semibold text-paper md:text-3xl">{s.v}</b>
              <span className="mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-paper/45">{s.l}</span>
            </div>
          ))}
        </div>
      </section>

      {/* who we are */}
      <section className="border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={locale === "tr" ? "01 — Biz kimiz?" : locale === "fr" ? "01 — Qui sommes-nous ?" : "01 — من نحن؟"}
              title={
                <>
                  {locale === "tr" ? "Konya'dan" : locale === "fr" ? "Depuis Konya," : "من قونية،"}
                  <br />
                  {locale === "tr" ? "savunma sanayisine." : locale === "fr" ? "au service de la défense." : "في خدمة صناعة الدفاع."}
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
              <figure className="group relative overflow-hidden">
                <img
                  src="/images/hero-m113.jpg"
                  alt=""
                  className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  loading="lazy"
                />
                <figcaption className="mt-2 flex items-center justify-between border-t border-hairline pt-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
                  <span>{t("pos.caption")}</span>
                  <span>{t("pos.captionTag")}</span>
                </figcaption>
              </figure>

              <div>
                <h3 className="display-sm mb-5 text-ink">{t("pos.diffTitle")}</h3>
                <ul className="divide-y divide-hairline border-t border-hairline">
                  {[1, 2, 3, 4].map((i) => (
                    <li key={i} className="py-4">
                      <b className="flex items-baseline gap-3 text-[0.9375rem] font-semibold text-ink">
                        <span className="font-mono text-[0.625rem] text-brass">0{i}</span>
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

      {/* timeline */}
      <section className="border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={locale === "tr" ? "02 — Tarihçe" : locale === "fr" ? "02 — Histoire" : "02 — التاريخ"}
              title={
                <>
                  {locale === "tr" ? "Kuruluştan" : locale === "fr" ? "De la création" : "من التأسيس"}
                  <br />
                  {locale === "tr" ? "bugüne." : locale === "fr" ? "à aujourd'hui." : "إلى اليوم."}
                </>
              }
              lead={
                locale === "tr"
                  ? "Konya'daki faaliyetlerimiz, yedek parça tedarikinden üretim ve Ar-Ge'ye uzanan bir gelişim izledi."
                  : locale === "fr"
                    ? "Nos activités à Konya ont suivi une progression continue, de l'approvisionnement de pièces de rechange vers la production et la R&D."
                    : "سارت أنشطتنا في قونية في مسار تطوّري متواصل، من توريد قطع الغيار إلى الإنتاج والبحث والتطوير."
              }
            />
          </Reveal>

          <ol className="relative border-s border-hairline ps-6 md:ps-10">
            {TIMELINE.map((item, i) => (
              <Reveal key={item.year} delay={i * 50}>
                <li className="relative pb-9 last:pb-0">
                  <span className="absolute -start-[1.72rem] top-1.5 h-2.5 w-2.5 border border-brass bg-paper md:-start-[2.72rem]" />
                  <span className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-brass">{item.year}</span>
                  <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{L(item.text)}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* values */}
      <section className="bg-ink py-16 text-paper md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              light
              eyebrow={locale === "tr" ? "03 — Değerler" : locale === "fr" ? "03 — Valeurs" : "03 — القيم"}
              title={
                <>
                  {locale === "tr" ? "Çalışma" : locale === "fr" ? "Nos principes" : "مبادئ"}
                  <br />
                  {locale === "tr" ? "prensiplerimiz." : locale === "fr" ? "de travail." : "العمل."}
                </>
              }
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 sm:grid-cols-2">
            {VALUES.map((v, i) => (
              <Reveal key={i} delay={i * 60}>
                <div className="h-full bg-ink p-6 md:p-8">
                  <span className="font-mono text-[0.625rem] text-brass">0{i + 1}</span>
                  <h3 className="display-sm mt-3 text-paper">{L(v.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/60">{L(v.body)}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* legal + CTA */}
      <section className="border-b border-hairline py-16 md:py-20">
        <div className="wrap grid gap-10 md:grid-cols-2">
          <div>
            <p className="eyebrow mb-3">{locale === "tr" ? "Resmî bilgiler" : locale === "fr" ? "Informations légales" : "بيانات رسمية"}</p>
            <h2 className="display-sm text-ink">MES ARGE SAVUNMA</h2>
            <p className="mt-1 text-sm text-muted-foreground">YATIRIM SANAYİ TİCARET LİMİTED ŞİRKETİ</p>
            <dl className="mt-6 divide-y divide-hairline border-t border-hairline text-sm">
              {[
                { k: locale === "tr" ? "Adres" : locale === "fr" ? "Adresse" : "العنوان", v: "Fevziçakmak Mah. 10560 Sk. No: 5, Karatay / Konya" },
                { k: "Vergi Dairesi", v: "Meram · 6191187066" },
                { k: "MERSİS", v: "0619118706600001" },
                { k: "Sicil No", v: "64584" },
                { k: "NCAGE", v: "TL832" },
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
