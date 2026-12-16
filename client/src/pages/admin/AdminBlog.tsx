import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALE_META, type Locale } from "@/i18n/dictionary";
import { MediaPicker } from "@/components/MediaPicker";
import { Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { play } from "@/lib/sound";
import { cn } from "@/lib/utils";

/**
 * Administration du blog.
 *
 * Trois partis pris :
 *   • une seule colonne d'édition par langue, choisie en onglets — on écrit un
 *     article entier dans une langue plutôt que six champs côte à côte ;
 *   • l'indicateur de couverture (pastilles TR/FR/EN/AR/RU/UK) dit d'un coup
 *     d'œil ce qui manque, et un champ vide retombe sur le turc côté public ;
 *   • l'aperçu Markdown est rendu par le serveur, donc identique au site.
 */

const LOCALES: Locale[] = ["tr", "fr", "en", "ar", "ru", "uk"];
const FIELDS = ["title", "excerpt", "body", "seoTitle", "seoDesc"] as const;
type Field = (typeof FIELDS)[number];

type Localized = Record<Locale, string>;

const emptyLocalized = (): Localized => ({ tr: "", fr: "", en: "", ar: "", ru: "", uk: "" });

type Draft = {
  id: string | null;
  slug: string;
  categoryId: string;
  coverUrl: string;
  authorName: string;
  tags: string;
  status: "draft" | "published";
  featured: boolean;
  title: Localized;
  excerpt: Localized;
  body: Localized;
  seoTitle: Localized;
  seoDesc: Localized;
};

const emptyDraft = (): Draft => ({
  id: null,
  slug: "",
  categoryId: "",
  coverUrl: "",
  authorName: "",
  tags: "",
  status: "draft",
  featured: false,
  title: emptyLocalized(),
  excerpt: emptyLocalized(),
  body: emptyLocalized(),
  seoTitle: emptyLocalized(),
  seoDesc: emptyLocalized(),
});

/** Slug lisible : translittération simple du turc, puis accents retirés. */
function slugify(input: string): string {
  const map: Record<string, string> = {
    ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u",
    â: "a", î: "i", û: "u", é: "e", è: "e", ê: "e", à: "a", ô: "o",
  };
  return input
    .toLowerCase()
    .replace(/[çğıİöşüâîûéèêàô]/g, (c) => map[c] ?? c)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export default function AdminBlog() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.blog.adminList.useQuery();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tab, setTab] = useState<Locale>("tr");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [previewOn, setPreviewOn] = useState(false);
  const [catForm, setCatForm] = useState({ open: false, slug: "", fr: "", tr: "" });

  const create = trpc.blog.create.useMutation();
  const update = trpc.blog.update.useMutation();
  const remove = trpc.blog.remove.useMutation();
  const setStatus = trpc.blog.setStatus.useMutation();
  const createCategory = trpc.blog.createCategory.useMutation();
  const deleteCategory = trpc.blog.deleteCategory.useMutation();

  const preview = trpc.blog.preview.useQuery(
    { markdown: draft?.body[tab] ?? "" },
    { enabled: previewOn && Boolean(draft?.body[tab]?.trim()) },
  );

  const posts = list.data?.posts ?? [];
  const categories = list.data?.categories ?? [];
  const stats = list.data?.stats;

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter !== "all" && p.status !== filter) return false;
      if (!term) return true;
      return `${p.title} ${p.slug} ${p.tags}`.toLowerCase().includes(term);
    });
  }, [posts, filter, search]);

  // Le slug suit le titre turc tant que l'admin n'y a pas touché à la main.
  useEffect(() => {
    if (!draft || slugTouched) return;
    const base = draft.title.tr.trim();
    if (!base) return;
    setDraft((d) => (d ? { ...d, slug: slugify(base) } : d));
  }, [draft?.title.tr, slugTouched]);

  const busy = create.isPending || update.isPending;

  function startNew() {
    setDraft(emptyDraft());
    setTab("tr");
    setSlugTouched(false);
    setMsg(null);
    setPreviewOn(false);
  }

  async function startEdit(id: string) {
    setMsg(null);
    setSlugTouched(true);
    setPreviewOn(false);
    const row = await utils.blog.adminGet.fetch({ id });
    setDraft({
      id: row.id,
      slug: row.slug,
      categoryId: row.categoryId ?? "",
      coverUrl: row.coverUrl ?? "",
      authorName: row.authorName ?? "",
      tags: row.tags ?? "",
      status: row.status === "published" ? "published" : "draft",
      featured: row.featured,
      title: { tr: row.titleTr ?? "", fr: row.titleFr ?? "", en: row.titleEn ?? "", ar: row.titleAr ?? "", ru: row.titleRu ?? "", uk: row.titleUk ?? "" },
      excerpt: { tr: row.excerptTr ?? "", fr: row.excerptFr ?? "", en: row.excerptEn ?? "", ar: row.excerptAr ?? "", ru: row.excerptRu ?? "", uk: row.excerptUk ?? "" },
      body: { tr: row.bodyTr ?? "", fr: row.bodyFr ?? "", en: row.bodyEn ?? "", ar: row.bodyAr ?? "", ru: row.bodyRu ?? "", uk: row.bodyUk ?? "" },
      seoTitle: { tr: row.seoTitleTr ?? "", fr: row.seoTitleFr ?? "", en: row.seoTitleEn ?? "", ar: row.seoTitleAr ?? "", ru: row.seoTitleRu ?? "", uk: row.seoTitleUk ?? "" },
      seoDesc: { tr: row.seoDescTr ?? "", fr: row.seoDescFr ?? "", en: row.seoDescEn ?? "", ar: row.seoDescAr ?? "", ru: row.seoDescRu ?? "", uk: row.seoDescUk ?? "" },
    });
  }

  async function save(nextStatus?: "draft" | "published") {
    if (!draft || busy) return;
    if (!draft.title.tr.trim()) {
      setMsg({ ok: false, text: t("blogAdmin.missingTr") });
      play("error");
      setTab("tr");
      return;
    }
    const hasBody = LOCALES.some((l) => draft.body[l].trim());
    if (nextStatus === "published" && !hasBody) {
      setMsg({ ok: false, text: t("blogAdmin.publishFirst") });
      play("error");
      return;
    }
    const payload = {
      slug: draft.slug.trim() || slugify(draft.title.tr) || "article",
      categoryId: draft.categoryId || null,
      coverUrl: draft.coverUrl.trim() || null,
      authorName: draft.authorName.trim() || undefined,
      tags: draft.tags.trim(),
      featured: draft.featured,
      status: nextStatus ?? draft.status,
      title: draft.title,
      excerpt: draft.excerpt,
      body: draft.body,
      seoTitle: draft.seoTitle,
      seoDesc: draft.seoDesc,
    };
    try {
      if (draft.id) {
        await update.mutateAsync({ id: draft.id, patch: payload });
        setMsg({ ok: true, text: t("blogAdmin.updated") });
      } else {
        const row = await create.mutateAsync(payload);
        setDraft((d) => (d ? { ...d, id: row.id, status: row.status === "published" ? "published" : "draft" } : d));
        setMsg({ ok: true, text: t("blogAdmin.created") });
      }
      if (nextStatus) setDraft((d) => (d ? { ...d, status: nextStatus } : d));
      play("ok");
      await list.refetch();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : t("adm.saveError") });
      play("error");
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm(t("blogAdmin.deleteConfirm"))) return;
    try {
      await remove.mutateAsync({ id });
      if (draft?.id === id) setDraft(null);
      setMsg({ ok: true, text: t("blogAdmin.deleted") });
      play("ok");
      await list.refetch();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : t("adm.saveError") });
      play("error");
    }
  }

  function toggleStatus(id: string, status: "draft" | "published") {
    setStatus.mutate(
      { id, status },
      {
        onSuccess: () => {
          play("toggle");
          list.refetch();
        },
        onError: () => play("error"),
      },
    );
  }

  const coverage = (p: (typeof posts)[number]) => LOCALES.filter((l) => p.coverage[l]);

  const setLocalized = (field: Field, locale: Locale, value: string) =>
    setDraft((d) => (d ? { ...d, [field]: { ...d[field], [locale]: value } } : d));

  // ── Écran d'édition ───────────────────────────────────────────────────────
  if (draft) {
    const coverageNow = LOCALES.filter((l) => draft.body[l].trim());
    return (
      <AdminShell>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <button type="button" onClick={() => setDraft(null)} className="mb-1 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-paper/40 transition hover:text-paper">
              ← {t("blogAdmin.title")}
            </button>
            <h2 className="font-display text-xl font-semibold text-paper">
              {draft.id ? t("blogAdmin.edit") : t("blogAdmin.new")}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-paper/45">
              {t("blogAdmin.coverage")} :
              {LOCALES.map((l) => (
                <span
                  key={l}
                  title={LOCALE_META[l].label}
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[0.5625rem] uppercase tracking-[0.08em]",
                    coverageNow.includes(l) ? "bg-emerald-500/15 text-emerald-300" : "bg-paper/10 text-paper/40",
                  )}
                >
                  {LOCALE_META[l].short}
                </span>
              ))}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {draft.id && draft.status === "published" && (
              <Link href={`/blog/${draft.slug}`} target="_blank" className="btn btn--ghost btn--sm text-paper">
                {t("blogAdmin.viewPublic")} ↗
              </Link>
            )}
            <button type="button" onClick={() => save()} disabled={busy} className="btn btn--ghost btn--sm text-paper disabled:opacity-40">
              {t("blogAdmin.save")}
            </button>
            {draft.status === "published" ? (
              <button type="button" onClick={() => save("draft")} disabled={busy} className="btn btn--ghost btn--sm text-paper disabled:opacity-40">
                {t("blogAdmin.unpublish")}
              </button>
            ) : (
              <button type="button" onClick={() => save("published")} disabled={busy} className="btn btn--primary btn--sm">
                {t("blogAdmin.publish")}
              </button>
            )}
          </div>
        </div>

        {msg && (
          <p
            className={cn(
              "mb-4 border px-3 py-2 text-sm",
              msg.ok ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200" : "border-destructive/40 bg-destructive/10 text-red-200",
            )}
          >
            {msg.text}
          </p>
        )}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          {/* Colonne principale : onglets de langue + champs */}
          <div className="border border-paper/15 bg-ink/40">
            <div className="flex flex-wrap gap-1 border-b border-paper/15 px-2 pt-2" role="tablist" aria-label={t("blogAdmin.language")}>
              {LOCALES.map((l) => {
                const filled = draft.body[l].trim() !== "";
                return (
                  <button
                    key={l}
                    type="button"
                    role="tab"
                    aria-selected={tab === l}
                    onClick={() => setTab(l)}
                    className={cn(
                      "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors",
                      tab === l ? "border-brand text-paper" : "border-transparent text-paper/50 hover:text-paper",
                    )}
                  >
                    {LOCALE_META[l].short}
                    <span className={cn("h-1.5 w-1.5 rounded-full", filled ? "bg-emerald-400" : "bg-paper/25")} aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 p-3">
              {!draft.body[tab].trim() && tab !== "tr" && (
                <div className="flex flex-wrap items-center justify-between gap-2 border border-paper/15 bg-ink/50 px-3 py-2">
                  <p className="text-[0.6875rem] text-paper/50">{t("blogAdmin.translateHint")}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft((d) =>
                        d
                          ? {
                              ...d,
                              title: { ...d.title, [tab]: d.title[tab] || d.title.tr },
                              excerpt: { ...d.excerpt, [tab]: d.excerpt[tab] || d.excerpt.tr },
                              body: { ...d.body, [tab]: d.body[tab] || d.body.tr },
                            }
                          : d,
                      );
                      play("tap");
                    }}
                    className="btn btn--ghost btn--sm text-paper"
                  >
                    {t("blogAdmin.copyFromTr")}
                  </button>
                </div>
              )}

              <div className="field">
                <label htmlFor="b-title" className="text-paper/50">
                  {t("blogAdmin.titleField")} · {LOCALE_META[tab].short}
                  {tab === "tr" && <span className="ms-1 text-brand">*</span>}
                </label>
                <input
                  id="b-title"
                  value={draft.title[tab]}
                  onChange={(e) => setLocalized("title", tab, e.target.value)}
                  dir={LOCALE_META[tab].dir}
                  maxLength={200}
                  className="input border-paper/25 bg-ink/50 text-paper"
                />
              </div>

              <div className="field">
                <label htmlFor="b-excerpt" className="text-paper/50">
                  {t("blogAdmin.excerptField")} · {LOCALE_META[tab].short}
                </label>
                <textarea
                  id="b-excerpt"
                  rows={2}
                  value={draft.excerpt[tab]}
                  onChange={(e) => setLocalized("excerpt", tab, e.target.value)}
                  dir={LOCALE_META[tab].dir}
                  maxLength={600}
                  className="input resize-y border-paper/25 bg-ink/50 text-paper"
                />
              </div>

              <div className="field">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="b-body" className="text-paper/50">
                    {t("blogAdmin.bodyField")} · {LOCALE_META[tab].short}
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[0.5625rem] text-paper/35">
                      {draft.body[tab].length} {t("blogAdmin.charCount")}
                    </span>
                    <button type="button" onClick={() => setPreviewOn((v) => !v)} className="font-mono text-[0.5625rem] uppercase tracking-[0.1em] text-brand hover:underline">
                      {t("blogAdmin.preview")}
                    </button>
                  </div>
                </div>
                {previewOn ? (
                  <div className="min-h-[16rem] border border-paper/25 bg-white p-4">
                    {preview.data?.html ? (
                      <div className="prose-semel" dir={LOCALE_META[tab].dir} dangerouslySetInnerHTML={{ __html: preview.data.html }} />
                    ) : (
                      <p className="text-sm text-muted-foreground">{t("blogAdmin.previewEmpty")}</p>
                    )}
                  </div>
                ) : (
                  <textarea
                    id="b-body"
                    rows={18}
                    value={draft.body[tab]}
                    onChange={(e) => setLocalized("body", tab, e.target.value)}
                    dir={LOCALE_META[tab].dir}
                    className="input resize-y border-paper/25 bg-ink/50 font-mono text-[0.8125rem] leading-relaxed text-paper"
                  />
                )}
                <p className="mt-1 font-mono text-[0.5625rem] leading-relaxed text-paper/35">{t("blogAdmin.bodyHint")}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="field">
                  <label htmlFor="b-seotitle" className="text-paper/50">
                    {t("blogAdmin.seoTitle")} · {LOCALE_META[tab].short}
                  </label>
                  <input
                    id="b-seotitle"
                    value={draft.seoTitle[tab]}
                    onChange={(e) => setLocalized("seoTitle", tab, e.target.value)}
                    dir={LOCALE_META[tab].dir}
                    maxLength={200}
                    placeholder={draft.title[tab]}
                    className="input border-paper/25 bg-ink/50 text-paper"
                  />
                </div>
                <div className="field">
                  <label htmlFor="b-seodesc" className="text-paper/50">
                    {t("blogAdmin.seoDesc")} · {LOCALE_META[tab].short}
                  </label>
                  <input
                    id="b-seodesc"
                    value={draft.seoDesc[tab]}
                    onChange={(e) => setLocalized("seoDesc", tab, e.target.value)}
                    dir={LOCALE_META[tab].dir}
                    maxLength={400}
                    placeholder={draft.excerpt[tab]}
                    className="input border-paper/25 bg-ink/50 text-paper"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Colonne latérale : réglages de publication */}
          <div className="space-y-4">
            <section className="border border-paper/15 bg-ink/40 p-3">
              <h3 className="mb-2 font-mono text-[0.5625rem] uppercase tracking-[0.14em] text-paper/40">{t("blogAdmin.status")}</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDraft((d) => (d ? { ...d, status: "draft" } : d))}
                  className={cn("btn btn--sm", draft.status === "draft" ? "btn--dark" : "btn--ghost text-paper")}
                >
                  {t("blogAdmin.draft")}
                </button>
                <button
                  type="button"
                  onClick={() => setDraft((d) => (d ? { ...d, status: "published" } : d))}
                  className={cn("btn btn--sm", draft.status === "published" ? "btn--primary" : "btn--ghost text-paper")}
                >
                  {t("blogAdmin.published")}
                </button>
              </div>
              <label className="mt-3 flex items-center gap-2 text-xs text-paper/70">
                <input
                  type="checkbox"
                  checked={draft.featured}
                  onChange={(e) => setDraft((d) => (d ? { ...d, featured: e.target.checked } : d))}
                  className="accent-brand"
                />
                {t("blogAdmin.featuredToggle")}
              </label>
            </section>

            <section className="space-y-3 border border-paper/15 bg-ink/40 p-3">
              <div className="field">
                <label htmlFor="b-slug" className="text-paper/50">
                  {t("blogAdmin.slug")}
                </label>
                <input
                  id="b-slug"
                  value={draft.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setDraft((d) => (d ? { ...d, slug: e.target.value } : d));
                  }}
                  dir="ltr"
                  className="input border-paper/25 bg-ink/50 font-mono text-xs text-paper"
                />
                <p className="mt-1 font-mono text-[0.5625rem] leading-relaxed text-paper/35">{t("blogAdmin.slugHint")}</p>
              </div>

              <div className="field">
                <label htmlFor="b-cat" className="text-paper/50">
                  {t("blogAdmin.category")}
                </label>
                <select
                  id="b-cat"
                  value={draft.categoryId}
                  onChange={(e) => setDraft((d) => (d ? { ...d, categoryId: e.target.value } : d))}
                  className="input border-paper/25 bg-ink/50 text-paper"
                >
                  <option value="">{t("blogAdmin.noCategory")}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameFr || c.nameTr || c.slug}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="b-tags" className="text-paper/50">
                  {t("blogAdmin.tags")}
                </label>
                <input
                  id="b-tags"
                  value={draft.tags}
                  onChange={(e) => setDraft((d) => (d ? { ...d, tags: e.target.value } : d))}
                  dir="ltr"
                  className="input border-paper/25 bg-ink/50 text-paper"
                />
                <p className="mt-1 font-mono text-[0.5625rem] text-paper/35">{t("blogAdmin.tagsHint")}</p>
              </div>

              <div className="field">
                <label htmlFor="b-author" className="text-paper/50">
                  {t("blogAdmin.author")}
                </label>
                <input
                  id="b-author"
                  value={draft.authorName}
                  onChange={(e) => setDraft((d) => (d ? { ...d, authorName: e.target.value } : d))}
                  className="input border-paper/25 bg-ink/50 text-paper"
                />
              </div>
            </section>

            <section className="border border-paper/15 bg-ink/40 p-3">
              <h3 className="mb-2 font-mono text-[0.5625rem] uppercase tracking-[0.14em] text-paper/40">{t("blogAdmin.cover")}</h3>
              {draft.coverUrl && (
                <img src={draft.coverUrl} alt="" className="mb-2 aspect-video w-full object-cover" />
              )}
              <MediaPicker value={draft.coverUrl} onChange={(url) => setDraft((d) => (d ? { ...d, coverUrl: url } : d))} folder="blog" />
              {draft.coverUrl && (
                <button type="button" onClick={() => setDraft((d) => (d ? { ...d, coverUrl: "" } : d))} className="mt-2 text-[0.6875rem] text-paper/50 underline hover:text-paper">
                  {t("blogAdmin.coverClear")}
                </button>
              )}
              <p className="mt-2 font-mono text-[0.5625rem] leading-relaxed text-paper/35">{t("blogAdmin.coverHint")}</p>
            </section>
          </div>
        </div>
      </AdminShell>
    );
  }

  // ── Liste ─────────────────────────────────────────────────────────────────
  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("blogAdmin.title")}</h2>
          <p className="mt-1 max-w-xl text-sm text-paper/50">{t("blogAdmin.subtitle")}</p>
        </div>
        <button type="button" onClick={startNew} className="btn btn--primary btn--sm">
          {t("blogAdmin.new")} <span className="arw">+</span>
        </button>
      </div>

      {msg && (
        <p className={cn("mb-4 border px-3 py-2 text-sm", msg.ok ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200" : "border-destructive/40 bg-destructive/10 text-red-200")}>
          {msg.text}
        </p>
      )}

      {/* Indicateurs */}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { n: stats?.total ?? 0, l: t("blogAdmin.statsTotal") },
          { n: stats?.published ?? 0, l: t("blogAdmin.statsPublished") },
          { n: stats?.drafts ?? 0, l: t("blogAdmin.statsDrafts") },
          { n: stats?.views ?? 0, l: t("blogAdmin.statsViews") },
        ].map((c) => (
          <div key={c.l} className="border border-paper/15 bg-ink/40 px-3 py-2.5">
            <p className="font-display text-2xl text-paper">{list.isLoading ? "…" : c.n}</p>
            <p className="mt-0.5 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/40">{c.l}</p>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(["all", "published", "draft"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn("btn btn--sm", filter === f ? "btn--dark" : "btn--ghost text-paper")}
          >
            {f === "all" ? t("blogAdmin.filtersAll") : f === "published" ? t("blogAdmin.published") : t("blogAdmin.draft")}
          </button>
        ))}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("blogAdmin.searchPosts")}
          className="input ms-auto max-w-xs border-paper/25 bg-ink/50 text-paper"
        />
      </div>

      {list.isLoading && <Spinner label={t("blogAdmin.title")} />}

      {!list.isLoading && visible.length === 0 && (
        <div className="border border-dashed border-paper/20 px-6 py-12 text-center">
          <p className="font-display text-lg text-paper">{t("blogAdmin.noPosts")}</p>
          <p className="mt-1 text-sm text-paper/50">{t("blogAdmin.noPostsHint")}</p>
          <button type="button" onClick={startNew} className="btn btn--primary btn--sm mt-5">
            {t("blogAdmin.new")}
          </button>
        </div>
      )}

      {visible.length > 0 && (
        <div className="overflow-x-auto border border-paper/15">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead>
              <tr className="border-b border-paper/15 bg-ink/60 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/40">
                <th className="px-3 py-2.5">{t("blogAdmin.titleField")}</th>
                <th className="px-3 py-2.5">{t("blogAdmin.status")}</th>
                <th className="px-3 py-2.5">{t("blogAdmin.coverage")}</th>
                <th className="px-3 py-2.5">{t("blogAdmin.views")}</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.id} className="border-b border-paper/10 align-top last:border-0 hover:bg-paper/[0.03]">
                  <td className="px-3 py-3">
                    <button type="button" onClick={() => startEdit(p.id)} className="text-start">
                      <span className="flex items-center gap-2 font-medium text-paper hover:text-brand">
                        {p.featured && <span className="text-brand" title={t("blogAdmin.featuredToggle")}>★</span>}
                        {p.title}
                      </span>
                      <span className="mt-0.5 block font-mono text-[0.5625rem] text-paper/35">/blog/{p.slug}</span>
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggleStatus(p.id, p.status === "published" ? "draft" : "published")}
                      className={cn(
                        "rounded px-2 py-0.5 font-mono text-[0.5625rem] uppercase tracking-[0.08em] transition",
                        p.status === "published" ? "bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25" : "bg-paper/10 text-paper/50 hover:bg-paper/20",
                      )}
                    >
                      {p.status === "published" ? t("blogAdmin.published") : t("blogAdmin.draft")}
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <span className="flex flex-wrap gap-1">
                      {LOCALES.map((l) => (
                        <span
                          key={l}
                          title={LOCALE_META[l].label}
                          className={cn(
                            "rounded px-1 py-0.5 font-mono text-[0.5rem] uppercase",
                            coverage(p).includes(l) ? "bg-emerald-500/15 text-emerald-300" : "bg-paper/10 text-paper/30",
                          )}
                        >
                          {LOCALE_META[l].short}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-mono text-[0.6875rem] text-paper/60">{p.views}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button type="button" onClick={() => startEdit(p.id)} className="font-mono text-[0.5625rem] uppercase tracking-[0.1em] text-paper/60 hover:text-paper">
                        {t("blogAdmin.edit")}
                      </button>
                      <button type="button" onClick={() => onDelete(p.id)} className="font-mono text-[0.5625rem] uppercase tracking-[0.1em] text-red-300/70 hover:text-red-300">
                        {t("blogAdmin.delete")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Rubriques */}
      <section className="mt-8 border border-paper/15 bg-ink/40 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono text-[0.5625rem] uppercase tracking-[0.14em] text-paper/40">{t("blogAdmin.categories")}</h3>
          <button type="button" onClick={() => setCatForm((c) => ({ ...c, open: !c.open }))} className="btn btn--ghost btn--sm text-paper">
            {t("blogAdmin.newCategory")} +
          </button>
        </div>

        {catForm.open && (
          <div className="mb-3 grid gap-2 border border-paper/15 p-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <input
              value={catForm.fr}
              onChange={(e) => setCatForm((c) => ({ ...c, fr: e.target.value }))}
              placeholder={`${t("blogAdmin.categoryName")} (FR)`}
              className="input border-paper/25 bg-ink/50 text-paper"
            />
            <input
              value={catForm.tr}
              onChange={(e) => setCatForm((c) => ({ ...c, tr: e.target.value }))}
              placeholder={`${t("blogAdmin.categoryName")} (TR)`}
              className="input border-paper/25 bg-ink/50 text-paper"
            />
            <input
              value={catForm.slug}
              onChange={(e) => setCatForm((c) => ({ ...c, slug: e.target.value }))}
              placeholder={t("blogAdmin.categorySlug")}
              dir="ltr"
              className="input border-paper/25 bg-ink/50 font-mono text-xs text-paper"
            />
            <button
              type="button"
              disabled={createCategory.isPending || !catForm.fr.trim()}
              onClick={async () => {
                try {
                  await createCategory.mutateAsync({
                    slug: catForm.slug.trim() || slugify(catForm.fr),
                    name: { fr: catForm.fr.trim(), tr: catForm.tr.trim() || catForm.fr.trim() },
                  });
                  setCatForm({ open: false, slug: "", fr: "", tr: "" });
                  setMsg({ ok: true, text: t("blogAdmin.categoryAdded") });
                  play("ok");
                  await list.refetch();
                } catch (e) {
                  setMsg({ ok: false, text: e instanceof Error ? e.message : t("adm.saveError") });
                  play("error");
                }
              }}
              className="btn btn--primary btn--sm disabled:opacity-40"
            >
              {t("blogAdmin.save")}
            </button>
          </div>
        )}

        <ul className="flex flex-wrap gap-2">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center gap-2 border border-paper/15 px-2.5 py-1 text-xs text-paper/70">
              <span>{c.nameFr || c.nameTr || c.slug}</span>
              <span className="font-mono text-[0.5625rem] text-paper/35">{posts.filter((p) => p.categoryId === c.id).length}</span>
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm(t("blogAdmin.confirmDeleteCategory"))) return;
                  try {
                    await deleteCategory.mutateAsync({ id: c.id });
                    setMsg({ ok: true, text: t("blogAdmin.categoryDeleted") });
                    play("ok");
                    await list.refetch();
                  } catch (e) {
                    setMsg({ ok: false, text: e instanceof Error ? e.message : t("adm.saveError") });
                    play("error");
                  }
                }}
                aria-label={`${t("blogAdmin.delete")} ${c.nameFr}`}
                className="text-paper/30 hover:text-red-300"
              >
                ×
              </button>
            </li>
          ))}
          {categories.length === 0 && <li className="text-xs text-paper/40">—</li>}
        </ul>
      </section>
    </AdminShell>
  );
}
