import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { Reveal, SectionHead } from "@/components/ui-kit";
import { VehicleExplorer, useVehicleDisplay } from "@/components/VehicleExplorer";
import { ProductVisual } from "@/components/ProductVisual";
import { cn } from "@/lib/utils";
import { heroLayout } from "@shared/vehicle-display";
import { HomeHero } from "@/components/home/HomeHero";
import { PLATFORM_CARDS, PlatformGrid, announcePlatform } from "@/components/home/HomePlatforms";

export default function Home() {
  const { t, locale } = useI18n();
  // Les cartes de plateformes ouvrent directement la catégorie du catalogue.
  // `interactive` ne sert plus qu'au panneau illustré du mode « stacked » :
  // une carte y choisit la plateforme, sans quitter l'accueil.
  const [interactive, setInteractive] = useState<string | null>(null);
  const { config, slots, tiles, enabled, labels, featured: heroModel } = useVehicleDisplay();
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
  const interactiveVehicle = enabled.find(v => v.name === interactive);
  const products = trpc.products.paged.useQuery({
    categorySlug: null, page: 1, pageSize: 3,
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
      {hero.replacesHero || (hero.switchButton && showDiagram) ? (
        <VehicleExplorer
          key={heroModel.id}
          hero
          vehicle={heroModel}
          switchRef={heroSwitch}
          onClose={hero.switchButton ? () => switchHero(false) : undefined}
        />
      ) : (
        <HomeHero
          media={hero.media}
          paused={heroAnimationPaused}
          onTogglePaused={() => setHeroAnimationPaused((paused) => !paused)}
          onOpenDiagram={hero.switchButton ? () => switchHero(true) : undefined}
          diagramLabel={`${labels[0]} · ${heroModel.name} +`}
          diagramRef={heroSwitch}
        />
      )}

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

          <PlatformGrid
            cards={PLATFORM_CARDS.map(card => {
              const media = tiles.find(tile => tile.name === card.name)?.media;
              return { ...card, media, img: media?.kind === "image" ? media.url : media?.poster || card.img };
            })}
            onSelect={(card) => {
              announcePlatform(card.name, card.img);
              // Mode « stacked » : la carte choisit aussi l'illustration à explorer.
              if (enabled.some((v) => v.name === card.name)) {
                setInteractive(card.name);
                requestAnimationFrame(() =>
                  document.getElementById("vehicle-explorer")?.scrollIntoView({ block: "start" }),
                );
              }
            }}
          />

          {interactiveVehicle && (
            <div id="vehicle-explorer" className="mt-4 scroll-mt-24">
              <VehicleExplorer key={interactiveVehicle.id} vehicle={interactiveVehicle} onClose={() => setInteractive(null)} />
            </div>
          )}

          <Reveal>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-paper/50">
                {t("home.platFilterHint")}
              </p>
              <Link
                href="/urunler"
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
