import {GalleryFiles,useGalleryUpload} from "@/components/GalleryFiles";
import { useState } from "react";
import { useSearchParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { MediaPicker } from "@/components/MediaPicker";
import { LOCALE_META, type Locale } from "@/i18n/dictionary";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";
import { ProductQuickView } from "@/components/ProductQuickView";
import { StudioButtons } from "./CatalogueStudio";

type Draft = {
  code: string;
  nsn: string;
  category: string;
  platform: string;
  material: string;
  nameFr: string;
  nameTr: string;
  nameEn: string;
  nameAr: string;
  nameRu: string;
  nameUk: string;
  specFr: string;
  specTr: string;
  specEn: string;
  specAr: string;
  specRu: string;
  specUk: string;
  imageKey: string;
  minOrderQty: number;
  sortOrder: number;
  active: boolean;
};

const EMPTY: Draft = {
  code: "",
  nsn: "",
  category: "mecanique",
  platform: "",
  material: "",
  nameFr: "",
  nameTr: "",
  nameEn: "",
  nameAr: "",
  nameRu: "",
  nameUk: "",
  specFr: "",
  specTr: "",
  specEn: "",
  specAr: "",
  specRu: "",
  specUk: "",
  imageKey: "/images/components.jpg",
  minOrderQty: 1,
  sortOrder: 0,
  active: true,
};

const CATEGORIES = ["hydraulique", "mecanique", "electromecanique", "transmission", "structure", "logiciel"] as const;

/** `tr` → `Tr`, pour composer les noms de champs `nameFr`, `specAr`… */
const cap = (l: Locale) => (l.charAt(0).toUpperCase() + l.slice(1)) as "Fr" | "En" | "Ar" | "Tr" | "Ru" | "Uk";

export default function AdminProducts() {
  const { t, locale } = useI18n();
  // La recherche globale de l'accueil admin ouvre cette page avec `?q=<code>`.
  const [params] = useSearchParams();
  const [search, setSearch] = useState(() => (params.get("q") ?? "").trim());
  const [productCode, setProductCode] = useState<string | null>(null);
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [imageStatus, setImageStatus] = useState<"all" | "present" | "missing">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const pageSizeQuery = pageSize === 0 ? 6000 : pageSize;
  // Langue dont le nom manque sur la fiche : « toutes les langues » par défaut.
  const [missing, setMissing] = useState<"" | Locale>("");
  const list = trpc.products.adminPaged.useQuery({
    term: search || undefined,
    status,
    imageStatus,
    missing: missing || undefined,
    page,
    pageSize: pageSizeQuery,
  });
  const stats = trpc.products.translationStats.useQuery();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Langue éditée dans le formulaire : les cinq champs de nom et de
  // description sont saisis par langue plutôt qu'en une seule grille.
  const [tab, setTab] = useState<Locale>("fr");

  const [files,setFiles]=useState<File[]>([]);
  const [saving,setSaving]=useState(false);
  const upload=useGalleryUpload();
  const create=trpc.products.create.useMutation();
  const update=trpc.products.update.useMutation({onError:e=>setMsg({ok:false,text:e.message})});
  const rows = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSizeQuery));
  const busy = saving || create.isPending || update.isPending;

  function startEdit(id: string) {
    const p = rows.find((r) => r.id === id);
    if (!p) return;
    setFiles([]);setEditing(id);
    setMsg(null);
    setDraft({
      code: p.code,
      nsn: p.nsn ?? "",
      category: p.category,
      platform: p.platform,
      material: p.material ?? "",
      nameFr: p.nameFr,
      nameTr: p.nameTr,
      nameEn: p.nameEn ?? "",
      nameAr: p.nameAr,
      nameRu: p.nameRu ?? "",
      nameUk: p.nameUk ?? "",
      specFr: p.specFr ?? "",
      specTr: p.specTr ?? "",
      specEn: p.specEn ?? "",
      specAr: p.specAr ?? "",
      specRu: p.specRu ?? "",
      specUk: p.specUk ?? "",
      imageKey: p.imageKey ?? "",
      minOrderQty: p.minOrderQty ?? 1,
      sortOrder: p.sortOrder,
      active: p.active,
    });
  }

  async function save() {
    const payload = {
      code: draft.code.trim(),
      nsn: draft.nsn.trim() || null,
      category: draft.category as (typeof CATEGORIES)[number],
      platform: draft.platform.trim(),
      material: draft.material.trim() || null,
      nameFr: draft.nameFr.trim(),
      nameTr: draft.nameTr.trim(),
      nameEn: draft.nameEn.trim() || null,
      nameAr: draft.nameAr.trim(),
      nameRu: draft.nameRu.trim() || null,
      nameUk: draft.nameUk.trim() || null,
      specFr: draft.specFr.trim() || null,
      specTr: draft.specTr.trim() || null,
      specEn: draft.specEn.trim() || null,
      specAr: draft.specAr.trim() || null,
      specRu: draft.specRu.trim() || null,
      specUk: draft.specUk.trim() || null,
      imageKey: draft.imageKey.trim() || null,
      minOrderQty: Math.max(1, Math.trunc(Number(draft.minOrderQty)) || 1),
      sortOrder: Number(draft.sortOrder) || 0,
      active: draft.active,
    };
    if(!editing || busy)return;
    setSaving(true);setMsg(null);
    try{
      const row=editing==="new"?await create.mutateAsync(payload):await update.mutateAsync({id:editing,patch:payload});
      setEditing(row.id);
      await upload(files,row.stockCode??row.code,()=>setFiles(f=>f.slice(1)));
      setEditing(null);setDraft(EMPTY);setMsg({ok:true,text:t("adm.saved")});
    }catch(e){setMsg({ok:false,text:e instanceof Error?e.message:t("adm.saveError")})}
    finally{setSaving(false);list.refetch();stats.refetch()}
  }

  function toggleActive(id: string, active: boolean) {
    update.mutate({ id, patch: { active } },{onSuccess:()=>{list.refetch();stats.refetch()}});
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("adm.productsTitle")}</h2>
          <p className="mt-1 text-sm text-paper/50">{t("adm.productsSub")}</p>
          <p className="mt-1 font-mono text-[0.6875rem] text-paper/45">
            {t("adm.translationsCoverage")} ·{" "}
            {stats.data
              ? (["tr", "fr", "en", "ar", "ru", "uk"] as Locale[])
                  .map((l) => `${LOCALE_META[l].short} ${stats.data[l]}/${stats.data.total}`)
                  .join(" · ")
              : "…"}
          </p>
        </div>
        <StudioButtons />
        <button
          type="button"
          onClick={() => {
            setFiles([]);setEditing("new");
            setDraft(EMPTY);
            setMsg(null);
          }}
          className="btn btn--primary btn--sm"
        >
          {t("adm.newProduct")} <span className="arw">+</span>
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

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder={t("adm.searchProducts")}
          className="input max-w-sm border-paper/25 bg-ink/50 text-paper"
        />
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value as "all" | "active" | "inactive"); setPage(1); }}
          className="select border-paper/25 bg-ink/50 text-paper"
        >
          <option value="all">{t("adm.filterAll")}</option>
          <option value="active">{t("adm.active")}</option>
          <option value="inactive">{t("adm.inactive")}</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-paper/60">
          <span>{t("adm.imageStatus")}</span>
          <select value={imageStatus} onChange={(e) => { setImageStatus(e.target.value as typeof imageStatus); setPage(1); }} className="select border-paper/25 bg-ink/50 text-paper">
            <option value="all">{t("adm.anyImage")}</option>
            <option value="present">{t("adm.withImage")}</option>
            <option value="missing">{t("adm.withoutImage")}</option>
          </select>
        </label>
        <select
          value={missing}
          onChange={(e) => { setMissing(e.target.value as "" | Locale); setPage(1); }}
          className="select border-paper/25 bg-ink/50 text-paper"
          aria-label={t("adm.missingTranslation")}
        >
          <option value="">{t("adm.allLanguages")}</option>
          {(["tr", "fr", "en", "ar", "ru", "uk"] as Locale[]).map((l) => (
            <option key={l} value={l}>
              {t("adm.missingTranslation")} · {LOCALE_META[l].short}
            </option>
          ))}
        </select>
        <span className="font-mono text-[0.6875rem] text-paper/40">{total} {t("adm.results")}</span>
        <label className="flex items-center gap-2 text-xs text-paper/60">
          <span>{t("cat.pageSize")}</span>
          <select aria-label={t("cat.pageSize")} value={pageSize === 0 ? "all" : pageSize} onChange={(event) => { setPageSize(event.target.value === "all" ? 0 : Number(event.target.value)); setPage(1); }} className="select border-paper/25 bg-ink/50 text-paper">
            {[25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            <option value="all">{t("cat.all")}</option>
          </select>
        </label>
      </div>

      {list.isLoading && <Spinner label={t("adm.loading")} />}

      {list.isSuccess && rows.length === 0 && (
        <EmptyState title={t("adm.noProducts")} hint={t("adm.noProductsHint")} />
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{t("adm.code")}</th>
                <th>{t("nav.products")}</th>
                <th>{t("adm.category")}</th>
                <th>{t("adm.platform")}</th>
                <th>{t("adm.languages")}</th>
                <th>{t("acc.status")}</th>
                <th />
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap font-mono text-[0.75rem] text-brand" dir="ltr">
                    <button type="button" onClick={() => setProductCode(p.code)} className="hover:underline" aria-label={`${t("detail.open")} ${p.code}`}>
                      {p.code}
                    </button>
                  </td>
                  <td className="max-w-[18rem]">
                    <p className="truncate text-sm text-paper/85">{pickLocalized(p, "name", locale)}</p>
                    <p className="font-mono text-[0.625rem] text-paper/40" dir="ltr">
                      {p.nsn ?? "—"}
                    </p>
                  </td>
                  <td className="text-[0.6875rem] text-paper/60">{t(`cat.cat.${p.category}` as "cat.cat.mecanique")}</td>
                  <td className="text-[0.6875rem] text-paper/60">{p.platform}</td>
                  <td>
                    <span className="flex gap-1.5">
                      {(["tr", "fr", "en", "ar", "ru", "uk"] as Locale[]).map((l) => {
                        const value = p[`name${cap(l)}` as "nameFr"];
                        const done = typeof value === "string" && value.trim() !== "";
                        return (
                          <span
                            key={l}
                            title={`${LOCALE_META[l].short} : ${done ? value : t("adm.missingTranslation")}`}
                            className={cn(
                              "font-mono text-[0.5625rem] uppercase",
                              done ? "text-emerald-300" : "text-paper/25",
                            )}
                          >
                            {LOCALE_META[l].short}
                          </span>
                        );
                      })}
                    </span>
                  </td>
                  <td>
                    <span className={cn("font-mono text-[0.625rem] uppercase", p.active ? "text-emerald-300" : "text-paper/35")}>
                      {p.active ? t("adm.active") : t("adm.inactive")}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-end">
                    <button
                      type="button"
                      onClick={() => startEdit(p.id)}
                      className="font-mono text-[0.625rem] uppercase text-brand hover:underline"
                    >
                      {t("adm.editProduct")}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(p.id, !p.active)}
                      className="ms-3 font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper"
                    >
                      {p.active ? t("adm.deactivate") : t("adm.activate")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* editor */}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="btn btn--ghost btn--sm text-paper disabled:opacity-40">←</button>
          <span className="font-mono text-[0.6875rem] text-paper/60">{page} / {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))} className="btn btn--ghost btn--sm text-paper disabled:opacity-40">→</button>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/70" onClick={() => !busy && setEditing(null)} aria-hidden="true" />
          <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto border border-paper/20 bg-steel p-6 text-paper">
            <div className="mb-4 flex items-start justify-between gap-4">
              <h3 className="font-display text-xl font-semibold text-paper">
                {editing === "new" ? t("adm.newProduct") : t("adm.editProduct")}
              </h3>
              <button
                type="button"
                onClick={() => !busy && setEditing(null)}
                aria-label={t("adm.close")}
                className="text-2xl leading-none text-paper/50 hover:text-paper"
              >
                ×
              </button>
            </div>

            {/* Champs communs aux langues */}
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["code", "adm.code"],
                  ["nsn", "adm.nsn"],
                  ["platform", "adm.platform"],
                  ["material", "adm.material"],
                ] as [keyof Draft, string][]
              ).map(([k, label]) => (
                <div key={k} className="field">
                  <label htmlFor={`f-${k}`} className="text-paper/50">
                    {t(label as "adm.code")}
                  </label>
                  <input
                    id={`f-${k}`}
                    value={String(draft[k] ?? "")}
                    onChange={(e) => set(k, e.target.value as never)}
                    dir={k === "code" || k === "nsn" ? "ltr" : undefined}
                    className="input border-paper/25 bg-ink/50 text-paper"
                  />
                </div>
              ))}
            </div>

            {/* Nom et description, langue par langue */}
            <div className="mt-5 border border-paper/15 bg-ink/40">
              <div className="flex flex-wrap gap-1 border-b border-paper/15 px-2 pt-2" role="tablist">
                {(["tr", "fr", "en", "ar", "ru", "uk"] as Locale[]).map((l) => {
                  const nameKey = `name${cap(l)}` as keyof Draft;
                  const filled = String(draft[nameKey] ?? "").trim() !== "";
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
                      <span
                        className={cn("h-1.5 w-1.5 rounded-full", filled ? "bg-emerald-400" : "bg-paper/25")}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-3 p-3 sm:grid-cols-2">
                {(
                  [
                    [`name${cap(tab)}`, "adm.name"],
                    [`spec${cap(tab)}`, "adm.spec"],
                  ] as [keyof Draft, string][]
                ).map(([k, label]) => (
                  <div key={k} className="field">
                    <label htmlFor={`f-${k}`} className="text-paper/50">
                      {t(label as "adm.code")} · {LOCALE_META[tab].short}
                    </label>
                    {String(k).startsWith("spec") ? (
                      <textarea
                        id={`f-${k}`}
                        rows={4}
                        value={String(draft[k] ?? "")}
                        onChange={(e) => set(k, e.target.value as never)}
                        dir={LOCALE_META[tab].dir}
                        className="input resize-y border-paper/25 bg-ink/50 text-paper"
                      />
                    ) : (
                      <input
                        id={`f-${k}`}
                        value={String(draft[k] ?? "")}
                        onChange={(e) => set(k, e.target.value as never)}
                        dir={LOCALE_META[tab].dir}
                        className="input border-paper/25 bg-ink/50 text-paper"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Image de la fiche : choisie dans la médiathèque ou téléversée */}
            <div className="mt-4 border border-paper/15 bg-ink/40 p-3">
              <p className="mb-2 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">
                {t("adm.image")}
              </p>
              <GalleryFiles files={files} change={setFiles}/>
              <MediaPicker
                value={draft.imageKey}
                onChange={(url) => set("imageKey", url)}
                folder="products"
                inputId="f-imageKey"
              />
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="field">
                <label htmlFor="f-category" className="text-paper/50">
                  {t("adm.category")}
                </label>
                <select
                  id="f-category"
                  value={draft.category}
                  onChange={(e) => set("category", e.target.value)}
                  className="select border-paper/25 bg-ink/50 text-paper"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`cat.cat.${c}` as "cat.cat.mecanique")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="f-min-order" className="text-paper/50">
                  {t("adm.minOrder")}
                </label>
                <input
                  id="f-min-order"
                  type="number"
                  min={1}
                  max={9999}
                  value={draft.minOrderQty}
                  onChange={(e) => set("minOrderQty", Number(e.target.value))}
                  className="input border-paper/25 bg-ink/50 text-paper"
                />
                <p className="mt-1 text-[0.625rem] text-paper/40">{t("adm.minOrderHint")}</p>
              </div>

              <div className="field">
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
            </div>

            <label className="mt-3 flex items-center gap-2 text-xs text-paper/60">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => set("active", e.target.checked)}
                className="h-3.5 w-3.5 accent-[#b8873c]"
              />
              {t("adm.active")}
            </label>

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
      <ProductQuickView code={productCode} onClose={() => setProductCode(null)} />
    </AdminShell>
  );
}
