import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALE_META, type Locale } from "@/i18n/dictionary";
import { MediaPicker } from "@/components/MediaPicker";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";

type Draft = {
  slug: string;
  nameTr: string;
  nameFr: string;
  nameEn: string;
  nameAr: string;
  nameRu: string;
  nameUk: string;
  imageKey: string;
  sortOrder: number;
};

const EMPTY: Draft = {
  slug: "",
  nameTr: "",
  nameFr: "",
  nameEn: "",
  nameAr: "",
  nameRu: "",
  nameUk: "",
  imageKey: "",
  sortOrder: 0,
};

/** `tr` → `Tr`, pour composer les noms de champs `nameFr`… */
const cap = (l: Locale) => (l.charAt(0).toUpperCase() + l.slice(1)) as "Fr" | "En" | "Ar" | "Tr" | "Ru" | "Uk";

const LANGS = ["tr", "fr", "en", "ar", "ru", "uk"] as const satisfies readonly Locale[];

export default function AdminCategories() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.products.categoriesAdmin.useQuery();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const refresh = () => utils.products.categoriesAdmin.invalidate();
  const create = trpc.products.createCategory.useMutation({ onSuccess: refresh });
  const update = trpc.products.updateCategory.useMutation({ onSuccess: refresh });
  const remove = trpc.products.deleteCategory.useMutation({ onSuccess: refresh });

  const rows = list.data ?? [];
  const busy = create.isPending || update.isPending || remove.isPending;

  function startEdit(id: string) {
    const c = rows.find((r) => r.id === id);
    if (!c) return;
    setEditing(id);
    setMsg(null);
    setDraft({
      slug: c.slug,
      nameTr: c.nameTr,
      nameFr: c.nameFr,
      nameEn: c.nameEn,
      nameAr: c.nameAr,
      nameRu: c.nameRu ?? "",
      nameUk: c.nameUk ?? "",
      imageKey: c.imageKey ?? "",
      sortOrder: c.sortOrder,
    });
  }

  async function save() {
    if (!editing || busy) return;
    setMsg(null);
    const payload = {
      slug: draft.slug.trim(),
      nameTr: draft.nameTr.trim(),
      nameFr: draft.nameFr.trim(),
      nameEn: draft.nameEn.trim(),
      nameAr: draft.nameAr.trim(),
      nameRu: draft.nameRu.trim() || null,
      nameUk: draft.nameUk.trim() || null,
      imageKey: draft.imageKey.trim() || null,
      sortOrder: Number(draft.sortOrder) || 0,
    };
    try {
      if (editing === "new") await create.mutateAsync(payload);
      else await update.mutateAsync({ id: editing, patch: payload });
      setEditing(null);
      setDraft(EMPTY);
      setMsg({ ok: true, text: t("adm.saved") });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : t("adm.saveError") });
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm(t("adm.confirmDeleteCategory"))) return;
    setMsg(null);
    try {
      await remove.mutateAsync({ id });
      setMsg({ ok: true, text: t("adm.categoryDeleted") });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : t("adm.saveError") });
    }
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("adm.categoriesTitle")}</h2>
          <p className="mt-1 text-sm text-paper/50">{t("adm.categoriesSub")}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing("new");
            setDraft(EMPTY);
            setMsg(null);
          }}
          className="btn btn--primary btn--sm"
        >
          {t("adm.newCategory")} <span className="arw">+</span>
        </button>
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

      {list.isLoading && <Spinner label={t("adm.loading")} />}

      {list.isSuccess && rows.length === 0 && (
        <EmptyState title={t("adm.categoriesTitle")} hint={t("adm.categoriesSub")} />
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{t("adm.categorySlug")}</th>
                <th>{t("adm.name")}</th>
                <th>{t("adm.categoryProducts")}</th>
                <th>{t("adm.sortOrder")}</th>
                <th />
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="whitespace-nowrap font-mono text-[0.75rem] text-brand" dir="ltr">
                    {c.slug}
                  </td>
                  <td className="max-w-[26rem]">
                    <p className="truncate text-sm text-paper/85">{c.nameTr}</p>
                    <p className="truncate font-mono text-[0.625rem] text-paper/45" dir="ltr">
                      {c.nameFr} · {c.nameEn}
                    </p>
                  </td>
                  <td className="font-mono text-[0.75rem] text-paper/70">{c.productCount}</td>
                  <td className="font-mono text-[0.75rem] text-paper/70">{c.sortOrder}</td>
                  <td className="whitespace-nowrap text-right">
                    <button type="button" onClick={() => startEdit(c.id)} className="btn btn--ghost btn--sm text-paper">
                      {t("adm.editProduct")}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(c.id)}
                      disabled={busy}
                      className="btn btn--ghost btn--sm text-red-200"
                    >
                      {t("adm.delete")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4">
          <div className="mt-8 w-full max-w-2xl border border-paper/15 bg-steel p-5 text-paper shadow-xl">
            <h3 className="mb-4 font-display text-lg font-semibold">
              {editing === "new" ? t("adm.newCategory") : t("adm.editCategory")}
            </h3>

            <div className="field">
              <label htmlFor="f-slug" className="text-paper/50">
                {t("adm.categorySlug")}
              </label>
              <input
                id="f-slug"
                value={draft.slug}
                onChange={(e) => set("slug", e.target.value)}
                placeholder="m-1117-serisi"
                dir="ltr"
                className="input border-paper/25 bg-ink/50 text-paper"
              />
              <p className="mt-1 text-xs text-paper/40">{t("adm.categorySlugHint")}</p>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {LANGS.map((l) => (
                <div key={l} className="field">
                  <label htmlFor={`f-name-${l}`} className="text-paper/50">
                    {t("adm.name")} ({LOCALE_META[l].short})
                  </label>
                  <input
                    id={`f-name-${l}`}
                    value={draft[`name${cap(l)}` as "nameTr"]}
                    onChange={(e) => set(`name${cap(l)}` as "nameTr", e.target.value)}
                    dir={LOCALE_META[l].dir}
                    className="input border-paper/25 bg-ink/50 text-paper"
                    required={l !== "ru" && l !== "uk"}
                  />
                </div>
              ))}
            </div>

            <div className="mt-3 field max-w-[12rem]">
              <label htmlFor="f-sort" className="text-paper/50">
                {t("adm.sortOrder")}
              </label>
              <input
                id="f-sort"
                type="number"
                min={0}
                value={draft.sortOrder}
                onChange={(e) => set("sortOrder", Number(e.target.value))}
                className="input border-paper/25 bg-ink/50 text-paper"
              />
            </div>

            <div className="mt-4 border border-paper/15 bg-ink/40 p-3">
              <p className="mb-2 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">
                {t("adm.categoryImage")}
              </p>
              <MediaPicker
                value={draft.imageKey}
                onChange={(url) => set("imageKey", url)}
                folder="products"
                inputId="f-categoryImage"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-paper/15 pt-4">
              <button type="button" onClick={() => !busy && setEditing(null)} className="btn btn--ghost btn--sm text-paper">
                {t("adm.cancel")}
              </button>
              {msg && !msg.ok && <p role="alert">{msg.text}</p>}
              <button type="button" onClick={save} disabled={busy} className="btn btn--primary btn--sm">
                {busy ? t("adm.saving") : t("adm.save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
