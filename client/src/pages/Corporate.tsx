import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero, Reveal, SectionHead } from "@/components/ui-kit";

const TIMELINE = [
  { year: "2005", key: "corpx.timeline1" },
  { year: "2011", key: "corpx.timeline2" },
  { year: "2016", key: "corpx.timeline3" },
  { year: "2020", key: "corpx.timeline4" },
  { year: "2024", key: "corpx.timeline5" },
];

const VALUES = [
  { title: "corpx.value1-title", body: "corpx.value1-body" },
  { title: "corpx.value2-title", body: "corpx.value2-body" },
  { title: "corpx.value3-title", body: "corpx.value3-body" },
  { title: "corpx.value4-title", body: "corpx.value4-body" },
];

export default function Corporate() {
  const { t } = useI18n();
  /** Toutes les chaînes de cette page sont des clés éditables depuis l'admin. */
  const L = (key: string) => t(key);


  return (
    <main>
      <PageHero
        crumb={t("nav.company")}
        title={
          <>
            {L("corpx.un-industriel")}
            <br />
            {L("corpx.pas-un-interm-diaire")}
          </>
        }
        sub={
          L("corpx.depuis-2005-semel-savunma-usine-et-assem")
        }
        image="/images/welding.jpg"
      />

      <section className="border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={L("corpx.01-histoire")}
              title={
                <>
                  {L("corpx.vingt-ans")}
                  <br />
                  {L("corpx.d-atelier")}
                </>
              }
              lead={
                L("corpx.l-entreprise-est-n-e-d-un-atelier-d-usin")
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
                    <p className="text-sm leading-relaxed text-muted-foreground">{L(e.key)}</p>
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
              eyebrow={L("corpx.02-valeurs")}
              title={
                <>
                  {L("corpx.quatre-r-gles")}
                  <br />
                  {L("corpx.non-n-gociables")}
                </>
              }
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 sm:grid-cols-2">
            {VALUES.map((v, i) => (
              <Reveal key={i} delay={i * 60}>
                <div className="h-full bg-ink p-6 md:p-8">
                  <span className="font-mono text-[0.625rem] text-brass">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-3 font-display text-xl font-semibold text-paper">{L(v.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/60">{L(v.body)}</p>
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
              eyebrow={L("corpx.03-organisation")}
              title={
                <>
                  {L("corpx.une-quipe")}
                  <br />
                  {L("corpx.un-seul-b-timent")}
                </>
              }
              lead={
                L("corpx.bureau-d-tudes-usinage-traitement-de-sur")
              }
            />
          </Reveal>

          <div className="grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: "120+", key: "corpx.stat1" },
              { n: "18 000 m²", key: "corpx.stat2" },
              { n: "6", key: "corpx.stat3" },
              { n: "99,2 %", key: "corpx.stat4" },
            ].map((s) => (
              <div key={s.n} className="bg-white px-5 py-6">
                <b className="block font-display text-2xl font-semibold text-ink">{s.n}</b>
                <span className="mt-1 block text-[0.6875rem] leading-snug text-muted-foreground">{L(s.key)}</span>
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
