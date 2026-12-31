import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { Search, X, Star, Pencil, Plus, Check } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, pickLocalized } from "@/i18n/I18nProvider";
import { ProductQuickView } from "@/components/ProductQuickView";
import { ProductVisual } from "@/components/ProductVisual";
import { Spinner } from "@/components/ui-kit";
import { addToBasket, isInBasket, removeFromBasket } from "@/lib/basket";
import { cn } from "@/lib/utils";

type Role = "visitor" | "client" | "admin";

function roleOf(user: { role?: string } | null): Role {
  if (!user) return "visitor";
  return user.role === "admin" ? "admin" : "client";
}

type SearchItem = {
  id: string;
  code: string;
  stockCode?: string | null;
  nsn?: string | null;
  partNumber?: string | null;
  platform?: string | null;
  category: string;
  imageKey?: string | null;
  active?: boolean;
  nameFr?: string | null;
  nameTr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
};

/** Ligne de résultat : photo, identité, statut et actions selon le rôle. */
function ResultRow({
  item,
  role,
  onOpen,
  onClose,
  active = false,
  optionId,
  onHover,
}: {
  item: SearchItem;
  role: Role;
  onOpen: (code: string) => void;
  onClose: () => void;
  /** Ligne désignée au clavier : même fond que le survol. */
  active?: boolean;
  optionId?: string;
  onHover?: () => void;
}) {
  const { t, locale } = useI18n();
  const utils = trpc.useUtils();
  const [inList, setInList] = useState(false);
  const favorites = trpc.products.favoriteIds.useQuery(undefined, { enabled: role !== "visitor" });
  const toggleFavorite = trpc.products.toggleFavorite.useMutation({
    onSuccess: () => {
      void utils.products.favoriteIds.invalidate();
      void utils.products.favorites.invalidate();
    },
  });
  const favorite = (favorites.data ?? []).includes(item.id);

  useEffect(() => {
    const sync = () => setInList(isInBasket(item.id));
    sync();
    window.addEventListener("semel:basket", sync);
    return () => window.removeEventListener("semel:basket", sync);
  }, [item.id]);

  const name = pickLocalized(item as Record<string, unknown>, "name", locale);
  const code = item.stockCode || item.code;

  return (
    <li
      id={optionId}
      role="row"
      aria-selected={active}
      onMouseEnter={onHover}
      onFocus={onHover}
      className={cn(
        "flex items-start gap-3 border-b border-hairline px-1 py-3 last:border-b-0",
        active && "bg-paper-2",
      )}
    >
      <div role="gridcell" className="shrink-0">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => onOpen(code)}
          className="size-16 shrink-0 overflow-hidden rounded-lg border border-hairline bg-paper-2"
          aria-label={`${t("gs.view")} ${name}`}
        >
          <ProductVisual
            src={item.imageKey}
            alt={name}
            category={item.category}
            code={item.code}
            photoPendingLabel={t("cat.photoPending")}
            className="size-full"
          />
        </button>
      </div>
      <div className="min-w-0 flex-1" role="gridcell">
        <button type="button" tabIndex={-1} onClick={() => onOpen(code)} className="block w-full text-start">
          <p className="truncate text-sm font-semibold text-ink hover:text-brand">{name}</p>
        </button>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[0.6875rem] text-muted-foreground" dir="ltr">
          <span className="text-brand">{item.code}</span>
          {item.nsn && <span>NSN {item.nsn}</span>}
          {item.partNumber && <span>P/N {item.partNumber}</span>}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="rounded border border-hairline px-1.5 py-0.5 text-[0.625rem] text-muted-foreground">
            {t(`cat.cat.${item.category}` as "cat.cat.mecanique")}
          </span>
          {item.platform && (
            <span className="rounded border border-hairline px-1.5 py-0.5 text-[0.625rem] text-muted-foreground">
              {item.platform}
            </span>
          )}
          {role === "admin" && item.active === false && (
            <span className="rounded border border-destructive/40 bg-destructive/10 px-1.5 py-0.5 text-[0.625rem] text-destructive">
              {t("gs.inactive")}
            </span>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <button type="button" tabIndex={active ? 0 : -1} onClick={() => onOpen(code)} className="btn btn--ghost btn--sm text-ink">
            {t("gs.view")}
          </button>
          <Link
            href={`/urun/${encodeURIComponent(code)}`}
            tabIndex={active ? 0 : -1}
            onClick={onClose}
            className="btn btn--ghost btn--sm text-ink"
          >
            {t("detail.open")}
          </Link>
          {role !== "admin" && (
            <button
              type="button"
              tabIndex={active ? 0 : -1}
              onClick={() => {
                if (inList) removeFromBasket(item.id);
                else addToBasket(item.id, 1);
                setInList(isInBasket(item.id));
              }}
              aria-pressed={inList}
              className={cn("btn btn--sm", inList ? "btn--dark" : "btn--ghost text-ink")}
            >
              {inList ? <Check className="size-3.5" aria-hidden="true" /> : <Plus className="size-3.5" aria-hidden="true" />}
              {inList ? t("gs.added") : t("gs.add")}
            </button>
          )}
          {role === "client" && (
            <button
              type="button"
              tabIndex={active ? 0 : -1}
              onClick={() => toggleFavorite.mutate({ productId: item.id, on: !favorite })}
              aria-pressed={favorite}
              className={cn("btn btn--sm", favorite ? "btn--dark" : "btn--ghost text-ink")}
            >
              <Star className={cn("size-3.5", favorite && "fill-current")} aria-hidden="true" />
              {favorite ? t("gs.favorited") : t("gs.favorite")}
            </button>
          )}
          {role === "admin" && (
            <Link
              href={`/admin/urunler?q=${encodeURIComponent(item.code)}`}
              tabIndex={active ? 0 : -1}
              onClick={onClose}
              className="btn btn--ghost btn--sm text-ink"
            >
              <Pencil className="size-3.5" aria-hidden="true" />
              {t("gs.edit")}
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}

function useProductResults(value: string, debounced: string, enabled: boolean, role: Role) {
  const term = value.trim();
  const pending = term !== debounced.trim();
  const ready = enabled && term.length >= 2 && !pending;
  const query = trpc.products.globalSearch.useQuery(
    { term: debounced.trim(), limit: 20 },
    { enabled: ready, staleTime: 15_000 },
  );
  const { locale } = useI18n();
  const categories = trpc.products.categories.useQuery(undefined, { enabled: ready, staleTime: 60_000 });
  const platforms = useMemo(() => {
    const labels = new Map<string, string>();
    for (const category of categories.data ?? []) {
      const label = pickLocalized(category, "name", locale);
      for (const original of [category.nameTr, category.nameEn, category.nameFr, category.nameAr, category.nameUk, category.nameRu]) {
        if (original && label && !labels.has(original)) labels.set(original, label);
      }
    }
    return labels;
  }, [categories.data, locale]);
  const items: SearchItem[] = !ready || query.isLoading || query.isError || query.isPlaceholderData
    ? []
    : (query.data?.items ?? [])
      .filter(item => role === "admin" || item.active !== false)
      .map(item => item.platform && platforms.has(item.platform) ? { ...item, platform: platforms.get(item.platform)! } : item);
  return { items, isLoading: pending || query.isLoading, isError: query.isError, refetch: query.refetch };
}

/** Résultats partagés entre le panneau intégré et la boîte de dialogue. */
function SearchResults({
  term,
  role,
  onOpen,
  onClose,
  listId,
  activeIndex,
  onActiveIndexChange,
  query,
}: {
  term: string;
  role: Role;
  onOpen: (code: string) => void;
  onClose: () => void;
  listId: string;
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
  query: ReturnType<typeof useProductResults>;
}) {
  const { t } = useI18n();
  const trimmed = term.trim();
  const { items } = query;

  if (trimmed.length < 2) {
    return (
      <p className="px-1 py-6 text-sm text-muted-foreground" role="status">
        {t("gs.hint")}
      </p>
    );
  }
  if (query.isLoading) {
    return (
      <div role="status" aria-live="polite">
        <Spinner label={t("gs.loading")} />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-destructive">
        <span>{t("adm.error")}</span>
        <button type="button" className="underline" onClick={() => void query.refetch()}>
          {t("adm.retry")}
        </button>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="py-8 text-center" role="status">
        <p className="text-sm font-semibold text-ink">{t("gs.empty")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("gs.emptyHint")}</p>
      </div>
    );
  }
  return (
    <div>
      {/* Le nombre de résultats est annoncé aux lecteurs d'écran après chaque frappe. */}
      <p className="mb-1 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground" role="status" aria-live="polite">
        {items.length} {t("gs.results")}
      </p>
      <ul id={listId} role="grid" aria-label={t("gs.resultsLabel")} aria-rowcount={items.length + 1} aria-colcount={2}>
        {items.map((item, index) => (
          <ResultRow
            key={item.id}
            item={item}
            role={role}
            onOpen={onOpen}
            onClose={onClose}
            active={index === activeIndex}
            optionId={`${listId}-${index}`}
            onHover={() => onActiveIndexChange(index)}
          />
        ))}
      </ul>
      <Link
        href={`/urunler?q=${encodeURIComponent(trimmed)}`}
        onClick={onClose}
        className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
      >
        {t("gs.seeAll")} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}

/**
 * Recherche globale produit / NSN.
 *
 * `variant="dialog"` : bouton déclencheur (en-tête de la vitrine) qui ouvre une
 * boîte de dialogue. `variant="panel"` : champ et résultats intégrés à la page
 * (accueils client et administration).
 */
export function GlobalProductSearch({
  variant = "dialog",
  className,
  initialTerm = "",
}: {
  variant?: "dialog" | "panel";
  className?: string;
  /** Terme pré-rempli (lien profond, test). */
  initialTerm?: string;
}) {
  const { t, isRtl } = useI18n();
  const { user } = useAuth();
  const role = roleOf(user);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState(initialTerm);
  const [debounced, setDebounced] = useState(initialTerm);
  const [detailCode, setDetailCode] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  // Suspend the search dialog while its lower-layer quick view is visible.
  const dialogVisible = open && detailCode === null;
  const results = useProductResults(term, debounced, variant === "panel" || dialogVisible, role);
  const count = results.items.length;
  const selectedIndex = activeIndex < count ? activeIndex : 0;
  const dialogRef = useRef<HTMLElement>(null);
  const restoreTrigger = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const baseId = useId();
  const listId = `${baseId}-results`;
  const inputId = `${baseId}-input`;
  const hintId = `${baseId}-hint`;

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(term), 250);
    return () => window.clearTimeout(id);
  }, [term]);

  // Une nouvelle recherche repart de la première ligne : sinon la sélection
  // clavier resterait sur un index qui n'existe plus.
  useEffect(() => {
    setActiveIndex(0);
  }, [debounced]);

  useEffect(() => {
    if (!dialogVisible) return;
    restoreTrigger.current = true;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      if (event.key === "Escape") setOpen(false);
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled)',
        )).filter(element => element.tabIndex >= 0);
        const first = focusable.at(0);
        const last = focusable.at(-1);
        if (event.shiftKey && first === document.activeElement) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && last === document.activeElement) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [dialogVisible]);

  // Fermer la boîte de dialogue rend le focus au bouton qui l'a ouverte.
  useEffect(() => {
    if (!open && restoreTrigger.current && triggerRef.current) {
      restoreTrigger.current = false;
      triggerRef.current.focus({ preventScroll: true });
    }
  }, [open]);

  const roleLabel = useMemo(
    () => (role === "admin" ? t("gs.roleAdmin") : role === "client" ? t("gs.roleClient") : t("gs.roleVisitor")),
    [role, t],
  );

  const onFieldKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && variant === "dialog") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (!count) return;
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      const next = event.key === "ArrowDown" ? (selectedIndex + 1) % count
        : event.key === "ArrowUp" ? (selectedIndex - 1 + count) % count
        : event.key === "Home" ? 0 : count - 1;
      event.preventDefault();
      setActiveIndex(next);
      document.getElementById(listId + "-" + next)?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const item = results.items[selectedIndex];
      if (item) setDetailCode(item.stockCode || item.code);
    }
  };

  const field = (
    <div className="relative" dir={isRtl ? "rtl" : undefined}>
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        id={inputId}
        ref={inputRef}
        type="search"
        value={term}
        onChange={(event) => setTerm(event.currentTarget.value)}
        placeholder={t("gs.placeholder")}
        aria-label={t("gs.title")}
        aria-describedby={hintId}
        role="combobox"
        aria-haspopup="grid"
        aria-autocomplete="list"
        aria-expanded={count > 0}
        aria-controls={count ? listId : undefined}
        aria-activedescendant={count > 0 ? `${listId}-${selectedIndex}` : undefined}
        onKeyDown={onFieldKeyDown}
        className="input w-full ps-9"
      />
    </div>
  );

  if (variant === "panel") {
    return (
      <section className={cn("rounded-xl border border-hairline bg-white p-4", className)} aria-label={t("gs.title")} dir={isRtl ? "rtl" : undefined}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">{t("gs.eyebrow")}</p>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-ink">{t("gs.title")}</h2>
          </div>
          <span className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">{roleLabel}</span>
        </div>
        {field}
        <p id={hintId} className="sr-only">
          {t("gs.hint")}
        </p>
        <div className="mt-3">
          <SearchResults
            query={results}
            term={term}
            role={role}
            onOpen={setDetailCode}
            onClose={() => setTerm("")}
            listId={listId}
            activeIndex={selectedIndex}
            onActiveIndexChange={setActiveIndex}
          />
        </div>
        <ProductQuickView code={detailCode} onClose={() => setDetailCode(null)} />
      </section>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("gs.trigger")}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "flex items-center gap-2 rounded-md border border-hairline px-2.5 py-2 text-[0.75rem] font-semibold text-muted-foreground transition-colors hover:border-ink/40 hover:text-ink",
          className,
        )}
      >
        <Search className="size-3.5" aria-hidden="true" />
        <span className="hidden xl:inline">{t("gs.trigger")}</span>
      </button>

      {dialogVisible && (
        <div className="fixed inset-0 z-[95] flex items-start justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={t("gs.title")} dir={isRtl ? "rtl" : undefined}>
          <button type="button" tabIndex={-1} className="absolute inset-0 bg-ink/70" onClick={() => setOpen(false)} aria-label={t("gs.close")} />
          <section ref={dialogRef} className="relative mt-10 max-h-[85dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-hairline bg-white p-4 text-ink shadow-2xl sm:p-6">
            <header className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">{t("gs.eyebrow")}</p>
                <h2 className="mt-0.5 font-display text-xl font-semibold">{t("gs.title")}</h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("gs.close")}
                className="flex h-10 w-10 shrink-0 items-center justify-center border border-hairline hover:border-brand hover:text-brand"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </header>
            {field}
            <p id={hintId} className="sr-only">
              {t("gs.hint")}
            </p>
            <div className="mt-3">
              <SearchResults
                query={results}
                term={term}
                role={role}
                onOpen={setDetailCode}
                onClose={() => setOpen(false)}
                listId={listId}
                activeIndex={selectedIndex}
                onActiveIndexChange={setActiveIndex}
              />
            </div>
          </section>
        </div>
      )}

      <ProductQuickView code={detailCode} onClose={() => setDetailCode(null)} />
    </>
  );
}

export default GlobalProductSearch;
