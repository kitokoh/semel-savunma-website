import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { Reveal, SectionHead } from "@/components/ui-kit";
import { VehicleExplorer, useVehicleDisplay } from "@/components/VehicleExplorer";
import { VEHICLES, heroLayout } from "@shared/vehicle-display";
import { ProductVisual } from "@/components/ProductVisual";
import { cn } from "@/lib/utils";

const PLATFORMS = [
  { name: "M113", tag: "plat.tracked" as const, sub: "M113 A1 / A2 / A3 · M577 · M901", img: "/images/hero-m113.jpg" },
  { name: "M60 / M48", tag: "plat.mbt" as const, sub: "M60 · M48A5 · MOLF", img: "/images/tank.jpg" },
  { name: "M88", tag: "plat.recovery" as const, sub: "M88A1 / M88A2", img: "/images/recovery-m88.jpg" },
  { name: "HMMWV", tag: "plat.light" as const, sub: "HMMWV / HUMVEE · M1117", img: "/images/hmmwv.jpg" },
  { name: "M939 / 5-TON", tag: "plat.tactical" as const, sub: "M939 · M923 · M925 · M911", img: "/images/truck-m939.jpg" },
  { name: "M109 / M110", tag: "plat.engineer" as const, sub: "M109 A1/A2 · M110 A1/A2 · M198", img: "/images/apc.jpg" },
];

export default function Home() {
  const { t, locale } = useI18n();
  // Le visiteur qui arrive par l'accueil cherche d'abord son véhicule : choisir
  // une plateforme filtre les références mises en avant, au lieu de le renvoyer
  // vers le catalogue entier. Le catalogue reste la destination complète.
  const [platform, setPlatform] = useState<string | null>(null);
  const { config, slots, tiles, enabled, labels, featured: heroModel } = useVehicleDisplay();
  // Même décision que l'aperçu de l'écran d'administration : 3D seule remplace
  // le premier Hero, Classique restitue la bannière d'origine, et chaque tuile
  // de plateforme garde son propre choix.
  const hero = heroLayout(config, slots);
  const [showDiagram, setShowDiagram] = useState(false);
  const heroSwitch = useRef<HTMLButtonElement>(null);
  const switching = useRef(false);
  function switchHero(open: boolean) {
    switching.current = true;
    setShowDiagram(open);
  }
  useEffect(() => {
    if (!switching.current) return;
    switching.current = false;
    heroSwitch.current?.focus({ preventScroll: true });
  }, [showDiagram]);
  const model = VEHICLES.find(v => v.name === platform);
  const interactive = enabled.find(v => v.name === platform);
  const products = trpc.products.paged.useQuery({
    categorySlug: model?.slug ?? null, page: 1, pageSize: 3,
  }, { staleTime: 60_000 });
  const featured = products.data?.items ?? [];
  // Le catalogue porte le nom de plateforme en turc ; les rameaux le portent
  // dans les cinq langues. On rapproche les deux pour afficher le nom traduit.
  const categories = trpc.products.categories.useQuery();
  const platformLabels = useMemo(() => {
    const byName = new Map<string, string>();
    for (const c of categories.data ?? []) {
      const label = pickLocalized(c, "name", locale);
      for (const raw of [c.nameTr, c.nameFr, c.nameEn, c.nameAr, c.nameRu, c.nameUk]) {
        if (raw && !byName.has(raw)) byName.set(raw, label);
      }
    }
    return byName;
  }, [categories.data, locale]);
  const platformLabel = (value: string | null | undefined) => (value ? platformLabels.get(value) ?? value : "");
  const subscribe = trpc.newsletter.subscribe.useMutation();
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState<"idle" | "ok" | "already" | "error">("idle");
  const [heroAnimationPaused, setHeroAnimationPaused] = useState(false);

  return (
    <main>
      {/* ── HERO ── */}
      {(hero.explorer && (config.mode === "interactive" || showDiagram)) ?
        <VehicleExplorer key={heroModel.id} hero vehicle={heroModel} switchRef={heroSwitch} onClose={hero.switchButton?()=>switchHero(false):undefined}/> :
      <section className={cn("hero-stage relative isolate overflow-hidden border-b border-ink/10 bg-ink text-paper", heroAnimationPaused && "hero-stage--paused")}>
        <div className="absolute inset-0" aria-hidden="true">
          {/* Média propre à l'emplacement « production » : il remplace les visuels d'origine quand il est choisi. */}
          {hero.media ? (
            hero.media.kind === "video" ? (
              <video src={hero.media.url} poster={hero.media.poster} muted loop autoPlay playsInline className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <img src={hero.media.url} alt={hero.media.alt ?? ""} fetchPriority="high" decoding="async" className="hero-stage__frame hero-stage__frame--primary" />
            )
          ) : (
            <img src="/images/slider.jpg" alt="" fetchPriority="high" decoding="async" className="hero-stage__frame hero-stage__frame--primary" />
          )}
          <img src="/images/hero-m113.jpg" alt="" decoding="async" className="hero-stage__frame hero-stage__frame--secondary" />
          <img src="/images/hero-vehicle.jpg" alt="" decoding="async" className="hero-stage__frame hero-stage__frame--tertiary" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/55 to-ink/10" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/65 via-transparent to-ink/10" />
          <div className="hero-stage__grid absolute inset-0 opacity-[0.13]" />
        </div>
        <div className="wrap relative z-10 flex min-h-[clamp(36rem,78svh,49rem)] flex-col justify-center py-14 pb-36 md:py-20 md:pb-40">
          <div className="max-w-3xl">
            <p className="hero-rise hero-rise--one eyebrow mb-6 inline-flex items-center gap-3 text-paper/85">
              <span className="relative flex h-2.5 w-2.5 items-center justify-center rounded-full bg-brand-soft"><span className="absolute h-full w-full animate-ping rounded-full bg-brand-soft/60" /><span className="relative h-1.5 w-1.5 rounded-full bg-white" /></span>
              {t("hero.kicker")}
            </p>
            <h1 className="hero-rise hero-rise--two display max-w-4xl text-balance text-paper md:text-[clamp(4rem,7vw,6.75rem)] md:leading-[0.9]">
              {t("hero.title1")}
              <br />
              {t("hero.title2")} <em className="not-italic text-brand-soft">{t("hero.titleEm")}</em>
            </h1>
            <p className="hero-rise hero-rise--three mt-6 max-w-xl text-base leading-relaxed text-paper/80 md:mt-7 md:text-[1.0625rem]">{t("hero.sub")}</p>
            <div className="hero-rise hero-rise--four mt-8 flex flex-col flex-wrap gap-3 sm:flex-row md:mt-10">
              {hero.switchButton && <button type="button" data-open-hero ref={heroSwitch} onClick={()=>switchHero(true)}
                className="btn btn--primary">{labels[0]} · {heroModel.name} +</button>}
              <Link href="/urunler" className="btn btn--primary">
                {t("hero.cta1")} <span className="arw">→</span>
              </Link>
              <Link href="/kabiliyetler" className="btn btn--ghost text-paper">
                {t("hero.cta2")} <span className="arw">→</span>
              </Link>
            </div>
            <div className="hero-rise hero-rise--four mt-8 flex items-center gap-3 border-s-2 border-brand-red ps-3 text-sm text-paper/70 md:mt-10">
              <span className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-paper/60">NCAGE</span>
              <span className="font-semibold text-paper">TN127</span>
              <span className="h-1 w-1 rounded-full bg-brand-red" aria-hidden="true" />
              <span>{t("topbar.location")}</span>
            </div>
          </div>
        </div>

        <button type="button" onClick={() => setHeroAnimationPaused((paused) => !paused)} aria-pressed={heroAnimationPaused} aria-label={t(heroAnimationPaused ? "hero.motionPlay" : "hero.motionPause")} className="absolute end-6 top-6 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/35 bg-ink/35 text-white backdrop-blur transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:end-10 md:top-8">
          {heroAnimationPaused ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zm6 0h4v14h-4z" /></svg>
          )}
        </button>

        <div className="relative z-10 border-t border-white/20 bg-ink/55 backdrop-blur-md">
          <div className="wrap grid grid-cols-2 divide-x divide-y divide-white/15 md:grid-cols-4 md:divide-y-0">
            {[
              { v: "2014", l: "hero.stat1" as const },
              { v: "12+", l: "hero.stat2" as const },
              { v: "20", l: "hero.stat3" as const },
              { v: "ISO", l: "hero.stat4" as const },
            ].map((s) => (
              <div key={s.l} className="px-4 py-5 first:ps-0 even:pe-0 md:px-6 md:py-6 md:first:ps-6">
                <b className="block font-display text-3xl font-semibold tracking-tight text-paper md:text-4xl">{s.v}</b>
                <span className="mt-1.5 block max-w-[12rem] text-[0.625rem] leading-snug uppercase tracking-[0.1em] text-paper/60 md:text-[0.6875rem]">{t(s.l)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>}

      {hero.stacked && (
        <div id="vehicle-focus" className="scroll-mt-24 border-b border-hairline">
          <VehicleExplorer key={heroModel.id} vehicle={heroModel}/>
        </div>
      )}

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
              <figure className="group relative overflow-hidden bg-ink">
                <img
                  src="/images/cnc-lathe.jpg"
                  alt=""
                  className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  loading="lazy"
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
                    <li key={i} className="group py-4">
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

      {/* ── CAPABILITIES ── */}
      <section className="border-y border-hairline bg-paper-2 py-16 md:py-24">
        <div className="wrap">
          <Reveal>
            <SectionHead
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

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Reveal key={i} delay={i * 70}>
                <article className="group flex h-full flex-col bg-white transition-shadow duration-300 hover:shadow-[0_18px_45px_-28px_rgba(13,17,23,0.45)]">
                  <div className="relative aspect-[16/9] overflow-hidden bg-ink">
                    <img
                      src={["/images/cnc-lathe.jpg", "/images/warehouse.jpg", "/images/metrology.jpg", "/images/components.jpg"][i - 1]}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover opacity-90 transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/75 via-transparent to-ink/10" />
                    <span className="absolute start-4 top-4 border border-white/35 bg-ink/40 px-2.5 py-1.5 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-white backdrop-blur-sm">
                      {t(`cap.${i}num` as "cap.1num")}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-6 md:p-7">
                    <h3 className="display-sm text-ink">{t(`cap.${i}title` as "cap.1title")}</h3>
                    <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                      {t(`cap.${i}body` as "cap.1body")}
                    </p>
                    <Link
                      href={`/kabiliyetler#${["uretim", "tedarik", "arge", "yazilim"][i - 1]}`}
                      className="mt-6 inline-flex items-center gap-2 border-t border-hairline pt-4 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-brand-navy transition-colors hover:text-brand"
                    >
                      {t(`cap.${i}link` as "cap.1link")} <span className="arw">→</span>
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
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
            {PLATFORMS.map((p, i) => {
              // Chaque tuile suit son propre emplacement : `showcase` décide du
              // véhicule interactif, `media` remplace le visuel par défaut.
              const tile = tiles.find((entry) => entry.name === p.name);
              const tileShowcase = tile?.showcase ?? false;
              const tileMedia = tile?.media ?? null;
              return (
              <Reveal key={p.name} delay={i * 50}>
                <button
                  type="button"
                  onClick={() => {
                    setPlatform(platform === p.name ? null : p.name);
                    if (platform !== p.name && tileShowcase) {
                      requestAnimationFrame(()=>document.getElementById("vehicle-explorer")?.scrollIntoView({block:"start"}));
                      return;
                    }
                    window.dispatchEvent(new CustomEvent("semel:platform-transition", { detail: { platform: p.name, image: p.img } }));
                    // Le résultat du filtre est plus bas dans la page : on y va.
                    document.getElementById("vitrine")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  aria-pressed={platform === p.name}
                  className={cn(
                    "group relative flex h-full min-h-[13rem] w-full flex-col justify-end overflow-hidden bg-ink p-6 text-start",
                    platform === p.name && "ring-2 ring-brand ring-inset",
                  )}
                >
                  {tileMedia && tileMedia.kind === "video" ? (
                    <video
                      src={tileMedia.url}
                      poster={tileMedia.poster}
                      muted
                      loop
                      autoPlay
                      playsInline
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full object-cover opacity-30 transition-all duration-700 group-hover:scale-105 group-hover:opacity-45"
                    />
                  ) : (
                    <img
                      src={tileMedia?.url ?? p.img}
                      alt={tileMedia?.alt ?? ""}
                      aria-hidden="true"
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover opacity-30 transition-all duration-700 group-hover:scale-105 group-hover:opacity-45"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/20" />
                  <div className="relative">
                    <span className="font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-brand">{t(p.tag)}</span>
                    <h3 className="mt-2 font-display text-3xl font-semibold text-paper">{p.name}</h3>
                    <p className="mt-1 text-xs text-paper/50">{p.sub}</p>
                  </div>
                  <span className="absolute end-5 top-5 text-lg text-paper/30 transition-colors group-hover:text-brand">
                    {tileShowcase && <span className="me-1 rounded bg-ink/85 px-2 py-1 text-xs text-cyan-200">{labels[0]}</span>}
                    {platform === p.name ? "✓" : "↗"}
                  </span>
                </button>
              </Reveal>
              );
            })}
          </div>

          {interactive && <div id="vehicle-explorer" className="mt-4 scroll-mt-24">
            <VehicleExplorer key={interactive.id} vehicle={interactive} onClose={()=>setPlatform(null)}/>
          </div>}
          <Reveal>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-paper/45">
                {platform ? `${t("feat.platform")} · ${platform}` : t("home.platFilterHint")}
              </p>
              {platform && (
                <button
                  type="button"
                  onClick={() => setPlatform(null)}
                  className="border border-paper/25 px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/70 hover:text-paper"
                >
                  {t("home.platAll")} ×
                </button>
              )}
              <Link
                href={model ? "/urunler?kategori=" + model.slug : "/urunler"}
                className="ms-auto font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand hover:text-brand-soft"
              >
                {t("feat.cta")} <span className="arw">→</span>
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── FEATURED PRODUCTS ── */}
      <section id="vitrine" className="scroll-mt-24 border-b border-hairline bg-paper-2 py-16 md:py-24">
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

            {products.isError && (
              <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                <span>{t("home.productsError")}</span>
                <button type="button" onClick={() => void products.refetch()} className="btn btn--ghost btn--sm text-ink">
                  {t("adm.retry")}
                </button>
              </div>
            )}

            {featured.map((p, i) => (
              <Reveal key={p.id} delay={i * 60} className="h-full">
                <article className="group flex h-full flex-col border border-hairline bg-white transition-shadow duration-300 hover:shadow-[0_18px_40px_-24px_rgba(13,17,23,0.45)]">
                  <div className="relative aspect-[16/10] overflow-hidden bg-paper-2">
                    <span className="pointer-events-none absolute start-3 top-3 z-10 bg-ink/85 px-2 py-1 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper">
                      {t(`cat.cat.${p.category}` as "cat.cat.mecanique")}
                    </span>
                    <ProductVisual
                      src={p.imageKey}
                      alt={pickLocalized(p, "name", locale)}
                      category={p.category}
                      code={p.stockCode ?? p.code}
                      photoPendingLabel={t("cat.photoPending")}
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="font-mono text-[0.625rem] tracking-[0.08em] text-brand" dir="ltr">
                      NSN {p.nsn ?? "—"}
                    </p>
                    <h3 className="mt-2 font-display text-lg font-semibold leading-tight text-ink">
                      {pickLocalized(p, "name", locale)}
                    </h3>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-muted-foreground">
                      {t("feat.platform")} <b className="text-ink">{platformLabel(p.platform)}</b>
                      <br />
                      {t("feat.material")} <b className="text-ink">{p.material ?? "—"}</b>
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3">
                  <Link
                    href={`/urun/${encodeURIComponent(p.stockCode ?? p.code)}`}
                    className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink hover:text-brand"
                  >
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
                  <span className="font-display text-4xl font-semibold text-brand/40">{String(i).padStart(2, "0")}</span>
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
                  <span className="font-mono text-[0.625rem] text-brand">{String(i).padStart(2, "0")}</span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">{t(`ref.${i}t` as "ref.1t")}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{t(`ref.${i}b` as "ref.1b")}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          {/* Bandeau certifications du site d'origine : les 11 documents publiés
              (BELCERT) et le code d'établissement OTAN. Les libellés sont ceux
              imprimés sur les certificats — aucun n'est inventé. */}
          <Reveal>
            <div className="mt-10 grid grid-cols-2 gap-px border border-hairline bg-hairline md:grid-cols-4">
              {[
                { b: "ISO 9001", s: "2015" },
                { b: "ISO 14001", s: "2015" },
                { b: "ISO 45001", s: "2018" },
                { b: "NCAGE", s: "TN127 · NSPA" },
              ].map((c) => (
                <div key={c.b} className="bg-white px-4 py-5">
                  <b className="block font-display text-lg font-semibold text-ink">{c.b}</b>
                  <span className="mt-1 block font-mono text-[0.6875rem] leading-snug text-muted-foreground">{c.s}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── ÖNE ÇIKAN KATEGORİLER (site d'origine) ── */}
      <section className="border-b border-hairline bg-paper-2 py-16 md:py-20">
        <div className="wrap">
          <Reveal>
            <SectionHead
              eyebrow={t("home.catEyebrow")}
              title={t("home.catTitle")}
              lead={t("home.catLead")}
            />
          </Reveal>
          <div className="mt-8 grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
            {[
              { slug: "m-1117-serisi", label: "M-1117 Serisi" },
              { slug: "m48a5-m60-molf", label: "M48A5 / M60 / MOLF" },
              { slug: "5-ton", label: "5-TON" },
              { slug: "abrams-m1a2", label: "ABRAMS M1A2" },
              { slug: "bradly-m2a2", label: "BRADLEY M2A2" },
              { slug: "m113-a1-a2-a3-m577-a2-m901", label: "M113 / M577 / M901" },
            ].map((c) => (
              <Link
                key={c.slug}
                href={`/urunler?kategori=${c.slug}`}
                className="group flex items-center justify-between bg-white px-5 py-4 transition-colors hover:bg-ink"
              >
                <span className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-ink group-hover:text-paper">
                  {c.label}
                </span>
                <span className="text-brand">→</span>
              </Link>
            ))}
          </div>
          <div className="mt-6">
            <Link href="/urunler" className="btn btn--ghost btn--sm">
              {t("home.catAll")} <span className="arw">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── NEWSLETTER (site d'origine : Kampanyalardan Haberdar Olun) ── */}
      <section className="border-b border-hairline py-14">
        <div className="wrap grid gap-6 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <p className="eyebrow mb-2">{t("home.newsEyebrow")}</p>
            <h2 className="display-sm text-ink">{t("home.newsTitle")}</h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">{t("home.newsBody")}</p>
          </div>
          <div>
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault();
                subscribe.mutate(
                  { email: newsletterEmail, locale },
                  {
                    onSuccess: (res) => {
                      setNewsletterStatus(res.created ? "ok" : "already");
                      setNewsletterEmail("");
                    },
                    onError: () => setNewsletterStatus("error"),
                  },
                );
              }}
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => {
                  setNewsletterEmail(e.target.value);
                  setNewsletterStatus("idle");
                }}
                placeholder={t("home.newsPlaceholder")}
                aria-label={t("home.newsPlaceholder")}
                className="input flex-1"
              />
              <button type="submit" className="btn btn--dark" disabled={subscribe.isPending}>
                {t("home.newsCta")}
              </button>
            </form>
            <p
              className={cn(
                "mt-2 text-[0.6875rem] leading-snug",
                newsletterStatus === "error" ? "text-red-600" : "text-muted-foreground",
              )}
              role="status"
            >
              {newsletterStatus === "ok"
                ? t("home.newsOk")
                : newsletterStatus === "already"
                  ? t("home.newsAlready")
                  : newsletterStatus === "error"
                    ? t("home.newsError")
                    : t("home.newsNote")}
            </p>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <img src="/images/apc.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-20" />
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
