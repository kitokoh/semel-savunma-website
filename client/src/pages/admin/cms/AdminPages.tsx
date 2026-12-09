import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALES, LOCALE_META, type Locale } from "@/i18n/dictionary";
import { AdminShell } from "../AdminDashboard";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

type PageRow = {
  id: string;
  slug: string;
  path: string;
  titleFr: string;
  titleEn: string | null;
  titleAr: string | null;
  titleTr: string | null;
  titleRu: string | null;
  titleUk: string | null;
  seoTitleFr: string | null;
  seoTitleEn: string | null;
  seoTitleAr: string | null;
  seoTitleTr: string | null;
  seoTitleRu: string | null;
  seoTitleUk: string | null;
  seoDescFr: string | null;
  seoDescEn: string | null;
  seoDescAr: string | null;
  seoDescTr: string | null;
  seoDescRu: string | null;
  seoDescUk: string | null;
  system: boolean;
  published: boolean;
  inNav: boolean;
  sortOrder: number;
};

const cap = (l: Locale) => (l.charAt(0).toUpperCase() + l.slice(1)) as "Fr" | "En" | "Ar" | "Tr" | "Ru" | "Uk";

export default function AdminPages() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.cms.adminPages.useQuery();
  const [editing, setEditing] = useState<PageRow | null>(null);
  const [locale, setLocale] = useState<Locale>("fr");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<"all" | "nav" | "published" | "draft">("all");

  const update = trpc.cms.updatePage.useMutation({
    onSuccess: () => {
      setMsg({ ok: true, text: t("cms.saved") });
      utils.cms.adminPages.invalidate();
      utils.cms.publicPages.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });
  const create = trpc.cms.createPage.useMutation({
    onSuccess: () => {
      setMsg({ ok: true, text: t("cms.pageCreated") });
      setEditing(null);
      utils.cms.adminPages.invalidate();
      utils.cms.publicPages.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });
  const remove = trpc.cms.deletePage.useMutation({
    onSuccess: () => {
      setMsg({ ok: true, text: t("cms.pageDeleted") });
      utils.cms.adminPages.invalidate();
      utils.cms.publicPages.invalidate();
    },
    onError: (e) => setMsg({ ok: false, text: e.message || t("cms.saveError") }),
  });

  const rows = (list.data ?? []) as PageRow[];

  // Le filtre porte sur ce que l'admin cherche vraiment : une page par son
  // adresse, ou l'ensemble des pages absentes du menu / non publiées.
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((p) => {
      if (scope === "nav" && !p.inNav) return false;
      if (scope === "published" && !p.published) return false;
      if (scope === "draft" && p.published) return false;
      if (!q) return true;
      return (
        p.titleFr.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.path.toLowerCase().includes(q)
      );
    });
  }, [rows, search, scope]);

  function blank(): PageRow {
    return {
      id: "new",
      slug: "",
      path: "/",
      titleFr: "",
      titleEn: null,
      titleAr: null,
      titleTr: null,
      titleRu: null,
      titleUk: null,
      seoTitleFr: null,
      seoTitleEn: null,
      seoTitleAr: null,
      seoTitleTr: null,
      seoTitleRu: null,
      seoTitleUk: null,
      seoDescFr: null,
      seoDescEn: null,
      seoDescAr: null,
      seoDescTr: null,
      seoDescRu: null,
      seoDescUk: null,
      system: false,
      published: true,
      inNav: true,
      sortOrder: rows.length,
    };
  }

  function save() {
    if (!editing) return;
    const payload = {
      slug: editing.slug.trim(),
      path: editing.path.trim(),
      titleFr: editing.titleFr.trim(),
      titleEn: editing.titleEn,
      titleAr: editing.titleAr,
      titleTr: editing.titleTr,
      titleRu: editing.titleRu,
      titleUk: editing.titleUk,
      seoTitleFr: editing.seoTitleFr,
      seoTitleEn: editing.seoTitleEn,
      seoTitleAr: editing.seoTitleAr,
      seoTitleTr: editing.seoTitleTr,
      seoTitleRu: editing.seoTitleRu,
      seoTitleUk: editing.seoTitleUk,
      seoDescFr: editing.seoDescFr,
      seoDescEn: editing.seoDescEn,
      seoDescAr: editing.seoDescAr,
      seoDescTr: editing.seoDescTr,
      seoDescRu: editing.seoDescRu,
      seoDescUk: editing.seoDescUk,
      published: editing.published,
      inNav: editing.inNav,
      sortOrder: Number(editing.sortOrder) || 0,
    };
    if (editing.id === "new") create.mutate(payload);
    else update.mutate({ id: editing.id, patch: payload });
  }

  const set = <K extends keyof PageRow>(k: K, v: PageRow[K]) =>
    setEditing((p) => (p ? { ...p, [k]: v } : p));

  const titleKey = `title${cap(locale)}` as keyof PageRow;
  const seoTitleKey = `seoTitle${cap(locale)}` as keyof PageRow;
  const seoDescKey = `seoDesc${cap(locale)}` as keyof PageRow;

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("cms.pagesTitle")}</h2>
          <p className="mt-1 text-sm text-paper/50">{t("cms.pagesHint")}</p>
          {list.isSuccess && (
            <p className="mt-1 font-mono text-[0.6875rem] text-paper/45">
              {rows.length} {t("cms.pagesCount")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adm.search")}
            aria-label={t("adm.search")}
            className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
          />
          {(["all", "nav", "published", "draft"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setScope(f)}
              aria-pressed={scope === f}
              className={cn(
                "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
                scope === f ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
              )}
            >
              {f === "all"
                ? t("adm.filterAll")
                : f === "nav"
                  ? t("cms.pageInNav")
                  : f === "published"
                    ? t("cms.pagePublished")
                    : t("adm.inactive")}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setEditing(blank());
              setMsg(null);
            }}
            className="btn btn--primary btn--sm"
          >
            {t("cms.newPage")} <span className="arw">+</span>
          </button>
        </div>
      </div>

      {msg && (
        <p
          className={cn(
            "mb-4 border px-3 py-2 text-sm",
            msg.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-red-200",
          )}
        >
          {msg.text}
        </p>
      )}

      {list.isLoading && <Spinner label={t("adm.loading")} />}

      {list.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void list.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {list.isSuccess && visible.length === 0 && (
        <EmptyState
          title={rows.length === 0 ? t("cms.pagesEmpty") : t("cms.pagesNoResults")}
          hint={rows.length === 0 ? t("cms.pagesHint") : t("adm.search")}
          action={
            rows.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  setEditing(blank());
                  setMsg(null);
                }}
                className="btn btn--primary btn--sm"
              >
                {t("cms.newPage")} <span className="arw">+</span>
              </button>
            ) : undefined
          }
        />
      )}

      {visible.length > 0 && (
      <div className="overflow-x-auto border border-paper/15 bg-steel">
        <table className="dtable text-paper">
          <thead>
            <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
              <th>{t("cms.pageTitle")}</th>
              <th>{t("cms.pagePath")}</th>
              <th>{t("cms.pageInNav")}</th>
              <th>{t("cms.pagePublished")}</th>
              <th />
            </tr>
          </thead>
          <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
            {visible.map((p) => (
              <tr key={p.id}>
                <td>
                  <p className="text-sm text-paper/85">{p.titleFr}</p>
                  <p className="font-mono text-[0.625rem] text-paper/40" dir="ltr">
                    {p.slug}
                    {p.system && <span className="ms-2 text-brand/60">· {t("cms.pageSystem")}</span>}
                  </p>
                </td>
                <td className="font-mono text-[0.75rem] text-paper/60" dir="ltr">
                  {p.path}
                </td>
                <td className="text-[0.6875rem] text-paper/60">{p.inNav ? "✓" : "—"}</td>
                <td>
                  <span
                    className={cn(
                      "font-mono text-[0.625rem] uppercase",
                      p.published ? "text-emerald-300" : "text-paper/35",
                    )}
                  >
                    {p.published ? t("adm.active") : t("adm.inactive")}
                  </span>
                </td>
                <td className="whitespace-nowrap text-end">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(p);
                      setMsg(null);
                    }}
                    className="font-mono text-[0.625rem] uppercase text-brand hover:underline"
                  >
                    {t("adm.editProduct")}
                  </button>
                  {!p.system && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(t("cms.deletePageConfirm"))) remove.mutate({ id: p.id });
                      }}
                      className="ms-3 font-mono text-[0.625rem] uppercase text-red-300/70 hover:underline"
                    >
                      {t("cms.deletePage")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/80 p-4 backdrop-blur-sm">
          <div className="my-8 w-full max-w-3xl border border-paper/20 bg-steel p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-paper">
                {editing.id === "new" ? t("cms.newPage") : editing.titleFr}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper"
              >
                {t("cms.close")}
              </button>
            </div>

            {editing.system && (
              <p className="mb-4 border border-brand/30 bg-brand/5 px-3 py-2 text-xs text-brand/80">
                {t("cms.pageSystemHint")}
              </p>
            )}

            <div className="mb-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-mono text-[0.625rem] uppercase text-paper/45">
                  {t("cms.pageSlug")}
                </span>
                <input
                  value={editing.slug}
                  onChange={(e) => set("slug", e.target.value)}
                  disabled={editing.system}
                  dir="ltr"
                  className="w-full border border-paper/20 bg-ink px-2 py-1.5 font-mono text-sm text-paper disabled:opacity-50"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-mono text-[0.625rem] uppercase text-paper/45">
                  {t("cms.pagePath")}
                </span>
                <input
                  value={editing.path}
                  onChange={(e) => set("path", e.target.value)}
                  disabled={editing.system}
                  dir="ltr"
                  className="w-full border border-paper/20 bg-ink px-2 py-1.5 font-mono text-sm text-paper disabled:opacity-50"
                />
              </label>
            </div>

            <div className="mb-3 flex flex-wrap gap-1 border-b border-paper/15">
              {LOCALES.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={cn(
                    "-mb-px border-b-2 px-2.5 py-1.5 font-mono text-[0.625rem] uppercase",
                    l === locale ? "border-brand text-paper" : "border-transparent text-paper/50",
                  )}
                >
                  {LOCALE_META[l].flag} {LOCALE_META[l].short}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="mb-1 block font-mono text-[0.625rem] uppercase text-paper/45">
                  {t("cms.pageTitle")}
                </span>
                <input
                  value={(editing[titleKey] as string) ?? ""}
                  onChange={(e) => set(titleKey, e.target.value as never)}
                  dir={LOCALE_META[locale].dir}
                  className="w-full border border-paper/20 bg-ink px-2 py-1.5 text-sm text-paper"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-mono text-[0.625rem] uppercase text-paper/45">
                  {t("cms.pageSeoTitle")}
                </span>
                <input
                  value={(editing[seoTitleKey] as string) ?? ""}
                  onChange={(e) => set(seoTitleKey, e.target.value as never)}
                  dir={LOCALE_META[locale].dir}
                  className="w-full border border-paper/20 bg-ink px-2 py-1.5 text-sm text-paper"
                />
              </label>
              <label className="block">
                <span className="mb-1 block font-mono text-[0.625rem] uppercase text-paper/45">
                  {t("cms.pageSeoDesc")}
                </span>
                <textarea
                  value={(editing[seoDescKey] as string) ?? ""}
                  onChange={(e) => set(seoDescKey, e.target.value as never)}
                  rows={2}
                  dir={LOCALE_META[locale].dir}
                  className="w-full border border-paper/20 bg-ink px-2 py-1.5 text-sm text-paper"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-paper/70">
                <input
                  type="checkbox"
                  checked={editing.published}
                  onChange={(e) => set("published", e.target.checked)}
                />
                {t("cms.pagePublished")}
              </label>
              <label className="flex items-center gap-2 text-sm text-paper/70">
                <input type="checkbox" checked={editing.inNav} onChange={(e) => set("inNav", e.target.checked)} />
                {t("cms.pageInNav")}
              </label>
              <label className="flex items-center gap-2 text-sm text-paper/70">
                <span className="font-mono text-[0.625rem] uppercase">{t("cms.pagePath")}</span>
                <input
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) => set("sortOrder", Number(e.target.value))}
                  className="w-16 border border-paper/20 bg-ink px-2 py-1 text-sm text-paper"
                />
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="btn btn--ghost btn--sm text-paper">
                {t("cms.close")}
              </button>
              <button
                type="button"
                onClick={save}
                disabled={create.isPending || update.isPending}
                className="btn btn--primary btn--sm"
              >
                {create.isPending || update.isPending ? t("cms.saving") : t("cms.save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
