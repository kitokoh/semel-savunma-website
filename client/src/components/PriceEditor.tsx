import { useEffect, useId, useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";
import { priceReferenceLabel, priceSearchState } from "../../../shared/price-term";

/**
 * Éditeur de tarif partagé entre la page Prix et le détail produit du
 * catalogue. Un administrateur renseigne une période tarifaire pour une
 * référence précise : le prix reste privé tant que « Visible publiquement »
 * n'est pas coché.
 *
 * Aucune donnée de prix n'est chargée ici : les produits proposés sont des
 * fiches de catalogue (vignette, code, NSN, P/N, désignation), lues par pages
 * bornées depuis `priceSearch.search` — qui cherche dans le catalogue et
 * propose donc aussi une pièce jamais tarifée — ou depuis les lignes du
 * catalogue déjà affichées. La recherche est différée de 300 ms.
 */

export type PriceCurrency = "EUR" | "TRY" | "USD" | "GBP";
export const PRICE_CURRENCIES: readonly PriceCurrency[] = ["EUR", "TRY", "USD", "GBP"] as const;

export type PriceProduct = {
  id: string;
  code: string;
  nsn?: string | null;
  partNumber?: string | null;
  name?: string | null;
  imageKey?: string | null;
  category?: string | null;
  active?: boolean | null;
};

type PriceDraft = {
  productCode: string;
  amount: string;
  currency: PriceCurrency;
  validFrom: string;
  validUntil: string;
  note: string;
  publicVisible: boolean;
  sampleAmount: string;
  minQty: string;
};

/** Date commerciale en Türkiye, comme la sélection du prix public et du devis. */
export const businessDay = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date());

export const priceIssues = {
  fr: ["Plusieurs pièces correspondent. Choisissez la référence exacte.", "Un tarif dans cette devise couvre déjà tout ou partie de la période.", "Fiche inactive"],
  en: ["Several parts match. Select the exact reference.", "A price in this currency already covers some or all of the period.", "Inactive item"],
  tr: ["Birden fazla parça bulundu. Doğru referansı seçin.", "Bu para biriminde seçilen tarihlerle çakışan bir fiyat var.", "Pasif ürün"],
  ar: ["توجد عدة قطع مطابقة. اختر المرجع الدقيق.", "يوجد سعر بهذه العملة يتداخل مع الفترة المحددة.", "منتج غير نشط"],
  ru: ["Найдено несколько деталей. Выберите точный код.", "Уже есть цена в этой валюте на часть периода или весь период.", "Неактивная позиция"],
  uk: ["Знайдено кілька деталей. Виберіть точний код.", "Для цієї валюти вже є ціна на весь період або його частину.", "Неактивна позиція"],
} as const;

/** Vignette du sélecteur, repli sur un tiret quand l'image manque ou casse. */
function PriceProductThumb({ src }: { src?: string | null }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded border border-paper/15 bg-ink/40 text-[0.625rem] text-paper/30" aria-hidden="true">
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-contain" onError={() => setFailed(true)} />
      ) : (
        "—"
      )}
    </span>
  );
}

const EMPTY_DRAFT = (today: string, productCode = ""): PriceDraft => ({
  productCode,
  amount: "",
  currency: "EUR",
  validFrom: today,
  validUntil: "",
  note: "",
  publicVisible: false,
  sampleAmount: "",
  minQty: "",
});

/** Déplacement clavier dans la liste de suggestions, borné aux lignes visibles. */
export function movePriceOption(current: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, current + delta));
}

/** Sélecteur de référence : produits récents à l'ouverture, suggestions dès la frappe. */
export function PriceProductPicker({
  value,
  onChange,
  recentProducts,
  initialTerm = "",
}: {
  value: PriceProduct | null;
  onChange: (row: PriceProduct) => void;
  /** Lignes déjà affichées par l'appelant (page catalogue) : aucune requête. */
  recentProducts?: PriceProduct[];
  initialTerm?: string;
}) {
  const { t } = useI18n();
  const [term, setTerm] = useState(initialTerm);
  const [debounced, setDebounced] = useState(initialTerm.trim());
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const baseId = useId();
  const fieldId = `${baseId}-search`;
  const listId = `${baseId}-list`;

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(term.trim()), 300);
    return () => window.clearTimeout(id);
  }, [term]);

  // Nouvelle frappe : la désignation clavier repart du premier résultat.
  useEffect(() => { setActiveIndex(0); }, [term]);

  const { queryTerm, settled } = priceSearchState(term, debounced);
  // Requête différée : `enabled` reste faux tant que la saisie n'est pas
  // stabilisée. `priceSearch` cherche dans les fiches du catalogue (code, code
  // stock, NSN, P/N, désignation) et non dans les tarifs existants : une pièce
  // jamais tarifée est donc proposée. Le serveur borne à 8 lignes.
  const suggestions = trpc.priceSearch.search.useQuery(
    { term: queryTerm || undefined },
    { enabled: open && settled, staleTime: 15_000 },
  );

  const rows: PriceProduct[] = useMemo(() => {
    if (!settled) return [];
    if (recentProducts?.length && !queryTerm) return recentProducts;
    return (suggestions.data ?? []).slice(0, 8).map((row) => ({
      id: row.id,
      code: row.code,
      nsn: row.nsn,
      partNumber: row.partNumber,
      name: row.name,
      imageKey: row.imageKey ?? null,
      category: row.category ?? null,
      active: row.active ?? true,
    }));
  }, [queryTerm, recentProducts, settled, suggestions.data]);
  const activeIndexSafe = movePriceOption(activeIndex, 0, rows.length);
  const activeRow = rows[activeIndexSafe];

  return (
    <div className="min-w-0 sm:col-span-2 lg:col-span-6">
      <label htmlFor={fieldId} className="text-xs text-paper/60">
        {t("adm.pricePickProduct")}
      </label>
      <input
        id={fieldId}
        type="search"
        value={term}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
          if (value) onChange({ ...value, id: "", code: "" });
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActiveIndex((i) => movePriceOption(i, 1, rows.length));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setActiveIndex((i) => movePriceOption(i, -1, rows.length));
          } else if (e.key === "Home" && open && rows.length) {
            e.preventDefault();
            setActiveIndex(0);
          } else if (e.key === "End" && open && rows.length) {
            e.preventDefault();
            setActiveIndex(rows.length - 1);
          } else if (e.key === "Enter" && open && activeRow) {
            e.preventDefault();
            onChange(activeRow);
            setOpen(false);
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            setOpen(false);
          }
        }}
        placeholder={t("adm.priceSearchHint")}
        autoComplete="off"
        className="input mt-1 w-full min-w-0 border-paper/20 bg-ink text-paper"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open && rows.length > 0}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && activeRow ? `${listId}-${activeRow.id}` : undefined}
      />
      {open && (
        <div className="mt-2 border border-paper/15 bg-ink/40">
          <p className="border-b border-paper/10 px-3 py-2 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-paper/45" role="status" aria-live="polite">
            {queryTerm ? t("adm.priceResults") : t("adm.priceRecent")}
          </p>
          {(!settled || suggestions.isLoading) && <p className="px-3 py-2 text-sm text-paper/50">{t("adm.loading")}</p>}
          {settled && suggestions.isError && <p role="alert" className="px-3 py-2 text-sm text-red-300">{suggestions.error.message}</p>}
          {settled && !suggestions.isLoading && !suggestions.isError && rows.length === 0 && (
            <p className="px-3 py-2 text-sm text-paper/45">{t("adm.priceNoResults")}</p>
          )}
          {rows.length > 0 && (
            <ul id={listId} role="listbox" aria-label={t("adm.pricePickProduct")} className="max-h-64 overflow-y-auto">
              {rows.map((row, index) => (
                <li key={row.id} role="none">
                  <button
                    type="button"
                    role="option"
                    id={`${listId}-${row.id}`}
                    aria-selected={value?.id === row.id}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => {
                      onChange(row);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-2 text-start text-sm text-paper/85 hover:bg-paper/5",
                      index === activeIndexSafe && "bg-paper/5",
                      value?.id === row.id && "bg-brand-soft/10 text-paper",
                    )}
                  >
                    <PriceProductThumb src={row.imageKey} />
                    <span className="min-w-0">
                      <span className="block font-mono text-xs text-brand-soft" dir="ltr">{row.code}</span>
                      <span className="block truncate text-xs text-paper/55" dir="ltr">
                        {[row.nsn, row.partNumber].filter(Boolean).join(" · ") || "—"}
                      </span>
                      <span className="block truncate text-xs text-paper/70" dir="auto">{row.name || "—"}</span>
                    </span>
                    {row.active === false && (
                      <span className="ms-auto rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[0.5625rem] text-amber-200">
                        {t("adm.priceInactive")}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Éditeur de tarif.
 *
 * `lockedProduct` : la fiche est imposée (détail produit), la référence ne se
 * choisit pas. `onSaved` prévient l'appelant que la liste a changé.
 */
export function PriceEditor({
  lockedProduct,
  recentProducts,
  initialSearch = "",
  onSaved,
  className,
}: {
  lockedProduct?: PriceProduct | null;
  recentProducts?: PriceProduct[];
  initialSearch?: string;
  onSaved?: () => void;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const messages = priceIssues[locale];
  const today = businessDay();
  const [picked, setPicked] = useState<PriceProduct | null>(lockedProduct ?? null);
  const [chosen, setChosen] = useState("");
  const [ambiguous, setAmbiguous] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [draft, setDraft] = useState<PriceDraft>(() => EMPTY_DRAFT(today, lockedProduct?.code ?? ""));
  const utils = trpc.useUtils();
  const candidates = trpc.commercialPrices.candidates.useQuery({ term: ambiguous }, { enabled: !!ambiguous });

  // La fiche imposée change (autre produit ouvert) : on repart de sa référence.
  useEffect(() => {
    if (!lockedProduct) return;
    setPicked(lockedProduct);
    setChosen("");
    setAmbiguous("");
    setFeedback(null);
    setDraft((v) => ({ ...v, productCode: lockedProduct.code }));
  }, [lockedProduct]);

  const create = trpc.commercialPrices.create.useMutation({
    onSuccess: () => {
      setFeedback({ ok: true, text: t("adm.priceSaved") });
      setAmbiguous("");
      setChosen("");
      if (!lockedProduct) setPicked(null);
      setDraft(() => EMPTY_DRAFT(today, lockedProduct?.code ?? ""));
      void utils.commercialPrices.list.invalidate();
      onSaved?.();
    },
    onError: (e, input) => {
      if (e.message === "PRICE_REFERENCE_AMBIGUOUS") {
        setAmbiguous(input.productCode.trim());
        setChosen("");
        setFeedback(null);
      } else {
        setFeedback({ ok: false, text: e.message === "PRICE_PERIOD_CONFLICT" ? messages[1] : e.message });
      }
    },
  });

  const productCode = (lockedProduct?.code ?? picked?.code ?? "").trim();
  const busy = create.isPending;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    if (!productCode) {
      setFeedback({ ok: false, text: t("adm.pricePickProduct") });
      return;
    }
    // La fin de validité doit rester postérieure au début (même règle que le
    // routeur). L'attribut `min` du champ ne bloque ni une date saisie au
    // clavier ni une date de début modifiée après coup.
    if (draft.validUntil && draft.validUntil < draft.validFrom) {
      setFeedback({ ok: false, text: t("adm.pricePeriodInvalid") });
      return;
    }
    const minQty = draft.minQty.trim() ? Number(draft.minQty) : null;
    if (minQty !== null && (!Number.isInteger(minQty) || minQty < 1 || minQty > 1_000_000)) {
      setFeedback({ ok: false, text: t("adm.priceMinQty") + " · 1 – 1 000 000" });
      return;
    }
    create.mutate({
      productCode,
      productId: ambiguous && chosen ? chosen : lockedProduct?.id ?? picked?.id ?? undefined,
      amount: draft.amount,
      currency: draft.currency,
      validFrom: draft.validFrom,
      validUntil: draft.validUntil || null,
      note: draft.note || null,
      publicVisible: draft.publicVisible,
      sampleAmount: draft.sampleAmount.trim() || null,
      minQty,
    });
  }

  return (
    <form onSubmit={submit} className={cn("grid gap-3 border border-paper/15 bg-steel p-4 sm:grid-cols-2 lg:grid-cols-6", className)} noValidate>
      {lockedProduct ? (
        <p className="flex items-center gap-2 text-xs text-paper/60 sm:col-span-2 lg:col-span-6">
          <PriceProductThumb src={lockedProduct.imageKey} />
          <span>
            <span className="block text-[0.6875rem] uppercase tracking-[0.08em] text-paper/45">{t("adm.priceForProduct")}</span>
            <span className="font-mono text-sm text-paper" dir="ltr">{priceReferenceLabel(lockedProduct)}</span>
          </span>
        </p>
      ) : (
        <PriceProductPicker value={picked} onChange={setPicked} recentProducts={recentProducts} initialTerm={initialSearch} />
      )}

      {ambiguous && (
        <label className="col-span-full border-s-2 border-amber-300 bg-amber-300/10 p-3 text-sm text-amber-100">
          <span role="status">{messages[0]}</span>
          <select
            className="input mt-2 w-full border-paper/20 bg-ink text-paper"
            required
            value={chosen}
            disabled={busy}
            onChange={(event) => {
              setChosen(event.target.value);
              const row = candidates.data?.find((r) => r.id === event.target.value);
              if (row) setPicked({ ...row, name: row.name });
            }}
          >
            <option value="">{candidates.isLoading ? t("adm.loading") : "—"}</option>
            {candidates.data?.map((row) => (
              <option key={row.id} value={row.id}>
                {[row.code, row.partNumber, row.nsn, row.name, !row.active && messages[2]].filter(Boolean).join(" · ")}
              </option>
            ))}
          </select>
          {candidates.isError && <span role="alert">{candidates.error.message}</span>}
        </label>
      )}

      <label className="text-xs text-paper/60">
        {t("adm.unitPrice")}
        <input required type="number" min="0.01" step="0.01" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
      </label>
      <label className="text-xs text-paper/60">
        {t("adm.currency")}
        <select value={draft.currency} onChange={(e) => setDraft({ ...draft, currency: e.target.value as PriceCurrency })} className="input mt-1 w-full border-paper/20 bg-ink text-paper">
          {PRICE_CURRENCIES.map((v) => <option key={v}>{v}</option>)}
        </select>
      </label>
      <label className="text-xs text-paper/60">
        {t("adm.validFrom")}
        <input required type="date" value={draft.validFrom} onChange={(e) => setDraft({ ...draft, validFrom: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
      </label>
      <label className="text-xs text-paper/60">
        {t("adm.validUntil")}
        <input type="date" min={draft.validFrom} value={draft.validUntil} onChange={(e) => setDraft({ ...draft, validUntil: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
      </label>
      <label className="text-xs text-paper/60">
        {t("adm.samplePrice")}
        <input type="number" min="0.01" step="0.01" value={draft.sampleAmount} onChange={(e) => setDraft({ ...draft, sampleAmount: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
      </label>
      <label className="text-xs text-paper/60">
        {t("adm.priceMinQty")}
        <input type="number" min="1" max="1000000" step="1" value={draft.minQty} onChange={(e) => setDraft({ ...draft, minQty: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" placeholder="—" />
      </label>
      <label className="flex items-start gap-2 text-xs text-paper/60 lg:col-span-2">
        <input type="checkbox" checked={draft.publicVisible} onChange={(e) => setDraft({ ...draft, publicVisible: e.target.checked })} className="mt-0.5 h-4 w-4 accent-[#b8873c]" />
        <span>
          <span className="text-paper">{t("adm.pricePublic")}</span>
          <span className="block text-[0.6875rem] text-paper/45">{t("adm.pricePublicHint")}</span>
          <span className="block text-[0.6875rem] text-paper/45">{t("adm.pricePrivateDefault")}</span>
        </span>
      </label>
      <label className="text-xs text-paper/60 sm:col-span-2 lg:col-span-4">
        {t("adm.internalNote")}
        <input maxLength={1000} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} className="input mt-1 w-full border-paper/20 bg-ink text-paper" />
      </label>
      <div className="flex items-end">
        <button type="submit" disabled={busy} className="btn btn--primary w-full">
          {busy ? t("adm.saving") : t("adm.savePrice")}
        </button>
      </div>
      {feedback && (
        <p role="status" aria-live="polite" className={cn("sm:col-span-2 lg:col-span-6 text-sm", feedback.ok ? "text-emerald-300" : "text-red-300")}>
          {feedback.text}
        </p>
      )}
    </form>
  );
}
