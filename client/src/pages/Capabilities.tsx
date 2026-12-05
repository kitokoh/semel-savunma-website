import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero, Reveal, SectionHead } from "@/components/ui-kit";

const MACHINES = [
  { n: "capx.machine1-name", d: "capx.machine1-spec", tol: "± 0,01 mm" },
  { n: "capx.machine2-name", d: "capx.machine2-spec", tol: "± 0,015 mm" },
  { n: "capx.machine3-name", d: "capx.machine3-spec", tol: "± 0,05 mm" },
  { n: "capx.machine4-name", d: "capx.machine4-spec", tol: "± 0,005 mm" },
  { n: "capx.machine5-name", d: "capx.machine5-spec", tol: "± 0,008 mm" },
  { n: "capx.machine6-name", d: "capx.machine6-spec", tol: "—" },
];

export default function Capabilities() {
  const { t } = useI18n();
  /** Toutes les chaînes de cette page sont des clés éditables depuis l'admin. */
  const L = (key: string) => t(key);

  return (
    <main>
      <PageHero
        crumb={t("nav.capabilities")}
        title={
          <>
            {L("capx.ce-que-nous")}
            <br />
            {L("capx.savons-faire")}
          </>
        }
        sub={L("capx.usinage-r-tro-ing-nierie-hydraulique-et-")}
        image="/images/cnc-lathe.jpg"
      />

      {/* ── MACHINING ── */}
      <section id="usinage" className="border-b border-hairline py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={L("capx.01-fabrication")}
              title={
                <>
                  {L("capx.usinage")}
                  <br />
                  {L("capx.de-pr-cision")}
                </>
              }
              lead={L("capx.fabrication-sur-plan-ou-sur-chantillon-p")}
            />
          </Reveal>

          <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
            <Reveal>
              <div className="overflow-x-auto border border-hairline bg-white">
                <table className="dtable">
                  <thead>
                    <tr>
                      <th>{L("capx.moyen")}</th>
                      <th>{L("capx.capacit")}</th>
                      <th>{L("capx.tol-rance")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MACHINES.map((m) => (
                      <tr key={m.n}>
                        <td className="font-medium text-ink">{L(m.n)}</td>
                        <td className="text-muted-foreground">{L(m.d)}</td>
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
                {L("capx.atelier-d-usinage-konya")}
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
              eyebrow={L("capx.02-ing-nierie")}
              title={
                <>
                  {L("capx.r-tro-ing-nierie")}
                  <br />
                  {L("capx.r-d")}
                </>
              }
              lead={L("capx.beaucoup-de-pi-ces-de-plateformes-ancien")}
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 md:grid-cols-4">
            {[
              { n: "01", key: "capx.eng-step1" },
              { n: "02", key: "capx.eng-step2" },
              { n: "03", key: "capx.eng-step3" },
              { n: "04", key: "capx.eng-step4" },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 60}>
                <div className="h-full bg-ink p-6">
                  <span className="font-display text-3xl font-semibold text-brass/40">{s.n}</span>
                  <p className="mt-3 text-sm font-medium text-paper">{L(s.key)}</p>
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
              eyebrow={L("capx.03-hydraulique")}
              title={
                <>
                  {L("capx.circuits-sous")}
                  <br />
                  {L("capx.pression")}
                </>
              }
              lead={L("capx.v-rins-flexibles-raccords-et-kits-de-r-p")}
            />
          </Reveal>

          <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
            <Reveal>
              <img src="/images/hydraulic-assembly.jpg" alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
            </Reveal>
            <Reveal>
              <ul className="divide-y divide-hairline border-t border-hairline">
                {[
                  L("capx.v-rins-de-direction-et-de-levage-jusqu-3"),
                  L("capx.flexibles-tress-s-inox-me-ptfe"),
                  L("capx.kits-de-joints-nbr-ptfe-pour-remise-en-t"),
                  L("capx.essai-d-tanch-it-et-courbe-de-pression-f"),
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
              eyebrow={L("capx.04-qualit")}
              title={
                <>
                  {L("capx.contr-le")}
                  <br />
                  {L("capx.documentation")}
                </>
              }
              lead={L("capx.chaque-lot-est-contr-l-mesur-et-document")}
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
                  { b: "AS9100", s: L("capx.en-cours") },
                ].map((c) => (
                  <div key={c.b} className="bg-white px-4 py-5">
                    <b className="block font-display text-lg font-semibold text-ink">{c.b}</b>
                    <span className="mt-0.5 block text-[0.6875rem] text-muted-foreground">{c.s}</span>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                {L("capx.m-trologie-dimensionnelle-contr-le-mati-")}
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
