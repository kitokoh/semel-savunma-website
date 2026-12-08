import { Link } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import { PageHero, Reveal } from "@/components/ui-kit";
import { COMPANY } from "@/content/legal";

/**
 * Pages institutionnelles reprises du site d'origine :
 * /arge, /uretim, /tedarik, /sertifikalar, /referanslar.
 *
 * Le contenu éditorial est dans `institutional.ts` ; ce fichier ne gère que
 * la mise en page, commune aux cinq pages.
 */
export type InstSection = {
  eyebrow: string;
  title: string;
  body?: string;
  items?: { title: string; text: string }[];
  /** Liste de capacités affichée en bandeau. */
  chips?: string[];
};

export type InstPage = {
  slug: string;
  crumb: string;
  title: string;
  sub: string;
  sections: InstSection[];
  /** Documents et logos publiés par la société (repris du site d'origine). */
  gallery?: { src: string; caption: string }[];
  galleryTitle?: string;
  galleryNote?: string;
  cta: { title: string; body: string };
};

export default function Institutional({ page }: { page: InstPage }) {
  const { t } = useI18n();

  return (
    <main>
      <PageHero crumb={page.crumb} title={page.title} sub={page.sub} image="/images/components.jpg" />

      {page.sections.map((s, i) => (
        <section key={i} className={i % 2 === 1 ? "bg-paper-2 py-14 md:py-20" : "py-14 md:py-20"}>
          <div className="wrap">
            <p className="eyebrow mb-3">{s.eyebrow}</p>
            <h2 className="display max-w-3xl text-ink">{s.title}</h2>
            {s.body && <p className="mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{s.body}</p>}

            {s.chips && (
              <div className="mt-8 flex flex-wrap gap-2">
                {s.chips.map((c) => (
                  <span
                    key={c}
                    className="border border-hairline bg-white px-3 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}

            {s.items && (
              <div className="mt-10 grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
                {s.items.map((it, j) => (
                  <Reveal key={it.title} delay={Math.min(j, 6) * 40}>
                    <div className="h-full bg-white p-6">
                      <span className="font-mono text-[0.625rem] tracking-[0.12em] text-brand">
                        {String(j + 1).padStart(2, "0")}
                      </span>
                      <h3 className="mt-2 font-display text-lg font-semibold leading-tight text-ink">{it.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{it.text}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>
      ))}

      {page.gallery && page.gallery.length > 0 && (
        <section className="border-b border-hairline py-14 md:py-20">
          <div className="wrap">
            {page.galleryTitle && <h2 className="display mb-2 text-ink">{page.galleryTitle}</h2>}
            {page.galleryNote && (
              <p className="mb-8 max-w-2xl text-sm leading-relaxed text-muted-foreground">{page.galleryNote}</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {page.gallery.map((g, i) => (
                <Reveal key={g.src} delay={Math.min(i, 6) * 40}>
                  <figure className="group border border-hairline bg-white">
                    <img
                      src={g.src}
                      alt={g.caption}
                      loading="lazy"
                      className="aspect-[3/4] w-full bg-paper-2 object-contain p-2"
                    />
                    <figcaption className="border-t border-hairline px-3 py-2 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-muted-foreground">
                      {g.caption}
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="relative overflow-hidden bg-ink text-paper">
        <img
          src="/images/components.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/50" />
        <div className="wrap relative grid gap-8 py-14 md:grid-cols-[1.3fr_1fr] md:items-center">
          <div>
            <p className="eyebrow mb-3">{t("inst.ctaEyebrow")}</p>
            <h2 className="display text-paper">{page.cta.title}</h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-paper/65">{page.cta.body}</p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link href="/iletisim" className="btn btn--primary">
              {t("inst.ctaContact")} <span className="arw">→</span>
            </Link>
            <a href={`mailto:${COMPANY.email}`} className="btn btn--ghost text-paper" dir="ltr">
              {COMPANY.email}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
