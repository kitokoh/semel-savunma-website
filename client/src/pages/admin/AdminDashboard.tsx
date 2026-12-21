import AdminMailboxAlerts from "./AdminMailboxAlerts";
import AdminAgricultureTedAlerts from "./AdminAgricultureTedAlerts";
import AdminAccountMenu from "./AdminAccountMenu";
import { openCookiePreferences, useProfileCookiePreferences } from "@/components/CookieConsent";
import { Activity as ActivityFeed } from "@/components/Activity";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { Link, useLocation } from "wouter";
import {
  ExternalLink,
  BarChart3,
  ChevronRight,
  ClipboardList,
  FileText,
  History,
  Newspaper,
  Image,
  LayoutDashboard,
  Mail,
  MailOpen,
  Inbox,
  ListChecks,
  Menu,
  MessageSquare,
  Package,
  Plug,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Tractor,
  Users,
  X,
  PanelsTopLeft,
  Languages,
  type LucideIcon,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { StatusPill } from "@/components/ui-kit";
import { Brand } from "@/components/SiteHeader";
import type { Locale, TranslationKey } from "@/i18n/dictionary";
import { getAdminLabelOverride, type AdminLabelOverrides } from "@shared/admin-interface-labels";
import { cn } from "@/lib/utils";
import { isAdminPageActive } from "./admin-route-title";
import { ADMIN_TERMINOLOGY_PATH } from "./admin-terminology-coverage";

type NavItem = { href: string; key: TranslationKey; icon: LucideIcon };
type NavGroup = {
  key: "adm.navCommunication" | "adm.navMain" | "adm.navProspecting" | "adm.navCatalog" | "adm.navContent" | "adm.navAdministration";
  items: readonly NavItem[];
};

const skipToPage = {
  tr: "Ana içeriğe geç",
  fr: "Aller au contenu principal",
  en: "Skip to main content",
  ar: "انتقل إلى المحتوى الرئيسي",
  ru: "Перейти к основному содержанию",
  uk: "Перейти до основного вмісту",
} satisfies Record<Locale, string>;

const DASHBOARD: NavItem = { href: "/admin", key: "adm.dashboard", icon: LayoutDashboard };

const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: "adm.navCommunication",
    items: [
      { href: "/admin/communication", key: "adm.communicationCenter", icon: Mail },
      { href: "/admin/mailbox", key: "adm.mailbox", icon: Inbox },
      { href: "/admin/demandes-entrantes", key: "adm.inboundRequests", icon: ListChecks },
      { href: "/admin/emails", key: "adm.emailPreviews", icon: MailOpen },
    ],
  },
  {
    key: "adm.navMain",
    items: [
      { href: "/admin/talepler", key: "adm.quotes", icon: ClipboardList },
      { href: "/admin/siparisler", key: "adm.orders", icon: ShoppingCart },
      { href: "/admin/messages", key: "adm.messages", icon: MessageSquare },
    ],
  },
  {
    key: "adm.navProspecting",
    items: [
      { href: "/admin/prospection-agricole", key: "adm.agriculturalProspecting", icon: Tractor },
    ],
  },
  {
    key: "adm.navCatalog",
    items: [
      { href: "/admin/urunler", key: "adm.products", icon: Package },
      { href: "/admin/prix", key: "adm.prices", icon: Tag },
      { href: ADMIN_TERMINOLOGY_PATH, key: "adm.quality", icon: Languages },
    ],
  },
  {
    key: "adm.navContent",
    items: [
      { href: "/admin/pages", key: "adm.pages", icon: PanelsTopLeft },
      { href: "/admin/contenu", key: "adm.content", icon: FileText },
      { href: "/admin/blog", key: "adm.blog", icon: Newspaper },
      { href: "/admin/medias", key: "adm.media", icon: Image },
    ],
  },
  {
    key: "adm.navAdministration",
    items: [
      { href: "/admin/kullanicilar", key: "adm.users", icon: Users },
      { href: "/admin/reglages", key: "adm.settings", icon: Settings },
      // Les modes de connexion client sont un onglet de la page Intégrations.
      { href: "/admin/integrations", key: "adm.integrations", icon: Plug },
      { href: "/admin/analiz", key: "adm.analytics", icon: BarChart3 },
      { href: "/admin/denetim", key: "adm.audit", icon: ShieldCheck },
      { href: "/admin/historique", key: "adm.history", icon: History },
    ],
  },
];

const ALL_NAV = [DASHBOARD, ...NAV_GROUPS.flatMap((group) => group.items)];

export function isAdminNavSelection(event: Pick<MouseEvent, "defaultPrevented" | "button" | "metaKey" | "altKey" | "ctrlKey" | "shiftKey">) {
  return !event.defaultPrevented && event.button === 0 &&
    !event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey;
}

export function AdminNav({ onNavigate, overrides }: { onNavigate?: () => void; overrides?: AdminLabelOverrides }) {
  const { t } = useI18n();
  const [location] = useLocation();
  const navId = useId();

  function renderItem(item: NavItem) {
    const Icon = item.icon;
    const active = isAdminPageActive(location, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        onClick={onNavigate ? (event) => {
          if (isAdminNavSelection(event)) onNavigate();
        } : undefined}
        className={cn(
          "group relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-[0.8rem] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-soft",
          active
            ? "bg-white/[0.11] text-white shadow-inner shadow-white/[0.03]"
            : "text-white/70 hover:bg-white/[0.06] hover:text-white",
        )}
      >
        {active && <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-brand-soft" aria-hidden="true" />}
        <Icon className={cn("h-4 w-4 shrink-0 transition-colors", active ? "text-brand-soft" : "text-white/50 group-hover:text-white/75")} strokeWidth={1.8} aria-hidden="true" />
        <span className="min-w-0 flex-1">{getAdminLabelOverride(overrides, item.key) ?? t(item.key)}</span>
        {active && <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/55 rtl:rotate-180" aria-hidden="true" />}
      </Link>
    );
  }

  return (
    <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4" aria-label={t("adm.title")}>
      <div className="space-y-4">
        {renderItem(DASHBOARD)}
        {NAV_GROUPS.map((group) => {
          const labelId = navId + "-" + group.key;
          return (
            <section key={group.key} aria-labelledby={labelId}>
              <h2 id={labelId} className="mb-1 px-3 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-white/60">
                {getAdminLabelOverride(overrides, group.key) ?? t(group.key)}
              </h2>
              <div className="space-y-0.5">{group.items.map(renderItem)}</div>
            </section>
          );
        })}
      </div>
    </nav>
  );
}

export function adminDrawerTabTarget(length: number, position: number, backward: boolean) {
  if (length <= 0) return undefined;
  if (position < 0 || (backward && position === 0) || (!backward && position === length - 1))
    return backward ? length - 1 : 0;
  return undefined;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { t, locale } = useI18n();
  const { user, logout } = useAuth();
  const utils = trpc.useUtils();
  const [location, navigate] = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const mobileNavId = useId();
  const pageHeadingId = useId();
  const pageContentId = useId();
  const pageContent = useRef<HTMLElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const mobileClose = useRef<HTMLButtonElement>(null);
  const mobilePanel = useRef<HTMLElement>(null);
  const showAdminNav = user?.role === "admin";
  const adminLabels = trpc.adminInterfaceLabels.labels.useQuery({ locale }, {
    enabled: showAdminNav, retry: false, staleTime: 30_000,
  });
  const overrides = showAdminNav ? adminLabels.data?.overrides : undefined;
  const activePage = ALL_NAV.find((item) => isAdminPageActive(location, item.href));
  const titleKey = activePage?.key ?? "adm.dashboard";
  const pageTitle = getAdminLabelOverride(overrides, titleKey) ?? t(titleKey);
  useProfileCookiePreferences(!!user);

  useEffect(() => {
    if (!showAdminNav || !mobileNavOpen) return;
    mobileClose.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMobileNavOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      document.body.style.overflow = previous;
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, [mobileNavOpen, showAdminNav]);

  function closeMobileNav(restoreFocus = true) {
    setMobileNavOpen(false);
    if (restoreFocus) window.requestAnimationFrame(() => mobileTrigger.current?.focus());
  }

  function onMobileKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeMobileNav();
    } else if (event.key === "Tab") {
      const items = Array.from(mobilePanel.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? []).filter(item => item.getClientRects().length > 0);
      const at = items.findIndex(item => item === document.activeElement);
      const jump = adminDrawerTabTarget(items.length, at, event.shiftKey);
      if (jump !== undefined) {
        event.preventDefault();
        items[jump]?.focus();
      }
    }
  }

  async function onLogout() {
    await logout();
    utils.invalidate();
    navigate("/");
  }

  return (
    <main className="min-h-screen bg-[#eef1f6] text-ink">
      <a href={`#${pageContentId}`} hidden={showAdminNav && mobileNavOpen}
        onClick={event => {
          if (!isAdminNavSelection(event) || !pageContent.current) return;
          event.preventDefault();
          pageContent.current.focus({ preventScroll: true });
          pageContent.current.scrollIntoView({ block: "start" });
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-[60] focus:max-w-[calc(100vw-1.5rem)] focus:rounded-lg focus:bg-slate-950 focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand-soft">
        {skipToPage[locale]}
      </a>
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[264px] flex-col border-e border-white/5 bg-[#101b33] text-paper shadow-2xl shadow-ink/20 lg:flex">
        <div className="flex h-[76px] items-center border-b border-white/[0.08] px-5">
          <Brand light />
        </div>
        {showAdminNav && <AdminNav overrides={overrides} />}
        {user && <div className="mt-auto border-t border-white/[0.08] p-4">
          <AdminAccountMenu key={user.id} user={user} onLogout={onLogout} onCookies={openCookiePreferences} />
        </div>}
      </aside>

      <div className="min-h-screen lg:ps-[264px]" inert={(showAdminNav && mobileNavOpen) || undefined}>
        <header className="sticky top-0 z-20 flex min-h-14 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-3 py-1.5 shadow-sm shadow-slate-900/[0.025] backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            {showAdminNav && <button
              ref={mobileTrigger}
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label={t("adm.menu")}
              aria-haspopup="dialog"
              aria-expanded={mobileNavOpen}
              aria-controls={mobileNavOpen ? mobileNavId : undefined}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>}
            <h1 id={pageHeadingId} className="min-w-0 break-words font-display text-base font-semibold leading-tight tracking-tight text-[#152541] sm:text-xl">
              {pageTitle}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link href="/" className="hidden min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:flex">
              <span>{t("adm.backToSite")}</span><ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            {user?.role === "admin" && <AdminMailboxAlerts key={user.id} adminId={user.id} />}
            {user?.role === "admin" && <AdminAgricultureTedAlerts key={`ted-${user.id}`} adminId={user.id} />}
            <ActivityFeed toolbar />
          </div>
        </header>

        <div className="mx-auto max-w-[1700px] px-3 py-3 sm:px-5 lg:px-8 lg:py-5">
          <section id={pageContentId} ref={pageContent} tabIndex={-1} aria-labelledby={pageHeadingId}
            className="min-h-[65vh] scroll-mt-24 rounded-2xl border border-slate-700/20 bg-ink p-3 shadow-[0_18px_55px_rgba(15,23,42,.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-5 lg:rounded-[1.35rem] lg:p-7">
            {children}
          </section>
        </div>
      </div>

      {showAdminNav && mobileNavOpen && (
        <div id={mobileNavId} className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true"
          aria-label={t("adm.menu")} onKeyDown={onMobileKeyboard}>
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => closeMobileNav()} aria-hidden="true" />
          <aside ref={mobilePanel} className="absolute inset-y-0 start-0 flex w-[min(86vw,320px)] flex-col bg-[#101b33] text-paper shadow-2xl">
            <div className="flex h-[70px] items-center justify-between border-b border-white/[0.08] px-5">
              <Brand light />
              <button ref={mobileClose} type="button" onClick={() => closeMobileNav()} aria-label={t("adm.closeMenu")}
                className="grid h-11 w-11 place-items-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-soft">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <AdminNav overrides={overrides} onNavigate={() => closeMobileNav(false)} />
            {user && <div className="border-t border-white/[0.08] p-4">
              <AdminAccountMenu key={user.id} user={user} onLogout={onLogout}
                onLeave={() => closeMobileNav()}
                onCookies={source => {
                  const returnTo = mobileTrigger.current ?? source;
                  closeMobileNav(false);
                  openCookiePreferences(returnTo);
                }} />
            </div>}
          </aside>
        </div>
      )}
    </main>
  );
}

/** Shown when a signed-in user without the admin role opens /admin. */
export function NotAdmin() {
  const { t } = useI18n();
  return (
    <AdminShell>
      <div className="border border-paper/20 bg-steel p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-paper">{t("adm.notAdmin")}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-paper/60">{t("adm.notAdminHint")}</p>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-paper/40">{t("adm.needAdmin")}</p>
        <Link href="/hesabim" className="btn btn--primary btn--sm mt-5">
          {t("nav.account")} <span className="arw">→</span>
        </Link>
      </div>
    </AdminShell>
  );
}

export default function AdminDashboard() {
  const { t } = useI18n();
  const deployedVersion = import.meta.env.VITE_APP_VERSION || "dev";
  const deployedCommit = import.meta.env.VITE_COMMIT_SHA || "local";
  const stats = trpc.admin.stats.useQuery();
  const quotes = trpc.quotes.adminList.useQuery({});
  const orders = trpc.admin.orders.useQuery({});
  const delivery = trpc.quotes.deliveryStatus.useQuery();
  const latestRelease = trpc.admin.releaseStatus.useQuery(undefined, {
    staleTime: 5 * 60_000,
    retry: false,
  });
  const updateAvailable = Boolean(
    latestRelease.data && latestRelease.data.tag !== deployedVersion,
  );

  const q = stats.data?.quotes;
  const o = stats.data?.orders;
  const openOrders = o ? o.submitted + o.review + o.production + o.shipped : 0;
  // Ce qui demande une action : demandes jamais lues, et commandes envoyées par
  // le client mais pas encore passées en revue.
  const toAnswer = q?.new ?? 0;
  const toReview = o?.submitted ?? 0;
  const needsAction = toAnswer + toReview;
  const failed = stats.isError || orders.isError || quotes.isError;

  // Chaque indicateur porte son état : un chargement qui échoue n'affiche jamais 0.
  const cards = [
    {
      n: toAnswer,
      l: "adm.newQuotes" as const,
      href: "/admin/talepler",
      accent: toAnswer > 0,
      loading: stats.isLoading,
      error: stats.isError,
    },
    {
      n: toReview,
      l: "adm.ordersToReview" as const,
      href: "/admin/siparisler",
      accent: toReview > 0,
      loading: stats.isLoading,
      error: stats.isError,
    },
    {
      n: openOrders,
      l: "adm.openOrders" as const,
      href: "/admin/siparisler",
      accent: false,
      loading: stats.isLoading,
      error: stats.isError,
    },
    {
      n: q ? q.new + q.read + q.quoted + q.closed : 0,
      l: "adm.totalQuotes" as const,
      href: "/admin/talepler",
      accent: false,
      loading: stats.isLoading,
      error: stats.isError,
    },
  ];

  return (
    <AdminShell>
      {/* Configuration e-mail — dit la vérité sur l'acheminement des notifications. */}
      <div
        className={cn(
          "mb-5 border px-4 py-3 text-sm",
          delivery.isError
            ? "border-paper/20 bg-paper/5 text-paper/60"
            : delivery.data?.configured
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-brand/40 bg-brand/10 text-brand-soft",
        )}
      >
        <b className="font-mono text-[0.625rem] uppercase tracking-[0.12em]">{t("adm.emailConfigTitle")}</b>
        <p className="mt-1 text-xs leading-relaxed">
          {delivery.isError
            ? t("adm.error")
            : delivery.data?.configured
              ? `${t("adm.emailConfigOn")} ${delivery.data.recipient}`
              : t("adm.emailConfigVdsOff")}
        </p>
      </div>

      {/* Prochaine action : une seule ligne, la plus utile. */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-paper/15 bg-steel px-4 py-3">
        <div>
          <p className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/40">{t("adm.nextAction")}</p>
          <p className="mt-0.5 text-sm text-paper">
            {failed
              ? t("adm.statsError")
              : needsAction === 0
                ? t("adm.nextActionNone")
                : toReview > 0
                  ? `${t("adm.nextActionOrders")} · ${toReview}`
                  : `${t("adm.nextActionQuotes")} · ${toAnswer}`}
          </p>
        </div>
        <div className="flex gap-2">
          {!failed && toReview > 0 && (
            <Link href="/admin/siparisler" className="btn btn--primary btn--sm">
              {t("adm.nextActionOrders")} <span className="arw">→</span>
            </Link>
          )}
          {!failed && toReview === 0 && toAnswer > 0 && (
            <Link href="/admin/talepler" className="btn btn--primary btn--sm">
              {t("adm.nextActionQuotes")} <span className="arw">→</span>
            </Link>
          )}
          {failed && (
            <button type="button" onClick={() => void stats.refetch()} className="btn btn--ghost btn--sm text-paper">
              {t("adm.retry")}
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((s) => (
          <Link
            key={s.l}
            href={s.href}
            className={cn("group relative overflow-hidden rounded-xl border border-white/[0.09] bg-white/[0.035] px-5 py-5 transition duration-200 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.07]", s.accent && "border-brand/30 bg-brand/10")}
          >
            {s.accent && <span className="absolute inset-y-0 start-0 w-0.5 bg-brand" aria-hidden="true" />}
            <b className="block font-display text-3xl font-semibold text-paper">
              {s.error ? (
                <span className="text-base font-normal text-paper/40">{t("adm.error")}</span>
              ) : s.loading ? (
                <span className="inline-block h-6 w-10 animate-pulse bg-paper/15" aria-hidden="true" />
              ) : (
                s.n
              )}
            </b>
            <span className="mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-paper/45">{t(s.l)}</span>
          </Link>
        ))}
      </div>

      {/* Rappel : une demande n'est pas une commande. */}
      <p className="mt-3 text-xs leading-relaxed text-paper/40">{t("adm.quoteVsOrder")}</p>

      <section className="mt-5 grid gap-3 lg:grid-cols-2" aria-label={t("adm.mobileAppTitle")}>
        <div className="flex flex-col justify-between gap-5 rounded-xl border border-brand/30 bg-gradient-to-br from-[#1c3154] to-steel p-5 sm:flex-row sm:items-center">
          <div className="max-w-sm">
            <p className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-brand-soft">{t("adm.mobileAppTitle")}</p>
            <p className="mt-2 text-sm leading-relaxed text-paper/65">{t("adm.mobileAppHint")}</p>
          </div>
          <a href="/api/admin/mobile/latest.apk" download="semel-stock.apk" className="btn btn--primary btn--sm shrink-0">
            {t("adm.mobileAppDownload")} <span aria-hidden="true">↓</span>
          </a>
        </div>
        <div className="flex flex-col justify-between gap-5 rounded-xl border border-paper/15 bg-white/[0.035] p-5 sm:flex-row sm:items-center">
          <div className="max-w-sm">
            <p className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/70">{t("adm.mobileClientDownload")}</p>
            <p className="mt-2 text-sm leading-relaxed text-paper/50">{t("acc.mobileBody")}</p>
          </div>
          <a href="/api/admin/mobile/client/latest.apk" download="semel-client.apk" className="btn btn--ghost btn--sm shrink-0 text-paper">
            {t("adm.mobileClientDownload")} <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[0.65rem] text-paper/40">
        <span>{t("adm.deployedVersion")}: <strong className="font-mono text-paper/65">{deployedVersion}</strong></span>
        <span className="font-mono">{t("adm.commit")}: {deployedCommit.slice(0, 12)}</span>
        <span className={cn("font-mono", updateAvailable ? "text-amber-200" : "text-paper/45")}>
          {latestRelease.data
            ? `${t("adm.latestRelease")}: ${latestRelease.data.tag} · ${t(updateAvailable ? "adm.updateAvailable" : "adm.upToDate")}`
            : t("adm.releaseCheckUnavailable")}
        </span>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <a className="underline decoration-paper/20 underline-offset-4 hover:text-paper/75" href={latestRelease.data?.url ?? "https://github.com/kitokoh/semel-savunma-website/releases"} target="_blank" rel="noreferrer">
            {t("adm.viewReleases")}
          </a>
          <a className="underline decoration-paper/20 underline-offset-4 hover:text-paper/75" href="https://github.com/kitokoh/semel-savunma-website/actions/workflows/ci.yml" target="_blank" rel="noreferrer">
            {t("adm.deployRelease")}
          </a>
        </div>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {/* dernières demandes */}
        <div className="overflow-hidden rounded-xl border border-paper/15 bg-steel">
          <div className="flex items-center justify-between border-b border-paper/15 px-4 py-3">
            <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.latestQuotes")}</h2>
            <Link href="/admin/talepler" className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper">
              {t("adm.seeAll")} →
            </Link>
          </div>
          {quotes.isLoading && <p className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.loading")}</p>}
          {quotes.isError && <p className="px-4 py-8 text-center text-sm text-red-300">{t("adm.error")}</p>}
          {quotes.isSuccess && (
            <ul className="divide-y divide-paper/10">
              {(quotes.data ?? []).slice(0, 5).map((r) => (
                <li key={r.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-paper">{r.fullName}</p>
                      <p className="truncate font-mono text-[0.625rem] text-paper/45" dir="ltr">
                        {r.email}
                        {r.productCode ? ` · ${r.productCode}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0">
                      <StatusPill status={r.status} />
                    </span>
                  </div>
                </li>
              ))}
              {(quotes.data ?? []).length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.none")}</li>
              )}
            </ul>
          )}
        </div>

        {/* dernières commandes */}
        <div className="overflow-hidden rounded-xl border border-paper/15 bg-steel">
          <div className="flex items-center justify-between border-b border-paper/15 px-4 py-3">
            <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.latestOrders")}</h2>
            <Link href="/admin/siparisler" className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper">
              {t("adm.seeAll")} →
            </Link>
          </div>
          {orders.isLoading && <p className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.loading")}</p>}
          {orders.isError && <p className="px-4 py-8 text-center text-sm text-red-300">{t("adm.error")}</p>}
          {orders.isSuccess && (
            <ul className="divide-y divide-paper/10">
              {(orders.data?.items ?? []).slice(0, 5).map((r) => (
                <li key={r.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-medium text-paper" dir="ltr">
                        {r.reference}
                      </p>
                      <p className="truncate text-[0.6875rem] text-paper/45" dir="ltr">
                        {r.customerEmail ?? "—"}
                      </p>
                    </div>
                    <span className="shrink-0">
                      <StatusPill status={r.status} />
                    </span>
                  </div>
                </li>
              ))}
              {(orders.data?.items ?? []).length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.none")}</li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* commandes par statut */}
      <div className="mt-5 rounded-xl border border-paper/15 bg-steel p-4">
        <h2 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.byStatus")}</h2>
        {stats.isError && <p className="text-sm text-red-300">{t("adm.statsError")}</p>}
        {!stats.isError && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {(["submitted", "review", "production", "shipped", "delivered", "cancelled"] as const).map((st) => (
              <div
                key={st}
                className={cn(
                  "border px-3 py-2.5",
                  o?.[st] ? "border-paper/25" : "border-paper/10",
                )}
              >
                <b className="block font-display text-xl font-semibold text-paper">
                  {stats.isLoading ? <span className="inline-block h-4 w-6 animate-pulse bg-paper/15" aria-hidden="true" /> : (o?.[st] ?? 0)}
                </b>
                <span className="text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">{t(`st.${st}` as "st.submitted")}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
