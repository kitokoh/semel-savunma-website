import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALES, LOCALE_META, type Locale } from "@/i18n/dictionary";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", key: "nav.home" as const },
  { href: "/kurumsal", key: "nav.company" as const },
  { href: "/kabiliyetler", key: "nav.capabilities" as const },
  { href: "/urunler", key: "nav.products" as const },
  { href: "/iletisim", key: "nav.contact" as const },
];

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <path d="M20 2 36 11v18L20 38 4 29V11L20 2Z" fill="none" stroke="#b8873c" strokeWidth="1.6" />
      <path d="M20 10.5 28.5 15v9.5L20 29l-8.5-4.5V15L20 10.5Z" fill="none" stroke="currentColor" strokeWidth="1.1" opacity=".5" />
      <path d="M14 22.5v-5l6-3.2 6 3.2v5" fill="none" stroke="#d8a75a" strokeWidth="1.9" />
    </svg>
  );
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Semel Savunma">
      <BrandMark className={cn("h-9 w-9 shrink-0", light ? "text-paper" : "text-ink")} />
      <span className="flex flex-col leading-none">
        <span
          className={cn("font-display text-[1.35rem] font-semibold tracking-tight", light ? "text-paper" : "text-ink")}
        >
          Semel
        </span>
        <span
          className={cn(
            "font-mono text-[0.5rem] uppercase tracking-[0.22em]",
            light ? "text-paper/55" : "text-muted-foreground",
          )}
        >
          Savunma Sanayi
        </span>
      </span>
    </Link>
  );
}

export function LanguageSwitcher({ light = false }: { light?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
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
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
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
          role="listbox"
          className="absolute end-0 z-50 mt-1.5 min-w-[9.5rem] border border-hairline bg-white py-1 shadow-lg"
        >
          {LOCALES.map((l: Locale) => (
            <li key={l}>
              <button
                type="button"
                role="option"
                aria-selected={l === locale}
                onClick={() => {
                  setLocale(l);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-3 px-3 py-2 text-start text-sm transition-colors hover:bg-paper-2",
                  l === locale ? "text-brass font-medium" : "text-ink",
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
  const { t } = useI18n();
  const { user } = useAuth();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => (href === "/" ? location === "/" : location.startsWith(href));

  return (
    <>
      {/* top bar */}
      <div className="hidden border-b border-ink/10 bg-ink text-paper/70 md:block">
        <div className="wrap flex h-9 items-center justify-between font-mono text-[0.625rem] uppercase tracking-[0.12em]">
          <ul className="flex items-center gap-5">
            <li className="flex items-center gap-1.5 text-paper/85">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-brass" />
              {t("topbar.available")}
            </li>
            <li>{t("topbar.location")}</li>
            <li>+90 332 000 00 00</li>
          </ul>
          <ul className="flex items-center gap-5">
            <li>
              <Link href="/urunler" className="transition-colors hover:text-paper">
                {t("topbar.catalogue")}
              </Link>
            </li>
            <li>
              <Link href="/iletisim" className="transition-colors hover:text-paper">
                {t("topbar.quote48")}
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* main nav */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-paper/95 backdrop-blur-sm">
        <div className="wrap flex h-[4.25rem] items-center justify-between gap-4">
          <Brand />

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Navigation">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn(
                  "relative py-1 text-[0.8125rem] font-medium transition-colors",
                  isActive(item.href) ? "text-ink" : "text-muted-foreground hover:text-ink",
                )}
              >
                {t(item.key)}
                {isActive(item.href) && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-px bg-brass" aria-hidden="true" />
                )}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>

            {user ? (
              <Link
                href={user.role === "admin" ? "/admin" : "/hesabim"}
                className="hidden items-center gap-1.5 border border-hairline px-2.5 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink transition-colors hover:border-ink/40 sm:flex"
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
                className="hidden items-center gap-1.5 border border-hairline px-2.5 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-ink transition-colors hover:border-ink/40 sm:flex"
              >
                {t("nav.login")}
              </Link>
            )}

            <Link href="/iletisim" className="btn btn--primary btn--sm hidden md:inline-flex">
              {t("nav.quote")} <span className="arw">→</span>
            </Link>

            <button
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
            <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("nav.close")}
                className="flex h-8 w-8 items-center justify-center text-2xl leading-none text-muted-foreground hover:text-ink"
              >
                ×
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-5 py-4">
              {NAV.map((item, i) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center justify-between border-b border-hairline py-3.5 text-lg font-medium text-ink"
                >
                  {t(item.key)}
                  <span className="font-mono text-[0.625rem] text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </Link>
              ))}
              <Link
                href={user ? (user.role === "admin" ? "/admin" : "/hesabim") : "/giris"}
                className="flex items-center justify-between border-b border-hairline py-3.5 text-lg font-medium text-ink"
              >
                {user ? (user.role === "admin" ? t("nav.admin") : t("nav.account")) : t("nav.login")}
                <span className="font-mono text-[0.625rem] text-muted-foreground">06</span>
              </Link>
            </nav>

            <div className="space-y-3 border-t border-hairline px-5 py-4">
              <LanguageSwitcher />
              <Link href="/iletisim" className="btn btn--primary w-full">
                {t("nav.quote")} <span className="arw">→</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
