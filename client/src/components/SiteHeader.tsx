import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { trpc } from "@/_core/trpc";
import { useI18n, pickLocalized, useCompany } from "@/i18n/I18nProvider";
import { LOCALES, LOCALE_META, type Locale } from "@/i18n/dictionary";
import { cn } from "@/lib/utils";
import { COMPANY } from "@/content/legal";
import { getBasket } from "@/lib/basket";
import { SelectionLink } from "@/components/SelectionButton";
import { GlobalProductSearch } from "@/components/GlobalProductSearch";

/**
 * Navigation principale de l'en-tête, sur ordinateur comme sur mobile.
 *
 * Trois entrées : Entreprise, Catalogue produits et Contact. L'accueil est
 * porté par le logo, dont le libellé accessible est « Accueil » dans la langue
 * courante ; Activités et Blog restent dans le pied de page.
 *
 * Les libellés viennent d'un dictionnaire local dédié (six langues) : les
 * fichiers globaux de traduction ne sont pas modifiés.
 */
type HeaderLabelKey = "home" | "company" | "products" | "contact";

const HEADER_LABELS: Record<Locale, Record<HeaderLabelKey, string>> = {
  tr: { home: "Anasayfa", company: "Kurumsal", products: "Ürün Kataloğu", contact: "İletişim" },
  fr: { home: "Accueil", company: "Entreprise", products: "Catalogue produits", contact: "Contact" },
  en: { home: "Home", company: "Company", products: "Product catalogue", contact: "Contact" },
  ar: { home: "الرئيسية", company: "الشركة", products: "كتالوج المنتجات", contact: "اتصل بنا" },
  ru: { home: "Главная", company: "О компании", products: "Каталог продукции", contact: "Контакты" },
  uk: { home: "Головна", company: "Компанія", products: "Каталог продукції", contact: "Контакти" },
};

const NAV: ReadonlyArray<{ href: string; label: HeaderLabelKey }> = [
  { href: "/kurumsal", label: "company" },
  { href: "/urunler", label: "products" },
  { href: "/iletisim", label: "contact" },
];

/**
 * Emblème seul (aigle au bouclier), détouré, sans fond.
 *
 * Le fichier est transparent : il se pose aussi bien sur le papier clair de
 * l'en-tête que sur le fond sombre du pied de page, en grand comme en petit.
 * Les proportions (267 × 170) sont en attributs pour éviter tout décalage de
 * mise en page pendant le chargement.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src="/images/logo-semel-mark.png"
      alt=""
      aria-hidden="true"
      className={cn("h-10 w-auto shrink-0 object-contain", className)}
      width={267}
      height={170}
      decoding="async"
    />
  );
}

/**
 * Signature « SEMEL / ★ SAVUNMA ★ » seule, sans fond — pour les emplacements
 * où la hauteur est comptée (barre du pied de page, documents imprimés).
 */
export function BrandWordmark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <img
      src="/images/logo-semel-wordmark.png"
      alt="Semel Savunma"
      className={cn("h-7 w-auto object-contain", light && "brightness-0 invert", className)}
      width={672}
      height={238}
      decoding="async"
    />
  );
}

export function Brand({ light = false }: { light?: boolean }) {
  const { locale } = useI18n();
  // Le logo nommé « Accueil » : son libellé accessible suit la langue courante.
  const homeLabel = HEADER_LABELS[locale]?.home ?? HEADER_LABELS.tr.home;
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label={homeLabel} title={homeLabel}>
      <BrandMark className={cn("h-9 md:h-10", light && "drop-shadow-[0_0_3px_rgba(255,255,255,0.2)]")} />
      <BrandWordmark light={light} className="h-7 md:h-8" />
    </Link>
  );
}

export function LanguageSwitcher({ light = false }: { light?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          setOpen(true);
          window.requestAnimationFrame(() => {
            const options = ref.current?.querySelectorAll<HTMLButtonElement>('[role="option"]');
            if (!options?.length) return;
            (event.key === "ArrowDown" ? options[0] : options[options.length - 1])?.focus();
          });
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={t("lang.label")}
        className={cn(
          "flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] transition-colors",
          light
            ? "border-paper/25 text-paper/80 hover:border-paper/50 hover:text-paper"
            : "border-hairline text-muted-foreground hover:border-ink/40 hover:text-ink",
        )}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 2.5 15.4 0 18M12 3c-2.5 2.6-2.5 15.4 0 18" />
        </svg>
        {LOCALE_META[locale].short}
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={t("lang.label")}
          className="absolute end-0 z-50 mt-1.5 min-w-[9.5rem] border border-hairline bg-white py-1 shadow-lg"
        >
          {LOCALES.map((l: Locale, index) => (
            <li key={l} role="none">
              <button
                type="button"
                role="option"
                aria-selected={l === locale}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
                  event.preventDefault();
                  const options = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
                  if (!options.length) return;
                  const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
                    : (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
                  options[next]?.focus();
                }}
                onClick={() => {
                  setLocale(l);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-3 px-3 py-2 text-start text-sm transition-colors hover:bg-paper-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                  l === locale ? "text-brand font-medium" : "text-ink",
                )}
              >
                <span>{LOCALE_META[l].label}</span>
                <span className="font-mono text-[0.625rem] uppercase tracking-widest text-muted-foreground">
                  {LOCALE_META[l].short}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function SiteHeader() {
  const { t, locale } = useI18n();
  const labels = HEADER_LABELS[locale] ?? HEADER_LABELS.tr;
  // Coordonnées saisies dans Admin → Réglages, repli sur les constantes.
  const { read } = useCompany();
  const phone = read("contact.phone", COMPANY.phone);
  const { user } = useAuth();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [productMenuOpen, setProductMenuOpen] = useState(false);
  const [hasSelection, setHasSelection] = useState(false);
  useEffect(() => {
    const refresh = () => setHasSelection(getBasket().length > 0);
    refresh();
    window.addEventListener("semel:basket", refresh);
    return () => window.removeEventListener("semel:basket", refresh);
  }, []);
  const quoteHref = hasSelection ? "/hesabim/yeni-siparis?quote=1" : "/iletisim";
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuCloseRef = useRef<HTMLButtonElement>(null);
  const productMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const productMenuRef = useRef<HTMLDivElement>(null);
  // Les 20 familles de plateformes du menu « Ürünler » du site d'origine.
  const categories = trpc.products.categories.useQuery(undefined, { staleTime: 10 * 60_000 });

  useEffect(() => {
    setOpen(false);
    setProductMenuOpen(false);
  }, [location]);

  useEffect(() => {
    if (!productMenuOpen) return;
    function onProductMenuKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProductMenuOpen(false);
        productMenuTriggerRef.current?.focus();
      }
    }
    function onProductMenuPointerDown(event: MouseEvent) {
      if (productMenuRef.current && !productMenuRef.current.contains(event.target as Node)) setProductMenuOpen(false);
    }
    document.addEventListener("keydown", onProductMenuKeyDown);
    document.addEventListener("mousedown", onProductMenuPointerDown);
    return () => {
      document.removeEventListener("keydown", onProductMenuKeyDown);
      document.removeEventListener("mousedown", onProductMenuPointerDown);
    };
  }, [productMenuOpen]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    menuCloseRef.current?.focus();
    function onDialogKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        menuTriggerRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
      const focusable = dialog?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onDialogKeyDown);
    return () => document.removeEventListener("keydown", onDialogKeyDown);
  }, [open]);

  const isActive = (href: string) => (href === "/" ? location === "/" : location.startsWith(href));

  return (
    <>
      {/* top bar */}
      <div className="hidden border-b border-ink/10 bg-ink text-paper/70 md:block">
        <div className="wrap flex h-9 items-center justify-between font-mono text-[0.625rem] uppercase tracking-[0.12em]">
          <ul className="flex items-center gap-5">
            <li className="flex items-center gap-1.5 text-paper/85">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-brand" />
              {t("topbar.available")}
            </li>
            <li>{t("topbar.location")}</li>
            <li dir="ltr">{phone}</li>
          </ul>
          <ul className="flex items-center gap-5">
            <li>
              <Link href="/urunler" className="transition-colors hover:text-paper">
                {t("topbar.catalogue")}
              </Link>
            </li>
            <li>
              <Link href={quoteHref} className="transition-colors hover:text-paper">
                {t("topbar.quote48")}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* main nav */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-paper/95 shadow-[0_6px_22px_rgba(13,17,23,0.045)] backdrop-blur-xl">
        <div className="wrap flex h-[5rem] items-center justify-between gap-5">
          <Brand />

          <nav className="hidden h-full items-center gap-6 lg:flex" aria-label="Navigation">
            {NAV.map((item) =>
              item.href === "/urunler" ? (
                <div key={item.href} ref={productMenuRef} className="group relative flex h-full items-center">
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className={cn(
                      "relative flex h-full items-center border-b-2 border-transparent pt-0.5 text-[0.8125rem] font-semibold transition-colors duration-200",
                      isActive(item.href) ? "border-brand text-brand-navy" : "text-muted-foreground hover:text-ink",
                    )}
                  >
                    {labels[item.label]}
                  </Link>
                  <button ref={productMenuTriggerRef} type="button" aria-label={`${labels[item.label]} · ${productMenuOpen ? t("nav.close") : t("nav.menu")}`} aria-haspopup="true" aria-expanded={productMenuOpen} aria-controls="products-mega-menu" onClick={() => setProductMenuOpen((value) => !value)} className="-ms-1 flex h-8 w-6 items-center justify-center text-muted-foreground transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-brand">
                    <svg viewBox="0 0 16 16" className={cn("h-3 w-3 transition-transform duration-200", productMenuOpen && "rotate-180")} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m3 6 5 5 5-5" /></svg>
                  </button>
                  <div id="products-mega-menu" className={cn("invisible absolute start-1/2 top-full z-50 w-[min(56rem,calc(100vw-3rem))] -translate-x-1/2 translate-y-3 pt-2 opacity-0 transition duration-200 rtl:translate-x-1/2", productMenuOpen && "visible translate-y-0 opacity-100")}>
                    <div className="grid grid-cols-[15rem_1fr] overflow-hidden rounded-2xl border border-hairline bg-white shadow-[0_28px_70px_rgba(13,17,23,0.2)]">
                      <div className="relative flex min-h-[20rem] flex-col justify-between overflow-hidden bg-brand-navy p-6 text-white">
                        <img src="/images/hero-m113.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-luminosity transition-transform duration-700 group-hover:scale-105" />
                        <div className="absolute inset-0 bg-gradient-to-b from-brand-navy/70 via-brand-navy/45 to-brand-navy" />
                        <div className="relative">
                          <p className="mb-2 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-white/60">SEMEL SAVUNMA</p>
                          <h2 className="max-w-[11rem] font-display text-3xl font-semibold leading-none">{t("nav.products")}</h2>
                        </div>
                        <div className="relative">
                          <div className="mb-4 h-px w-10 bg-brand-soft" />
                          <p className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-white/65">NSN · P/N · TN127</p>
                          <Link href="/urunler" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-blue-200">
                            {t("home.catAll")} <span aria-hidden="true">→</span>
                          </Link>
                        </div>
                      </div>
                      <div className="relative p-6">
                        <div className="mb-3 flex items-center justify-between border-b border-hairline pb-3">
                          <p className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-muted-foreground">{t("home.catTitle")}</p>
                          <span className="font-mono text-[0.625rem] text-muted-foreground">{String(categories.data?.length ?? 0).padStart(2, "0")}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                          {(categories.data ?? []).map((c, i) => (
                            <Link key={c.slug} href={`/urunler?kategori=${c.slug}`} className="group/item flex min-w-0 items-center gap-3 border-b border-hairline/60 py-2.5 text-[0.8125rem] text-muted-foreground transition-colors hover:text-brand-navy">
                              <span className="font-mono text-[0.5625rem] text-brand/65">{String(i + 1).padStart(2, "0")}</span>
                              <span className="truncate">{pickLocalized(c, "name", locale)}</span>
                              <span className="ms-auto opacity-0 transition-opacity group-hover/item:opacity-100" aria-hidden="true">→</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "relative flex h-full items-center border-b-2 border-transparent pt-0.5 text-[0.8125rem] font-semibold transition-colors duration-200",
                    isActive(item.href) ? "border-brand text-brand-navy" : "text-muted-foreground hover:text-ink",
                  )}
                >
                  {labels[item.label]}
                </Link>
              ),
            )}
          </nav>

          <div className="flex items-center gap-2">
            <GlobalProductSearch className="shrink-0" />
            <SelectionLink className="shrink-0 max-sm:px-1" />
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>

            {user ? (
              <Link
                href={user.role === "admin" ? "/admin" : "/hesabim"}
                className="hidden items-center gap-2 rounded-md px-2.5 py-2 text-[0.75rem] font-semibold text-muted-foreground transition-colors hover:bg-paper-2 hover:text-brand-navy sm:flex"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <circle cx="12" cy="8" r="3.5" />
                  <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
                </svg>
                {user.role === "admin" ? t("nav.admin") : t("nav.account")}
              </Link>
            ) : (
              <Link
                href="/giris"
                className="hidden items-center gap-2 rounded-md px-2.5 py-2 text-[0.75rem] font-semibold text-muted-foreground transition-colors hover:bg-paper-2 hover:text-brand-navy sm:flex"
              >
                {t("nav.login")}
              </Link>
            )}

            <Link href={quoteHref} className="btn btn--primary btn--sm hidden md:inline-flex">
              {t("nav.quote")} <span className="arw">→</span>
            </Link>

            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setOpen(true)}
              aria-label={t("nav.menu")}
              aria-expanded={open}
              className="flex h-9 w-9 flex-col items-center justify-center gap-[5px] border border-hairline lg:hidden"
            >
              <i className="block h-px w-4 bg-ink" />
              <i className="block h-px w-4 bg-ink" />
              <i className="block h-px w-4 bg-ink" />
            </button>
          </div>
        </div>
      </header>

      {/* mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={t("nav.menu")}>
          <div className="absolute inset-0 bg-ink/60" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 end-0 flex w-[min(22rem,88vw)] flex-col bg-paper shadow-2xl">
            <div className="flex items-center justify-between border-b border-hairline bg-white px-5 py-4">
              <Brand />
              <button
                ref={menuCloseRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("nav.close")}
                className="flex h-8 w-8 items-center justify-center text-2xl leading-none text-muted-foreground hover:text-ink"
              >
                ×
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto bg-paper-2/50 px-5 py-5">
              {NAV.map((item, i) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn("mb-2 flex items-center justify-between rounded-xl border px-4 py-4 text-base font-semibold transition-colors", isActive(item.href) ? "border-brand/20 bg-white text-brand-navy shadow-sm" : "border-transparent text-ink hover:border-hairline hover:bg-white")}
                >
                  {labels[item.label]}
                  <span className={cn("font-mono text-[0.625rem]", isActive(item.href) ? "text-brand" : "text-muted-foreground")}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </Link>
              ))}
              <Link
                href={user ? (user.role === "admin" ? "/admin" : "/hesabim") : "/giris"}
                className="mt-3 flex items-center justify-between rounded-xl border border-hairline bg-white px-4 py-4 text-base font-semibold text-ink"
              >
                {user ? (user.role === "admin" ? t("nav.admin") : t("nav.account")) : t("nav.login")}
                <span className="font-mono text-[0.625rem] text-muted-foreground">06</span>
              </Link>
            </nav>

            <div className="space-y-3 border-t border-hairline bg-white px-5 py-5">
              <SelectionLink className="flex w-full justify-between border border-hairline" />
              <LanguageSwitcher />
              <Link href={quoteHref} className="btn btn--primary w-full">
                {t("nav.quote")} <span className="arw">→</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
