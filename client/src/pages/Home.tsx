import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { Reveal, SectionHead } from "@/components/ui-kit";

const PLATFORMS = [
  { name: "M113", tag: "plat.tracked" as const, sub: "M113 A1 / A2 / A3 · M577 · M901" },
  { name: "M60", tag: "plat.mbt" as const, sub: "M60 / M48A5 · tourelle MOLF" },
  { name: "M88", tag: "plat.recovery" as const, sub: "M88A1 / M88A2 Hercules" },
  { name: "HMMWV", tag: "plat.light" as const, sub: "HMMWV / HUMVEE · toutes séries" },
  { name: "M939", tag: "plat.tactical" as const, sub: "Camions 6×6 · M939 / M923 / M925" },
  { name: "M911", tag: "plat.engineer" as const, sub: "Tracteur lourd · remorques M747" },
];

export default function Home() {
  const { t, locale } = useI18n();
  const products = trpc.products.list.useQuery();
  const featured = (products.data ?? []).slice(0, 3);

  return (
    <main>
      {/* ── HERO ── */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <img
          src="/images/hero-vehicle.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/85 via-ink/70 to-ink" />

        <div className="wrap relative flex min-h-[clamp(30rem,72vh,44rem)] flex-col justify-center py-16">
          <p className="eyebrow mb-5">{t("hero.kicker")}</p>
          <h1 className="display-xl max-w-4xl text-paper">
            {t("hero.title1")}
            <br />
            {t("hero.title2")} <em className="not-italic text-brass">{t("hero.titleEm")}</em>
          </h1>
          <p className="mt-6 max-w-xl text-[0.9375rem] leading-relaxed text-paper/70">{t("hero.sub")}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/urunler" className="btn btn--primary">
              {t("hero.cta1")} <span className="arw">→</span>
            </Link>
            <Link href="/kabiliyetler" className="btn btn--ghost text-paper">
              {t("hero.cta2")} <span className="arw">→</span>
            </Link>
          </div>
        </div>

        <div className="relative border-t border-paper/12">
          <div className="wrap grid grid-cols-2 divide-paper/12 md:grid-cols-4 md:divide-x">
            {[
              { v: "20+", l: "hero.stat1" as const },
              { v: "1 400+", l: "hero.stat2" as const },
              { v: "48h", l: "hero.stat3" as const },
              { v: "ISO 9001", l: "hero.stat4" as const },
            ].map((s) => (
              <div key={s.l} className="px-1 py-6 md:px-6">
                <b className="block font-display text-3xl font-semibold text-paper md:text-4xl">{s.v}</b>
                <span className="mt-1 block text-[0.6875rem] uppercase tracking-[0.1em] text-paper/45">{t(s.l)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── POSITIONING ── */}
      <section className="border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("pos.eyebrow")}
              title={
                <>
                  {t("pos.title1")}
                  <br />
                  {t("pos.title2")}
                  <br />
                  {t("pos.title3")}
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
              <figure>
                <img src="/images/cnc-lathe.jpg" alt="" className="aspect-[16/10] w-full object-cover" loading="lazy" />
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
                      <b className="block text-[0.9375rem] font-semibold text-ink">
                        {t(`pos.diff${i}` as "pos.diff1")}
                      </b>
                      <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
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

      {/* ── CAPABILITIES ── */}
      <section className="bg-ink py-16 text-paper md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              light
              eyebrow={t("cap.eyebrow")}
              title={
                <>
                  {t("cap.title1")}
                  <br />
                  {t("cap.title2")}
                </>
              }
              lead={t("cap.lead")}
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Reveal key={i} delay={i * 70}>
                <article className="flex h-full flex-col bg-ink p-6 md:p-8">
                  <span className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-brass">
                    {t(`cap.${i}num` as "cap.1num")}
                  </span>
                  <h3 className="display-sm mt-4 text-paper">{t(`cap.${i}title` as "cap.1title")}</h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-paper/60">
                    {t(`cap.${i}body` as "cap.1body")}
                  </p>
                  <Link
                    href="/kabiliyetler"
                    className="mt-6 inline-flex items-center gap-2 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-brass hover:text-brass-soft"
                  >
                    {t(`cap.${i}link` as "cap.1link")} <span className="arw">→</span>
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <div className="mt-12 grid grid-cols-2 gap-px bg-paper/12 md:grid-cols-4">
              {[
                { v: "18 000 m²", l: "stats.area" as const },
                { v: "120+", l: "stats.people" as const },
                { v: "6", l: "stats.families" as const },
                { v: "99,2 %", l: "stats.fpy" as const },
              ].map((s) => (
                <div key={s.l} className="bg-ink px-4 py-6">
                  <b className="block font-display text-2xl font-semibold text-paper md:text-3xl">{s.v}</b>
                  <span className="mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-paper/40">{t(s.l)}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── PLATFORMS ── */}
      <section className="bg-ink pb-16 text-paper md:pb-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              light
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

          <div className="grid gap-px bg-paper/12 sm:grid-cols-2 lg:grid-cols-3">
            {PLATFORMS.map((p, i) => (
              <Reveal key={p.name} delay={i * 50}>
                <Link
                  href="/urunler"
                  className="group flex h-full items-start justify-between gap-4 bg-ink p-6 transition-colors hover:bg-steel"
                >
                  <div>
                    <span className="font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-brass">{t(p.tag)}</span>
                    <h3 className="mt-2 font-display text-3xl font-semibold text-paper">{p.name}</h3>
                    <p className="mt-1 text-xs text-paper/45">{p.sub}</p>
                  </div>
                  <span className="text-lg text-paper/30 transition-colors group-hover:text-brass">↗</span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURED PRODUCTS ── */}
      <section className="border-b border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("feat.eyebrow")}
              title={
                <>
                  {t("feat.title1")}
                  <br />
                  {t("feat.title2")}
                </>
              }
              lead={t("feat.lead")}
              action={
                <Link href="/urunler" className="btn btn--dark">
                  {t("feat.cta")} <span className="arw">→</span>
                </Link>
              }
            />
          </Reveal>

          <div className="grid gap-6 md:grid-cols-3">
            {products.isLoading &&
              [0, 1, 2].map((i) => <div key={i} className="h-80 animate-pulse border border-hairline bg-white/60" />)}

            {featured.map((p, i) => (
              <Reveal key={p.id} delay={i * 60}>
                <article className="group flex h-full flex-col border border-hairline bg-white">
                  <div className="relative aspect-[16/10] overflow-hidden bg-paper-2">
                    <span className="absolute start-3 top-3 z-10 bg-ink/85 px-2 py-1 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper">
                      {t(`cat.cat.${p.category}` as "cat.cat.hydraulique")}
                    </span>
                    {p.imageKey && (
                      <img
                        src={p.imageKey}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="font-mono text-[0.625rem] tracking-[0.08em] text-brass" dir="ltr">
                      NSN {p.nsn ?? "—"}
                    </p>
                    <h3 className="mt-2 font-display text-lg font-semibold leading-tight text-ink">
                      {pickLocalized(p, "name", locale)}
                    </h3>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-muted-foreground">
                      {t("feat.platform")} <b className="text-ink">{p.platform}</b>
                      <br />
                      {t("feat.material")} <b className="text-ink">{p.material ?? "—"}</b>
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3">
                      <Link href="/urunler" className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink hover:text-brass">
                        {t("feat.sheet")} <span className="arw">→</span>
                      </Link>
                      <span className="font-mono text-[0.625rem] text-muted-foreground" dir="ltr">
                        {p.code}
                      </span>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── PROCESS ── */}
      <section className="bg-ink py-16 text-paper md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
              light
              eyebrow={t("proc.eyebrow")}
              title={
                <>
                  {t("proc.title1")}
                  <br />
                  {t("proc.title2")}
                </>
              }
              lead={t("proc.lead")}
            />
          </Reveal>

          <div className="grid gap-px bg-paper/12 md:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Reveal key={i} delay={i * 60}>
                <div className="h-full bg-ink p-6">
                  <span className="font-display text-4xl font-semibold text-brass/40">{String(i).padStart(2, "0")}</span>
                  <h3 className="mt-3 font-display text-lg font-semibold text-paper">{t(`proc.${i}t` as "proc.1t")}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-paper/55">{t(`proc.${i}b` as "proc.1b")}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── REFERENCES ── */}
      <section className="border-b border-hairline py-16 md:py-24">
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

          <div className="grid gap-8 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <Reveal key={i} delay={i * 50}>
                <div className="flex gap-4 border-t border-hairline pt-4">
                  <span className="font-mono text-[0.625rem] text-brass">{String(i).padStart(2, "0")}</span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">{t(`ref.${i}t` as "ref.1t")}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`ref.${i}b` as "ref.1b")}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <div className="mt-10 grid grid-cols-2 gap-px border border-hairline bg-hairline md:grid-cols-4">
              {[
                { b: "ISO 9001", s: "2015 — Management de la qualité" },
                { b: "ISO 14001", s: "2015 — Management environnemental" },
                { b: "ISO 45001", s: "2018 — Santé & sécurité au travail" },
                { b: "AS9100", s: "En cours — Série aéronautique" },
              ].map((c) => (
                <div key={c.b} className="bg-white px-4 py-5">
                  <b className="block font-display text-lg font-semibold text-ink">{c.b}</b>
                  <span className="mt-1 block text-[0.6875rem] leading-snug text-muted-foreground">{c.s}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <img src="/images/warehouse.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-20" />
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
