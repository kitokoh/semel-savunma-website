import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, useCompany } from "@/i18n/I18nProvider";
import { PageHero, Spinner } from "@/components/ui-kit";
import { COMPANY } from "@/content/legal";
import { play } from "@/lib/sound";
import { cn } from "@/lib/utils";

/**
 * Article du blog.
 *
 * Le corps est du Markdown restreint rendu par le serveur (`blog.bySlug` →
 * `html`) : le même convertisseur sert au HTML pré-rendu pour les moteurs de
 * recherche, donc ce que le visiteur lit et ce qu'indexe Google sont identiques.
 *
 * Ce que la page apporte au lecteur :
 *   • sommaire automatique construit à partir des `##` du texte ;
 *   • barre de progression de lecture (le visiteur sait où il en est) ;
 *   • partage natif quand le navigateur le propose, sinon copie du lien ;
 *   • un retour sonore discret à la copie et au partage — si les sons sont
 *     activés dans le pied de page.
 */
export default function BlogPost() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const { t, locale } = useI18n();
  const { read } = useCompany();
  const phone = read("contact.phone", COMPANY.phone).replace(/\s/g, "");
  const query = trpc.blog.bySlug.useQuery({ slug, locale });
  const view = trpc.blog.view.useMutation();
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState(0);
  const articleRef = useRef<HTMLDivElement>(null);

  // Une vue par article et par session : recharger la page ne gonfle pas le
  // compteur, et un article inexistant ne l'incrémente pas.
  useEffect(() => {
    if (!query.data?.post) return;
    const key = `mes.blog.viewed.${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* mode privé : on compte quand même une fois */
    }
    view.mutate({ slug });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data?.post?.id]);

  // Progression de lecture, calculée au défilement (passif, sans layout thrash).
  useEffect(() => {
    const onScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const start = el.offsetTop;
      const total = el.offsetHeight - window.innerHeight;
      const value = total > 0 ? Math.min(1, Math.max(0, (window.scrollY - start) / total)) : 0;
      setProgress(value);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [query.data?.post?.id]);

  const post = query.data?.post;
  const html = query.data?.html ?? "";

  /** Sommaire : les titres de niveau 2 du corps, avec des ancres stables. */
  const toc = useMemo(() => {
    const out: { id: string; text: string }[] = [];
    const re = /<h2>(.*?)<\/h2>/g;
    let m: RegExpExecArray | null;
    let i = 0;
    while ((m = re.exec(html))) {
      out.push({ id: `s${++i}`, text: m[1].replace(/<[^>]+>/g, "") });
    }
    return out;
  }, [html]);

  // Ancres posées sur les h2 rendus, pour que le sommaire fonctionne.
  const htmlWithAnchors = useMemo(() => {
    let i = 0;
    return html.replace(/<h2>/g, () => `<h2 id="s${++i}" class="scroll-mt-28">`);
  }, [html]);

  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  const shareText = post?.title ?? "";

  async function onShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: shareText, url: shareUrl });
        play("ok");
        return;
      } catch {
        /* l'utilisateur a annulé : on propose la copie */
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      play("ok");
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      play("error");
    }
  }

  const dateOf = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString(`${locale}-${locale.toUpperCase()}`, { year: "numeric", month: "long", day: "numeric" })
      : "";

  if (query.isLoading) {
    return (
      <div className="wrap py-24">
        <Spinner label={t("blog.title")} />
      </div>
    );
  }

  if (!post) {
    return (
      <>
        <PageHero crumb={t("blog.title")} title={t("blog.noPosts")} />
        <div className="wrap py-16 text-center">
          <Link href="/blog" className="btn btn--dark">
            {t("blog.backToList")}
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Barre de progression : 2 px, sous l'en-tête collant. */}
      <div className="sticky top-[5rem] z-30 h-[2px] w-full bg-transparent" aria-hidden="true">
        <div className="h-full bg-brand transition-[width] duration-150" style={{ width: `${progress * 100}%` }} />
      </div>

      <PageHero
        crumb={t("blog.title")}
        title={post.title}
        sub={post.excerpt}
        image={post.coverUrl ?? "/images/warehouse.jpg"}
      />

      <div className="wrap grid gap-10 py-10 md:py-14 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <article ref={articleRef} className="min-w-0">
          {/* Bandeau auteur + métadonnées. */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-paper">
                <img src="/images/logo-semel-mark.png" alt="" className="h-6 w-6" />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-ink">{post.authorName}</p>
                <p className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">{t("blog.authorRole")}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">
              {post.category && <span className="border border-hairline px-2 py-1 text-brand">{post.category.name}</span>}
              <time dateTime={post.publishedAt ?? undefined}>
                {t("blog.publishedOn")} {dateOf(post.publishedAt)}
              </time>
              <span>
                {post.readingMinutes} {t("blog.readMin")}
              </span>
            </div>
          </div>

          {post.servedLocale !== locale && (
            <p className="mb-6 border-s-2 border-brand bg-paper-2/60 px-4 py-3 text-sm text-muted-foreground">
              {t("blog.translatedFrom").replace("{lang}", t(`langName.${post.servedLocale}`))}
            </p>
          )}

          {/* Corps de l'article : HTML produit par le convertisseur du serveur. */}
          <div className="prose-semel" dangerouslySetInnerHTML={{ __html: htmlWithAnchors }} />

          {/* Étiquettes + partage. */}
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
            <ul className="flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    href={`/blog?etiquette=${encodeURIComponent(tag)}`}
                    className="inline-flex items-center gap-1 border border-hairline px-2 py-1 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground transition hover:border-brand hover:text-brand"
                  >
                    #{tag}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onShare} className="btn btn--ghost btn--sm">
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M12 3v12M8 7l4-4 4 4M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
                </svg>
                {copied ? t("blog.shareCopied") : t("blog.share")}
              </button>
              <a
                className="btn btn--ghost btn--sm"
                href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("blog.shareWhatsapp")}
                onClick={() => play("tap")}
              >
                WhatsApp
              </a>
              <a
                className="btn btn--ghost btn--sm"
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("blog.shareLinkedin")}
                onClick={() => play("tap")}
              >
                LinkedIn
              </a>
            </div>
          </div>

          {/* Article précédent / suivant. */}
          <nav className="mt-8 grid gap-3 sm:grid-cols-2" aria-label={t("blog.related")}>
            {query.data?.newer && (
              <Link href={`/blog/${query.data.newer.slug}`} className="group border border-hairline p-4 transition hover:border-ink/30">
                <span className="font-mono text-[0.5625rem] uppercase tracking-[0.14em] text-muted-foreground">← {t("blog.newer")}</span>
                <p className="mt-1 text-sm font-semibold text-ink group-hover:text-brand-navy">{query.data.newer.title}</p>
              </Link>
            )}
            {query.data?.older && (
              <Link href={`/blog/${query.data.older.slug}`} className="group border border-hairline p-4 text-end transition hover:border-ink/30">
                <span className="font-mono text-[0.5625rem] uppercase tracking-[0.14em] text-muted-foreground">{t("blog.older")} →</span>
                <p className="mt-1 text-sm font-semibold text-ink group-hover:text-brand-navy">{query.data.older.title}</p>
              </Link>
            )}
          </nav>

          {/* Appel à l'action commercial, sobre et utile. */}
          <div className="mt-10 border border-hairline bg-ink p-6 text-paper md:p-8">
            <p className="eyebrow text-brand-soft">{t("nav.quote")}</p>
            <h2 className="display-sm mt-2 text-paper">{t("blog.ctaTitle")}</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-paper/70">{t("blog.ctaBody")}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/iletisim" className="btn btn--primary">
                {t("blog.ctaButton")}
              </Link>
              <a href={`https://wa.me/${phone.replace("+", "")}`} target="_blank" rel="noopener noreferrer" className="btn btn--ghost text-paper">
                WhatsApp
              </a>
            </div>
          </div>

          <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{t("blog.footerNote")}</p>
        </article>

        {/* Colonne latérale : sommaire + articles liés. */}
        <aside className="space-y-8 lg:sticky lg:top-28 lg:self-start">
          {toc.length > 1 && (
            <nav aria-label={t("blog.toc")} className="border-s border-hairline ps-4">
              <p className="mb-2 font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-muted-foreground">{t("blog.toc")}</p>
              <ol className="space-y-1.5 text-sm">
                {toc.map((item) => (
                  <li key={item.id}>
                    <a href={`#${item.id}`} className="block text-muted-foreground transition hover:text-brand" onClick={() => play("tap")}>
                      {item.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          {(query.data?.related.length ?? 0) > 0 && (
            <div>
              <p className="mb-3 font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-muted-foreground">{t("blog.related")}</p>
              <ul className="space-y-3">
                {query.data?.related.map((r) => (
                  <li key={r.id}>
                    <Link href={`/blog/${r.slug}`} className="group flex gap-3">
                      <span className="h-14 w-16 shrink-0 overflow-hidden bg-paper-2">
                        {r.coverUrl ? (
                          <img src={r.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <span className="grid h-full place-items-center bg-ink">
                            <img src="/images/logo-semel-mark.png" alt="" className="h-5 w-5 opacity-70" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[0.8125rem] font-semibold leading-snug text-ink group-hover:text-brand-navy">{r.title}</span>
                        <span className="mt-1 block font-mono text-[0.5625rem] uppercase tracking-[0.1em] text-muted-foreground">
                          {r.readingMinutes} {t("blog.readMin")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <Link href="/blog" className={cn("btn btn--ghost btn--sm w-full")}>
            ← {t("blog.backToList")}
          </Link>
        </aside>
      </div>
    </>
  );
}
