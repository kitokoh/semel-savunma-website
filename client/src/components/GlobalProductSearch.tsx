import { useEffect, useMemo, useRef, useState } from "react";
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

/** Ligne de résultat : photo, identité, statut et actions selon le rôle. */
function ResultRow({
  item,
  role,
  onOpen,
  onClose,
}: {
  item: {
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
  role: Role;
  onOpen: (code: string) => void;
  onClose: () => void;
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
    <li className="flex items-start gap-3 border-b border-hairline py-3 last:border-b-0">
      <button
        type="button"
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
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onOpen(code)} className="block w-full text-start">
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
          <button type="button" onClick={() => onOpen(code)} className="btn btn--ghost btn--sm text-ink">
            {t("gs.view")}
          </button>
          <Link
            href={`/urun/${encodeURIComponent(code)}`}
            onClick={onClose}
            className="btn btn--ghost btn--sm text-ink"
          >
            {t("detail.open")}
          </Link>
          {role !== "admin" && (
            <button
              type="button"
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

/** Résultats partagés entre le panneau intégré et la boîte de dialogue. */
function SearchResults({
  term,
  role,
  onOpen,
  onClose,
}: {
  term: string;
  role: Role;
  onOpen: (code: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const trimmed = term.trim();
  const query = trpc.products.globalSearch.useQuery(
    { term: trimmed, limit: 20 },
    { enabled: trimmed.length >= 2, staleTime: 15_000 },
  );

  if (trimmed.length < 2) {
    return <p className="px-1 py-6 text-sm text-muted-foreground">{t("gs.hint")}</p>;
  }
  if (query.isLoading) return <Spinner label={t("gs.loading")} />;
  if (query.isError) {
    return (
      <div role="alert" className="flex items-center justify-between gap-3 py-4 text-sm text-destructive">
        <span>{t("adm.error")}</span>
        <button type="button" className="underline" onClick={() => void query.refetch()}>
          {t("adm.retry")}
        </button>
      </div>
    );
  }
  const items = query.data?.items ?? [];
  if (items.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="text-sm font-semibold text-ink">{t("gs.empty")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("gs.emptyHint")}</p>
      </div>
    );
  }
  return (
    <div>
      <p className="mb-1 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
        {items.length} {t("gs.results")}
      </p>
      <ul>
        {items.map((item) => (
          <ResultRow key={item.id} item={item} role={role} onOpen={onOpen} onClose={onClose} />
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
  const { t } = useI18n();
  const { user } = useAuth();
  const role = roleOf(user);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState(initialTerm);
  const [debounced, setDebounced] = useState(initialTerm);
  const [detailCode, setDetailCode] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(term), 250);
    return () => window.clearTimeout(id);
  }, [term]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const roleLabel = useMemo(
    () => (role === "admin" ? t("gs.roleAdmin") : role === "client" ? t("gs.roleClient") : t("gs.roleVisitor")),
    [role, t],
  );

  const field = (
    <div className="relative">
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={term}
        onChange={(event) => setTerm(event.currentTarget.value)}
        placeholder={t("gs.placeholder")}
        aria-label={t("gs.title")}
        className="input w-full ps-9"
      />
    </div>
  );

  if (variant === "panel") {
    return (
      <section className={cn("rounded-xl border border-hairline bg-white p-4", className)} aria-label={t("gs.title")}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="eyebrow">{t("gs.eyebrow")}</p>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-ink">{t("gs.title")}</h2>
          </div>
          <span className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">{roleLabel}</span>
        </div>
        {field}
        <div className="mt-3">
          <SearchResults term={debounced} role={role} onOpen={setDetailCode} onClose={() => setTerm("")} />
        </div>
        <ProductQuickView code={detailCode} onClose={() => setDetailCode(null)} />
      </section>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("gs.trigger")}
        className={cn(
          "flex items-center gap-2 rounded-md border border-hairline px-2.5 py-2 text-[0.75rem] font-semibold text-muted-foreground transition-colors hover:border-ink/40 hover:text-ink",
          className,
        )}
      >
        <Search className="size-3.5" aria-hidden="true" />
        <span className="hidden xl:inline">{t("gs.trigger")}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[95] flex items-start justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={t("gs.title")}>
          <button type="button" className="absolute inset-0 bg-ink/70" onClick={() => setOpen(false)} aria-label={t("gs.close")} />
          <section className="relative mt-10 max-h-[85dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-hairline bg-white p-4 text-ink shadow-2xl sm:p-6">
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
            <div className="mt-3">
              <SearchResults term={debounced} role={role} onOpen={setDetailCode} onClose={() => setOpen(false)} />
            </div>
          </section>
        </div>
      )}

      <ProductQuickView code={detailCode} onClose={() => setDetailCode(null)} />
    </>
  );
}

export default GlobalProductSearch;
