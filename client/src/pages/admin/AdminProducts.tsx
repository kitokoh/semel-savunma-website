import {GalleryFiles,useGalleryUpload} from "@/components/GalleryFiles";
import { useState } from "react";
import { useSearchParams } from "wouter";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { useAuth } from "@/_core/useAuth";
import { MediaPicker } from "@/components/MediaPicker";
import { LOCALE_META, type Locale } from "@/i18n/dictionary";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import { cn } from "@/lib/utils";
import { ProductQuickView } from "@/components/ProductQuickView";
import { PriceEditor, type PriceProduct } from "@/components/PriceEditor";
import { StudioButtons } from "./CatalogueStudio";
import { downloadBase64File } from "@/lib/downloadXlsx";
import { familyVisualKey } from "../../../../shared/catalogue-visuals";
import type { ImageAuditStatus, SeoIssue } from "../../../../shared/catalogue-audit";
import { canActivateProduct, catalogueCompleteness } from "../../../../shared/product-translations";
import { catalogueAdminCopy } from "@/components/catalogue-admin-copy";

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
const LOCALES_ORDER: Locale[] = ["tr", "fr", "en", "ar", "ru", "uk"];
const IMAGE_STATUSES_FILTER: (ImageAuditStatus | "all")[] = ["all", "brand", "unverified", "unknown", "review", "missing", "family"];

/** Libellés d'état de provenance, partagés entre le filtre et les cartes de l'audit. */
export const IMAGE_STATUS_COPY: Record<ImageAuditStatus, { label: string; action: string }> = {
  missing: { label: "adm.imgMissing", action: "adm.imgActionMissing" },
  family: { label: "adm.imgFamily", action: "adm.imgActionFamily" },
  brand: { label: "adm.imgBrand", action: "adm.imgActionBrand" },
  unverified: { label: "adm.imgUnverified", action: "adm.imgActionUnverified" },
  unknown: { label: "adm.imgUnknown", action: "adm.imgActionUnknown" },
  review: { label: "adm.imgReview", action: "adm.imgActionReview" },
};

/** Libellé lisible d'un champ SEO manquant dans l'écran admin (traduit). */
export function seoIssueCopy(issue: SeoIssue, t: (key: string) => string): string {
  if (issue.startsWith("name")) {
    const locale = issue.slice(4).toLowerCase() as Locale;
    return `${t("adm.fieldName")} ${LOCALE_META[locale]?.short ?? issue.slice(4)}`;
  }
  if (issue === "description") return t("adm.fieldDescription");
  if (issue === "nsn") return "NSN";
  if (issue === "partNumber") return "P/N";
  if (issue === "category") return t("adm.category");
  if (issue === "platform") return t("adm.platform");
  if (issue === "photo") return t("adm.photo");
  return t("adm.seoReferenceName");
}

/** Petite vignette de ligne admin, avec repli sur le visuel de famille. */
export function AdminProductThumb({ src, category }: { src?: string | null; category: string }) {
  const [failed, setFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const fallback = familyVisualKey(category);
  const shown = src && !failed ? src : fallback && !fallbackFailed ? fallback : null;
  return (
    <span className="inline-flex size-10 shrink-0 items-center justify-center overflow-hidden rounded border border-paper/15 bg-ink/40" aria-hidden="true">
      {shown ? (
        <img
          src={shown}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-contain"
          onError={() => {
            if (src && !failed) setFailed(true);
            else setFallbackFailed(true);
          }}
        />
      ) : (
        <span className="text-[0.625rem] text-paper/30">—</span>
      )}
    </span>
  );
}

/** `tr` → `Tr`, pour composer les noms de champs `nameFr`, `specAr`… */
const cap = (l: Locale) => (l.charAt(0).toUpperCase() + l.slice(1)) as "Fr" | "En" | "Ar" | "Tr" | "Ru" | "Uk";

export default function AdminProducts() {
  const { t, locale } = useI18n();
  const copy = catalogueAdminCopy(locale);
  const { user } = useAuth();
  // Seul un administrateur (le rôle que le routeur accepte) voit l'accès au
  // tarif dans le détail produit ; les autres rôles gardent la fiche seule.
  const canPrice = user?.role === "admin";
  // La recherche globale de l'accueil admin ouvre cette page avec `?q=<code>`.
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(() => (params.get("q") ?? "").trim());
  const [productCode, setProductCode] = useState<string | null>(null);
  // Fiche pour laquelle un tarif est en cours de saisie (modale de l'éditeur
  // partagé `PriceEditor`). Les filtres et la pagination restent en place.
  const [priceFor, setPriceFor] = useState<string | null>(null);
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [imageStatus, setImageStatus] = useState<"all" | "present" | "missing">("all");
  const [categorySlug, setCategorySlug] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  // Liste bornée : 25 fiches au démarrage, jamais le catalogue entier.
  const PAGE_SIZE_MAX = 100;
  const pageSizeQuery = Math.min(PAGE_SIZE_MAX, Math.max(1, pageSize));
  // Langue dont le nom ou la description manque sur la fiche : « toutes les langues » par défaut.
  const [missing, setMissing] = useState<"" | Locale>("");
  const [missingField, setMissingField] = useState<"name" | "description">("name");
  const [panel, setPanel] = useState<"none" | "images" | "seo">("none");
  const [imageAuditStatus, setImageAuditStatus] = useState<ImageAuditStatus | "all">("all");
  const [imageAuditPage, setImageAuditPage] = useState(1);
  const [seoAuditPage, setSeoAuditPage] = useState(1);
  const list = trpc.products.adminPaged.useQuery({
    term: search || undefined,
    status,
    imageStatus,
    categorySlug: categorySlug || undefined,
    missing: missing || undefined,
    missingField: missing ? missingField : undefined,
    page,
    pageSize: pageSizeQuery,
  });
  const stats = trpc.products.translationStats.useQuery();
  const categories = trpc.products.categories.useQuery();
  const imageAudit = trpc.products.imageAudit.useQuery(
    { status: imageAuditStatus, page: imageAuditPage, pageSize: 25 },
    { enabled: panel === "images" },
  );
  const seoAudit = trpc.products.seoAudit.useQuery(
    { page: seoAuditPage, pageSize: 25 },
    { enabled: panel === "seo" },
  );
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
  const exportSeoAudit = trpc.products.exportSeoAudit.useMutation({
    onSuccess: (result) => {
      downloadBase64File(result.filename, result.base64);
      setMsg({ ok: true, text: t("adm.seoExported") });
    },
    onError: (error) => setMsg({ ok: false, text: error.message || t("adm.exportError") }),
  });
  const rows = list.data?.items ?? [];
  // Fiche dont le tarif est en cours de saisie, lue dans la page affichée :
  // aucune requête supplémentaire, la fiche ouverte reste la même.
  const pricedProduct = priceFor ? rows.find((r) => r.id === priceFor) : undefined;
  const pricedProductRef: PriceProduct | null = pricedProduct
    ? {
        id: pricedProduct.id,
        code: pricedProduct.code,
        nsn: pricedProduct.nsn ?? null,
        partNumber: pricedProduct.partNumber ?? null,
        name: pickLocalized(pricedProduct, "name", locale),
        imageKey: pricedProduct.previewImageKey ?? pricedProduct.imageKey ?? null,
        category: pricedProduct.category,
        active: pricedProduct.active,
      }
    : null;
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSizeQuery));
  const busy = saving || create.isPending || update.isPending;
  const advancedFilterCount = [imageStatus !== "all", missing !== "", categorySlug !== "", pageSize !== 25]
    .filter(Boolean).length;
  const hasActiveFilters = search.trim() !== "" || status !== "all" || imageStatus !== "all"
    || missing !== "" || categorySlug !== "";

  function startEdit(id: string, initialLocale?: Locale) {
    const p = rows.find((r) => r.id === id);
    if (!p) return;
    setFiles([]);setEditing(id);
    setMsg(null);
    if (initialLocale) setTab(initialLocale);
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
    const activating = payload.active && (editing === "new" || rows.find(p => p.id === editing)?.active === false);
    if (activating && !canActivateProduct(payload)) {
      setMsg({ ok: false, text: t("adm.incomplete") });
      return;
    }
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
    if (active) {
      const p = rows.find((r) => r.id === id);
      if (!p || !canActivateProduct(p)) {
        if (p) startEdit(p.id);
        setMsg({ ok: false, text: t("adm.incomplete") });
        return;
      }
    }
    update.mutate({ id, patch: { active } },{onSuccess:()=>{list.refetch();stats.refetch()}});
  }

  function togglePanel(next: "images" | "seo") {
    setPanel((current) => (current === next ? "none" : next));
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const localeCoverage = (values: { tr: number; fr: number; en: number; ar: number; ru: number; uk: number } | undefined) =>
    values
      ? LOCALES_ORDER.map((l) => `${LOCALE_META[l].short} ${values[l]}/${stats.data?.total ?? 0}`).join(" · ")
      : "…";

  return (
    <AdminShell>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="min-w-0 font-display text-lg font-semibold text-paper sm:text-xl">{t("adm.productsTitle")}</h2>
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

      <details className="mb-3 border border-paper/10 bg-ink/20 px-3 py-2 text-paper">
        <summary className="cursor-pointer text-xs text-paper/60">{copy.more}</summary>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StudioButtons />
          <button
            type="button"
            onClick={() => togglePanel("images")}
            aria-expanded={panel === "images"}
            className={cn("btn btn--ghost btn--sm text-paper", panel === "images" && "border-brand-soft/60 text-brand-soft")}
          >
            {t("adm.imageAudit")}
          </button>
          <button
            type="button"
            onClick={() => togglePanel("seo")}
            aria-expanded={panel === "seo"}
            className={cn("btn btn--ghost btn--sm text-paper", panel === "seo" && "border-brand-soft/60 text-brand-soft")}
          >
            {t("adm.seoAudit")}
          </button>
        </div>
        <p className="mt-2 max-w-3xl text-xs text-paper/50">{t("adm.productsSub")}</p>
        <p className="mt-1 font-mono text-[0.6875rem] text-paper/45">
          {t("adm.translationsCoverage")} · {stats.data ? localeCoverage(stats.data) : "…"}
        </p>
        <p className="mt-0.5 font-mono text-[0.6875rem] text-paper/40">
          {t("adm.spec")} · {stats.data ? localeCoverage(stats.data.descriptions) : "…"}
        </p>
      </details>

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

      {/* Barre compacte : recherche et actif/inactif toujours visibles, le reste replié. */}
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder={t("adm.searchProducts")}
          aria-label={t("adm.searchProducts")}
          dir="auto"
          autoComplete="off"
          className="input min-w-0 flex-1 border-paper/25 bg-ink/50 text-paper sm:max-w-xs"
        />
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value as "all" | "active" | "inactive"); setPage(1); }}
          aria-label={t("acc.status")}
          className="select w-auto border-paper/25 bg-ink/50 text-paper"
        >
          <option value="all">{t("adm.filterAll")}</option>
          <option value="active">{t("adm.active")}</option>
          <option value="inactive">{t("adm.inactive")}</option>
        </select>
        <button
          type="button"
          onClick={() => setShowFilters((open) => !open)}
          aria-expanded={showFilters}
          aria-controls="catalogue-advanced-filters"
          className="btn btn--ghost btn--sm text-paper"
        >
          {t("adm.filters")}
          {advancedFilterCount > 0 && (
            <span className="ms-1 rounded-full bg-brand-soft/20 px-1.5 font-mono text-[0.625rem] text-brand-soft">{advancedFilterCount}</span>
          )}
        </button>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch(""); setStatus("all"); setImageStatus("all");
              setMissing(""); setCategorySlug(""); setMissingField("name"); setPage(1);
              if (params.has("q")) {
                const next = new URLSearchParams(params);
                next.delete("q");
                setParams(next, { replace: true });
              }
            }}
            className="btn btn--ghost btn--sm text-paper/70"
          >
            {t("cat.clearFilters")}
          </button>
        )}
        <span className="font-mono text-[0.6875rem] text-paper/40">{total} {t("adm.results")}</span>
      </div>
      {showFilters && (
        <div id="catalogue-advanced-filters" className="mb-4 flex flex-wrap items-center gap-2 border border-paper/15 bg-ink/30 p-2">
          <label className="flex items-center gap-2 text-xs text-paper/60">
            <span>{t("adm.imageStatus")}</span>
            <select value={imageStatus} onChange={(e) => { setImageStatus(e.target.value as typeof imageStatus); setPage(1); }} className="select w-auto border-paper/25 bg-ink/50 text-paper">
              <option value="all">{t("adm.anyImage")}</option>
              <option value="present">{t("adm.withImage")}</option>
              <option value="missing">{t("adm.withoutImage")}</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-paper/60">
            <span>{t("adm.missingField")}</span>
            <select value={missingField} onChange={(e) => { setMissingField(e.target.value as typeof missingField); setPage(1); }} className="select w-auto border-paper/25 bg-ink/50 text-paper">
              <option value="name">{t("adm.fieldName")}</option>
              <option value="description">{t("adm.fieldDescription")}</option>
            </select>
          </label>
          <select
            value={missing}
            onChange={(e) => { setMissing(e.target.value as "" | Locale); setPage(1); }}
            className="select w-auto border-paper/25 bg-ink/50 text-paper"
            aria-label={t("adm.missingTranslation")}
          >
            <option value="">{t("adm.allLanguages")}</option>
            {LOCALES_ORDER.map((l) => (
              <option key={l} value={l}>
                {t("adm.missingTranslation")} · {LOCALE_META[l].short}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs text-paper/60">
            <span>{t("adm.category")}</span>
            <select value={categorySlug} onChange={(e) => { setCategorySlug(e.target.value); setPage(1); }} className="select w-auto max-w-56 border-paper/25 bg-ink/50 text-paper">
              <option value="">{t("adm.filterAll")}</option>
              {(categories.data ?? []).map((category) => (
                <option key={category.slug} value={category.slug}>
                  {pickLocalized(category, "name", locale) || category.nameFr}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-paper/60">
            <span>{t("cat.pageSize")}</span>
            <select aria-label={t("cat.pageSize")} value={pageSize} onChange={(event) => { setPageSize(Math.min(PAGE_SIZE_MAX, Math.max(1, Number(event.target.value) || 25))); setPage(1); }} className="select w-auto border-paper/25 bg-ink/50 text-paper">
              {[25, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
        </div>
      )}

      {panel === "images" && (
        <section className="mb-4 border border-paper/15 bg-steel p-4 text-paper" aria-label={t("adm.imageAudit")}>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg text-paper">{t("adm.imageAudit")}</h3>
              <p className="mt-0.5 max-w-3xl text-xs text-paper/50">{t("adm.imageAuditHint")}</p>
            </div>
            <button type="button" onClick={() => setPanel("none")} aria-label={t("adm.close")} className="text-xl leading-none text-paper/50 hover:text-paper">×</button>
          </div>
          {imageAudit.isLoading && <Spinner label={t("adm.loading")} />}
          {imageAudit.isError && <p role="alert" className="text-sm text-red-300">{imageAudit.error.message}</p>}
          {imageAudit.isSuccess && (
            <>
              <div className="mb-3 flex flex-wrap gap-2">
                {IMAGE_STATUSES_FILTER.map((value) => {
                  const count = value === "all" ? imageAudit.data.totalActive : imageAudit.data.counts[value];
                  const copy = value === "all" ? t("adm.filterAll") : t(IMAGE_STATUS_COPY[value].label);
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={imageAuditStatus === value}
                      onClick={() => { setImageAuditStatus(value); setImageAuditPage(1); }}
                      className={cn(
                        "rounded-md border px-2.5 py-1.5 text-start font-mono text-[0.6875rem]",
                        imageAuditStatus === value ? "border-brand-soft/60 bg-brand-soft/10 text-brand-soft" : "border-paper/15 text-paper/60 hover:border-paper/30",
                      )}
                    >
                      <b className="me-1.5 text-paper">{count}</b>{copy}
                    </button>
                  );
                })}
              </div>
              {imageAudit.data.items.length === 0 ? (
                <p className="text-sm text-paper/45">{t("adm.imageAuditEmpty")}</p>
              ) : (
                <div className="overflow-x-auto border border-paper/10">
                  <table className="dtable text-paper">
                    <thead>
                      <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                        <th>{t("adm.photo")}</th>
                        <th>{t("adm.code")}</th>
                        <th>{t("adm.imageSource")}</th>
                        <th>{t("acc.status")}</th>
                        <th>{t("adm.imageAction")}</th>
                      </tr>
                    </thead>
                    <tbody className="[&>tr]:border-paper/10">
                      {imageAudit.data.items.map((item) => (
                        <tr key={item.code}>
                          <td><AdminProductThumb src={item.imageKey} category="" /></td>
                          <td className="whitespace-nowrap font-mono text-[0.75rem] text-brand" dir="ltr">
                            {item.code}
                            {item.nsn && <span className="block text-[0.625rem] text-paper/40">{item.nsn}</span>}
                          </td>
                          <td className="text-xs">
                            <span className="text-paper/80">{item.source}</span>
                            <span className="block text-[0.625rem] text-paper/40">{item.licence}</span>
                          </td>
                          <td className="text-xs">{t(IMAGE_STATUS_COPY[item.status].label)}</td>
                          <td className="max-w-md text-xs text-paper/60">{t(IMAGE_STATUS_COPY[item.status].action)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {imageAudit.data.total > imageAudit.data.pageSize && (
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button type="button" disabled={imageAuditPage <= 1} onClick={() => setImageAuditPage((p) => Math.max(1, p - 1))} className="btn btn--ghost btn--sm text-paper disabled:opacity-40">←</button>
                  <span className="font-mono text-[0.6875rem] text-paper/60">{imageAuditPage} / {Math.max(1, Math.ceil(imageAudit.data.total / imageAudit.data.pageSize))}</span>
                  <button type="button" disabled={imageAuditPage >= Math.ceil(imageAudit.data.total / imageAudit.data.pageSize)} onClick={() => setImageAuditPage((p) => p + 1)} className="btn btn--ghost btn--sm text-paper disabled:opacity-40">→</button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {panel === "seo" && (
        <section className="mb-4 border border-paper/15 bg-steel p-4 text-paper" aria-label={t("adm.seoAudit")}>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg text-paper">{t("adm.seoAudit")}</h3>
              <p className="mt-0.5 max-w-3xl text-xs text-paper/50">{t("adm.seoAuditHint")}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportSeoAudit.mutate()}
                disabled={exportSeoAudit.isPending || seoAudit.isLoading || seoAudit.isError}
                className="btn btn--ghost btn--sm text-paper disabled:opacity-40"
              >
                {exportSeoAudit.isPending ? t("adm.loading") : t("adm.seoExport")}
              </button>
              <button type="button" onClick={() => setPanel("none")} aria-label={t("adm.close")} className="text-xl leading-none text-paper/50 hover:text-paper">×</button>
            </div>
          </div>
          {seoAudit.isLoading && <Spinner label={t("adm.loading")} />}
          {seoAudit.isError && <p role="alert" className="text-sm text-red-300">{seoAudit.error.message}</p>}
          {seoAudit.isSuccess && (
            <>
              <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="border border-paper/15 bg-ink/30 px-3 py-2">
                  <b className="block font-display text-xl text-paper">{seoAudit.data.totalActive}</b>
                  <span className="text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">{t("adm.seoActiveProducts")}</span>
                </div>
                <div className="border border-paper/15 bg-ink/30 px-3 py-2">
                  <b className="block font-display text-xl text-paper">{seoAudit.data.totalWithIssues}</b>
                  <span className="text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">{t("adm.seoAffectedProducts")}</span>
                </div>
                <div className="border border-paper/15 bg-ink/30 px-3 py-2 sm:col-span-2">
                  <span className="block text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">{t("adm.seoNameMissing")}</span>
                  <span className="mt-1 block font-mono text-[0.6875rem] text-paper/75">
                    {LOCALES_ORDER.map((l) => `${LOCALE_META[l].short} ${seoAudit.data.counts[`name${cap(l)}` as SeoIssue] ?? 0}`).join(" · ")}
                  </span>
                </div>
                {([
                  ["description", "adm.seoDescriptionMissing"],
                  ["nsn", "adm.seoNsnMissing"],
                  ["partNumber", "adm.seoPartNumberMissing"],
                  ["category", "adm.seoCategoryMissing"],
                  ["platform", "adm.seoPlatformMissing"],
                  ["photo", "adm.seoPhotoMissing"],
                  ["referenceName", "adm.seoReferenceName"],
                ] as [SeoIssue, string][]).map(([key, label]) => (
                  <div key={key} className="flex items-baseline justify-between gap-2 border border-paper/15 bg-ink/30 px-3 py-2">
                    <span className="text-xs text-paper/60">{t(label)}</span>
                    <b className="font-mono text-sm text-paper">{seoAudit.data.counts[key] ?? 0}</b>
                  </div>
                ))}
              </div>
              {seoAudit.data.items.length === 0 ? (
                <p className="text-sm text-emerald-300">{t("adm.seoNone")}</p>
              ) : (
                <div className="overflow-x-auto border border-paper/10">
                  <table className="dtable text-paper">
                    <thead>
                      <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                        <th>{t("adm.code")}</th>
                        <th>NSN / P/N</th>
                        <th>{t("adm.name")}</th>
                        <th>{t("adm.seoMissingFields")}</th>
                      </tr>
                    </thead>
                    <tbody className="[&>tr]:border-paper/10">
                      {seoAudit.data.items.map((item) => (
                        <tr key={item.code}>
                          <td className="whitespace-nowrap font-mono text-[0.75rem] text-brand" dir="ltr">{item.code}</td>
                          <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/60" dir="ltr">
                            {[item.nsn, item.partNumber].filter(Boolean).join(" / ") || "—"}
                          </td>
                          <td className="max-w-xs truncate text-sm text-paper/85">{item.nameFr}</td>
                          <td>
                            <span className="flex flex-wrap gap-1">
                              {item.issues.map((issue) => (
                                <span key={issue} className="rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[0.625rem] text-amber-200">
                                  {seoIssueCopy(issue, t)}
                                </span>
                              ))}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {seoAudit.data.totalWithIssues > seoAudit.data.pageSize && (
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button type="button" disabled={seoAuditPage <= 1} onClick={() => setSeoAuditPage((p) => Math.max(1, p - 1))} className="btn btn--ghost btn--sm text-paper disabled:opacity-40">←</button>
                  <span className="font-mono text-[0.6875rem] text-paper/60">{seoAuditPage} / {Math.max(1, Math.ceil(seoAudit.data.totalWithIssues / seoAudit.data.pageSize))}</span>
                  <button type="button" disabled={seoAuditPage >= Math.ceil(seoAudit.data.totalWithIssues / seoAudit.data.pageSize)} onClick={() => setSeoAuditPage((p) => p + 1)} className="btn btn--ghost btn--sm text-paper disabled:opacity-40">→</button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {list.isLoading && <Spinner label={t("adm.loading")} />}

      {list.isSuccess && rows.length === 0 && (
        <EmptyState
          title={t(hasActiveFilters ? "adm.noResults" : "adm.noProducts")}
          hint={hasActiveFilters ? undefined : t("adm.noProductsHint")}
        />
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
                    <span className="flex items-center gap-2">
                      <AdminProductThumb src={p.previewImageKey} category={p.category} />
                      <button type="button" onClick={() => setProductCode(p.code)} className="hover:underline" aria-label={`${t("detail.open")} ${p.code}`}>
                        {p.code}
                      </button>
                    </span>
                  </td>
                  <td className="max-w-[18rem]">
                    <p className="truncate text-sm text-paper/85" dir="auto">{pickLocalized(p, "name", locale)}</p>
                    <p className="font-mono text-[0.625rem] text-paper/40" dir="ltr">
                      {p.nsn ?? "—"}
                    </p>
                  </td>
                  <td className="text-[0.6875rem] text-paper/60">{t(`cat.cat.${p.category}` as "cat.cat.mecanique")}</td>
                  <td className="text-[0.6875rem] text-paper/60">{p.platform}</td>
                  <td>
                    <span className="flex flex-wrap gap-1.5">
                      {LOCALES_ORDER.map((l) => {
                        const nameValue = p[`name${cap(l)}` as "nameFr"];
                        const specValue = p[`spec${cap(l)}` as "specFr"];
                        const nameDone = typeof nameValue === "string" && nameValue.trim() !== "";
                        const specDone = typeof specValue === "string" && specValue.trim() !== "";
                        return (
                          <button
                            type="button"
                            key={l}
                            onClick={() => startEdit(p.id, l)}
                            aria-label={`${t("adm.editProduct")} ${p.code} · ${LOCALE_META[l].short}`}
                            title={`${LOCALE_META[l].short} — ${t("adm.name")} : ${nameDone ? "✓" : t("adm.missingTranslation")} · ${t("adm.spec")} : ${specDone ? "✓" : t("adm.missingTranslation")}`}
                            className="flex flex-col items-center gap-0.5 rounded px-0.5 hover:bg-paper/10"
                          >
                            <span className={cn("font-mono text-[0.5625rem] uppercase", nameDone ? "text-emerald-300" : "text-amber-300/80")}>
                              {LOCALE_META[l].short}
                            </span>
                            <span className="flex gap-0.5" aria-hidden="true">
                              <span className={cn("h-1 w-1 rounded-full", nameDone ? "bg-emerald-400" : "bg-amber-400/80")} />
                              <span className={cn("h-1 w-1 rounded-full", specDone ? "bg-sky-400" : "bg-paper/20")} />
                            </span>
                          </button>
                        );
                      })}
                    </span>
                  </td>
                  <td>
                    <span className={cn("font-mono text-[0.625rem] uppercase", p.active ? "text-emerald-300" : "text-paper/35")}>
                      {p.active ? t("adm.active") : t("adm.inactive")}
                    </span>
                    {!catalogueCompleteness(p).ok && (
                      <span className="ms-2 rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[0.5625rem] text-amber-200">
                        {t("adm.incomplete")}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-end">
                    <button
                      type="button"
                      onClick={() => startEdit(p.id)}
                      className="font-mono text-[0.625rem] uppercase text-brand hover:underline"
                    >
                      {t("adm.editProduct")}
                    </button>
                    {canPrice && (
                      <button
                        type="button"
                        onClick={() => setPriceFor(p.id)}
                        className="ms-3 font-mono text-[0.625rem] uppercase text-brand-soft hover:underline"
                        aria-label={`${t("adm.priceAdd")} ${p.code}`}
                      >
                        {t("adm.priceAdd")}
                      </button>
                    )}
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
          <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto border border-paper/20 bg-steel p-4 text-paper sm:p-6">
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
              <div className="flex flex-wrap gap-1 overflow-x-auto border-b border-paper/15 px-2 pt-2" role="tablist">
                {LOCALES_ORDER.map((l) => {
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
                        "-mb-px flex items-center gap-1.5 border-b-2 px-2 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors sm:px-3",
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

      {/* Tarif depuis la fiche : même éditeur que la page Prix, fiche imposée.
          Les filtres, la page et la taille de page restent ceux de la liste. */}
      {canPrice && pricedProductRef && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={t("adm.priceAdd")}>
          <div className="absolute inset-0 bg-ink/70" onClick={() => setPriceFor(null)} aria-hidden="true" />
          <div className="relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto border border-paper/20 bg-steel p-4 text-paper sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-4">
              <h3 className="font-display text-xl font-semibold text-paper">{t("adm.priceAdd")}</h3>
              <button
                type="button"
                onClick={() => setPriceFor(null)}
                aria-label={t("adm.close")}
                className="text-2xl leading-none text-paper/50 hover:text-paper"
              >
                ×
              </button>
            </div>
            <PriceEditor
              lockedProduct={pricedProductRef}
              onSaved={() => setPriceFor(null)}
            />
          </div>
        </div>
      )}
    </AdminShell>
  );
}
