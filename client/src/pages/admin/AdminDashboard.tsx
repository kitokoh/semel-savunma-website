import { AdminDownloads } from "@/components/AndroidDownloads";
import { communicationWorkspaceItems, legacyCommunicationHref } from "./CommunicationWorkspaceNav";
import { AdminVersionStatus } from "./AdminVersionStatus";
import { ReleaseControlPanel } from "./ReleaseControlPanel";
import AdminMailboxAlerts from "./AdminMailboxAlerts";
import AdminDefenseTedAlerts from "./AdminDefenseTedAlerts";
import AdminAccountMenu from "./AdminAccountMenu";
import AdminAccountSecurity from "./AdminAccountSecurity";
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
  ListChecks,
  Menu,
  Package,
  Plug,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tag,
  Users,
  X,
  PanelsTopLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Languages,
  FolderTree,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { StatusPill } from "@/components/ui-kit";
import { Brand } from "@/components/SiteHeader";
import { GlobalProductSearch } from "@/components/GlobalProductSearch";
import type { Locale, TranslationKey } from "@/i18n/dictionary";
import { getAdminLabelOverride, type AdminLabelOverrides } from "@shared/admin-interface-labels";
import { cn } from "@/lib/utils";
import { isAdminPageActive } from "./admin-route-title";
import { ADMIN_TERMINOLOGY_PATH } from "./admin-terminology-coverage";

type NavItem = { href: string; key: TranslationKey; icon: LucideIcon };
type NavGroupKey = "adm.navCommunication" | "adm.navMain" | "adm.navProspecting" | "adm.navCatalog" | "adm.navContent" | "adm.navAdministration";
/** Un groupe du menu latéral : une seule destination, ou un raccourci vers la
 *  première page autorisée qui porte son nom (le bandeau de l'en-tête détaille
 *  les entrées, chaque page garde ses onglets). */
type NavGroup = {
  key: NavGroupKey;
  icon: LucideIcon;
  items: readonly NavItem[];
};

/** Les cinq familles qui restent à gauche. Administration et Contenu du site
 *  vivent dans le bandeau horizontal et le menu personnel. */


const skipToPage = {
  tr: "Ana içeriğe geç",
  fr: "Aller au contenu principal",
  en: "Skip to main content",
  ar: "انتقل إلى المحتوى الرئيسي",
  ru: "Перейти к основному содержанию",
  uk: "Перейти до основного вмісту",
} satisfies Record<Locale, string>;

const desktopMenuCopy = {
  fr: { show: "Ouvrir le menu latéral", hide: "Réduire le menu latéral" },
  en: { show: "Open sidebar", hide: "Collapse sidebar" },
  tr: { show: "Yan menüyü aç", hide: "Yan menüyü daralt" },
  ar: { show: "فتح القائمة الجانبية", hide: "طيّ القائمة الجانبية" },
  ru: { show: "Открыть боковое меню", hide: "Свернуть боковое меню" },
  uk: { show: "Відкрити бічне меню", hide: "Згорнути бічне меню" },
} satisfies Record<Locale, { show: string; hide: string }>;

const DASHBOARD: NavItem = { href: "/admin", key: "adm.dashboard", icon: LayoutDashboard };

const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: "adm.navCommunication",
    icon: Mail,
    items: [
      { href: "/admin/communication", key: "adm.communicationCenter", icon: Mail },
    ],
  },
  {
    key: "adm.navMain",
    icon: ListChecks,
    items: [
      { href: "/admin/siparisler", key: "adm.orders", icon: ShoppingCart },
      { href: "/admin/commandes-clients", key: "adm.customerOrders", icon: ShoppingCart },
      { href: "/admin/parcours-commercial", key: "adm.commercialFlow", icon: ClipboardList },
      { href: "/admin/talepler", key: "adm.quotes", icon: ClipboardList },
    ],
  },
  {
    key: "adm.navProspecting",
    icon: Mail,
    items: [
      { href: "/admin/prospection", key: "adm.prospectionModule", icon: Mail },
      { href: "/admin/prospection-pieces-detachees", key: "adm.defensePartsProspecting", icon: ShieldCheck },
    ],
  },
  {
    key: "adm.navCatalog",
    icon: Package,
    items: [
      { href: "/admin/urunler", key: "adm.products", icon: Package },
      { href: "/admin/categories", key: "adm.categories", icon: FolderTree },
      { href: "/admin/prix", key: "adm.prices", icon: Tag },
    ],
  },
  {
    key: "adm.navContent",
    icon: PanelsTopLeft,
    items: [
      { href: "/admin/pages", key: "adm.pages", icon: PanelsTopLeft },
      { href: "/admin/contenu", key: "adm.content", icon: FileText },
      { href: "/admin/blog", key: "adm.blog", icon: Newspaper },
      { href: "/admin/medias", key: "adm.media", icon: Image },
      { href: ADMIN_TERMINOLOGY_PATH, key: "adm.quality", icon: Languages },
    ],
  },
  {
    key: "adm.navAdministration",
    icon: Settings,
    items: [
      { href: "/admin/reglages", key: "adm.settings", icon: Settings },
      // Les modes de connexion client sont un onglet de la page Intégrations.
      { href: "/admin/integrations", key: "adm.integrations", icon: Plug },
      { href: "/admin/kullanicilar", key: "adm.users", icon: Users },
      { href: "/admin/analiz", key: "adm.analytics", icon: BarChart3 },
      { href: "/admin/denetim", key: "adm.audit", icon: ShieldCheck },
      { href: "/admin/historique", key: "adm.history", icon: History },
    ],
  },
];

// Keep hidden legacy routes labelled in the sticky page header while removing
// redundant/irrelevant destinations from the visible sidebar.
const HIDDEN_NAV: readonly NavItem[] = [
  { href: "/admin/demandes-entrantes", key: "adm.inboundRequests", icon: ListChecks },
  { href: "/admin/kkairis", key: "adm.kkairis", icon: RefreshCw },
];

/**
 * Anciennes adresses retirées du menu (#179) → page qui les remplace.
 * Les favoris et liens entrants restent valides par redirection.
 * Une adresse sans correspondance directe est ignorée (pas de boucle).
 */
export const ADMIN_LEGACY_REDIRECTS: Readonly<Record<string, string>> = {
  "/admin/emails": "/admin/communication?tab=templates",
  "/admin/messages": "/admin/communication?tab=channels",
  "/admin/mailbox": "/admin/communication",
  "/admin/connexions": "/admin/integrations?tab=login",
  // Le véhicule interactif se règle désormais dans l'onglet « Hero » du contenu.
  "/admin/reglages/vehicule": "/admin/contenu?tab=hero",
};

/** Cible d'une ancienne adresse admin, ou null si la route n'est pas redirigée. */
export function adminLegacyRedirect(location: string): string | null {
  const path = (location.split(/[?#]/, 1)[0] ?? "").replace(/\/+$/, "") || "/";
  if (!Object.hasOwn(ADMIN_LEGACY_REDIRECTS, path)) return null;
  if (path === "/admin/connexions") return ADMIN_LEGACY_REDIRECTS[path]!;
  if (path === "/admin/reglages/vehicule") return ADMIN_LEGACY_REDIRECTS[path]!;
  const search = location.split("#", 1)[0]?.split("?", 2)[1] ?? "";
  return legacyCommunicationHref(path, search);
}
/** Groupes qui quittent le menu latéral : leur contenu reste joignable par le
 *  bandeau de l'en-tête et le menu personnel, chaque page garde ses onglets. */
const TOP_NAV_GROUP_KEYS: readonly NavGroupKey[] = ["adm.navContent", "adm.navAdministration"];

/** Groupes du bandeau de l'en-tête, dans l'ordre du menu. */
export const TOP_NAV_GROUPS: readonly NavGroup[] = NAV_GROUPS.filter((group) => TOP_NAV_GROUP_KEYS.includes(group.key));

/** Groupes du menu latéral : uniquement les cinq familles laissées à gauche. */
export const SIDEBAR_NAV_GROUPS: readonly NavGroup[] = NAV_GROUPS.filter((group) => !TOP_NAV_GROUP_KEYS.includes(group.key));

export type AdminDestination = NavItem & {
  /** Libellé propre à l'écran (les onglets Communication en portent un). */
  label?: string;
  groupKey: NavGroupKey;
};

/** Le menu latéral ne liste plus les écrans : un clic ouvre la première
 *  destination autorisée de la famille. */
export function adminGroupDestination(group: NavGroup, locale: Locale): AdminDestination {
  if (group.key === "adm.navCommunication") {
    const first = communicationWorkspaceItems(locale)[0];
    if (first) return { href: first.href, key: group.key, label: first.label, icon: Mail, groupKey: group.key };
  }
  const item = group.items[0];
  return { ...item, groupKey: group.key };
}

function currentSection(location: string) {
  return NAV_GROUPS.find(group => group.items.some(item => isAdminPageActive(location, item.href)));
}

function hasSectionTabs(group?: NavGroup) {
  return !!group && group.items.length > 1;
}

const ALL_NAV = [DASHBOARD, ...NAV_GROUPS.flatMap((group) => group.items), ...HIDDEN_NAV];

export function isAdminNavSelection(event: Pick<MouseEvent, "defaultPrevented" | "button" | "metaKey" | "altKey" | "ctrlKey" | "shiftKey">) {
  return !event.defaultPrevented && event.button === 0 &&
    !event.metaKey && !event.altKey && !event.ctrlKey && !event.shiftKey;
}

export function AdminNav({ onNavigate, overrides }: { onNavigate?: () => void; overrides?: AdminLabelOverrides }) {
  const { t, locale } = useI18n();
  const [location] = useLocation();
  const nav = useRef<HTMLElement>(null);
  const currentLabel = (key: TranslationKey) => getAdminLabelOverride(overrides, key) ?? t(key);

  useEffect(() => {
    const scroller = nav.current;
    const activeLink = scroller?.querySelector('[aria-current]');
    if (!scroller || !activeLink || scroller.clientHeight === 0) return;
    const visible = scroller.getBoundingClientRect();
    const link = activeLink.getBoundingClientRect();
    // Keep a deeply-linked active item visible without moving document focus/scroll.
    if (link.top < visible.top + 6) scroller.scrollTop += link.top - visible.top - 6;
    else if (link.bottom > visible.bottom - 6) scroller.scrollTop += link.bottom - visible.bottom + 6;
  }, [location]);

  function renderItem(item: NavItem, group?: NavGroup) {
    const Icon = item.icon;
    const active = group ? currentSection(location) === group : isAdminPageActive(location, item.href);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={active ? (hasSectionTabs(group) ? "location" : "page") : undefined}
          onClick={onNavigate ? (event) => {
            if (isAdminNavSelection(event)) onNavigate();
          } : undefined}
          className={cn(
            "group relative flex min-h-11 items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-[0.8rem] font-medium leading-snug transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-soft lg:min-h-10",
            active
              ? "border-white/15 bg-white/[0.12] font-semibold text-white"
              : "border-transparent text-white/75 hover:bg-white/[0.07] hover:text-white",
          )}
        >
          {active && <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-brand-soft" aria-hidden="true" />}
          <Icon className={cn("size-4 shrink-0", active ? "text-brand-soft" : "text-white/55 group-hover:text-white/75")} strokeWidth={1.8} aria-hidden="true" />
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{currentLabel(item.key)}</span>
          {active && <ChevronRight className="size-3.5 shrink-0 text-white/70 rtl:rotate-180" aria-hidden="true" />}
        </Link>
      </li>
    );
  }

  return (
    <nav ref={nav} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3" aria-label={t("adm.title")}>
      <ul className="mb-2 rounded-xl border border-white/10 bg-white/[0.04] p-1">{renderItem(DASHBOARD)}</ul>
      <div className="space-y-1.5">
        {SIDEBAR_NAV_GROUPS.map((group) => {
          const destination = adminGroupDestination(group, locale);
          return (
            <section key={group.key} aria-label={currentLabel(group.key)}>
              <ul>{renderItem({ ...destination, key: group.key, icon: group.icon }, group)}</ul>
            </section>
          );
        })}
      </div>
    </nav>
  );
}

/** Adresse réellement ouverte par un onglet de section (Hero est l'entrée du contenu). */
function sectionTabHref(item: NavItem) {
  return item.href === "/admin/contenu" ? "/admin/contenu?tab=hero" : item.href;
}

/**
 * Sélecteur compact des onglets de la section active, pour les écrans étroits
 * où la rangée d'onglets du bandeau ne tient pas. La section active reste
 * lisible dans le bouton ; le menu déroulant est le seul autre chemin.
 */
export function AdminSectionSelect({ onNavigate, overrides }: { onNavigate?: () => void; overrides?: AdminLabelOverrides }) {
  const { t } = useI18n();
  const [location] = useLocation();
  const currentLabel = (key: TranslationKey) => getAdminLabelOverride(overrides, key) ?? t(key);
  const group = currentSection(location);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  };
  useEffect(() => { setOpen(false); }, [location]);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: globalThis.MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);
  if (!group || !hasSectionTabs(group)) return null;
  const active = group.items.find((item) => isAdminPageActive(location, item.href)) ?? group.items[0]!;
  const ActiveIcon = active.icon;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (!open || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    const items = Array.from(wrapper.current?.querySelectorAll<HTMLElement>("[data-admin-section-item]") ?? []);
    if (items.length === 0) return;
    event.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "ArrowDown"
      ? (at < 0 || at === items.length - 1 ? 0 : at + 1)
      : (at <= 0 ? items.length - 1 : at - 1);
    items[next]?.focus();
  };
  return (
    <div ref={wrapper} data-admin-section-select="true" className="relative min-w-0 lg:hidden" onKeyDown={onKeyDown}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${currentLabel(group.key)} — ${currentLabel(active.key)}`}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-start text-xs font-semibold leading-snug text-[#152541] transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <ActiveIcon className="size-4 shrink-0 text-brand" strokeWidth={1.8} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{currentLabel(active.key)}</span>
        <ChevronRight className={cn("size-4 shrink-0 text-slate-500 transition-transform", open ? "-rotate-90 rtl:rotate-90" : "rotate-90 rtl:rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <ul id={listId} role="menu" aria-label={currentLabel(group.key)} data-admin-section-menu="true"
          className="absolute start-0 top-full z-40 mt-1 w-[min(18rem,calc(100vw-1.5rem))] max-w-[calc(100vw-1.5rem)] max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/10">
          {group.items.map((item) => {
            const Icon = item.icon;
            const selected = item.href === active.href;
            return (
              <li key={item.href} role="none">
                <Link href={sectionTabHref(item)} role="menuitem" data-admin-section-item="true"
                  aria-current={selected ? "page" : undefined}
                  onClick={(event) => {
                    if (!isAdminNavSelection(event)) return;
                    close();
                    onNavigate?.();
                  }}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium leading-snug focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                    selected ? "bg-brand/10 font-semibold text-[#152541]" : "text-slate-600 hover:bg-slate-50 hover:text-[#152541]",
                  )}>
                  <Icon className={cn("size-4 shrink-0", selected ? "text-brand" : "text-slate-400")} strokeWidth={1.8} aria-hidden="true" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{currentLabel(item.key)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Only the current workspace is visible. The links don't mount the other pages. */
export function AdminTopNav({ onNavigate, overrides }: { onNavigate?: () => void; overrides?: AdminLabelOverrides }) {
  const { t } = useI18n();
  const [location] = useLocation();
  const currentLabel = (key: TranslationKey) => getAdminLabelOverride(overrides, key) ?? t(key);
  const group = currentSection(location);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const scroller = nav.current;
    const link = scroller?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!scroller || !link) return;
    const area = scroller.getBoundingClientRect(), item = link.getBoundingClientRect();
    if (item.left < area.left) scroller.scrollLeft += item.left - area.left;
    else if (item.right > area.right) scroller.scrollLeft += item.right - area.right;
  }, [location]);
  if (!group || !hasSectionTabs(group)) return null;
  return (
    <>
      <AdminSectionSelect onNavigate={onNavigate} overrides={overrides} />
      <nav ref={nav} aria-label={currentLabel(group.key)} data-admin-top-nav="true"
        className="hidden min-w-0 items-center overflow-x-auto lg:flex">
        <ul className="flex min-w-max items-center gap-1 lg:gap-1.5">
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isAdminPageActive(location, item.href);
            return (
              <li key={item.href}>
                <Link href={sectionTabHref(item)}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate ? (event) => {
                    if (isAdminNavSelection(event)) onNavigate();
                  } : undefined}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium leading-snug transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand lg:min-h-10",
                    active
                      ? "border-brand/40 bg-brand/10 font-semibold text-[#152541]"
                      : "border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-[#152541]",
                  )}>
                  <Icon className={cn("size-4 shrink-0", active ? "text-brand" : "text-slate-400")} strokeWidth={1.8} aria-hidden="true" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{currentLabel(item.key)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

export function adminDrawerTabTarget(length: number, position: number, backward: boolean) {
  if (length <= 0) return undefined;
  if (position < 0 || (backward && position === 0) || (!backward && position === length - 1))
    return backward ? length - 1 : 0;
  return undefined;
}

export function AdminShell({ children, readOnlyNotice = true, lightWorkspace = false, headerNav }: { children: React.ReactNode; readOnlyNotice?: boolean; lightWorkspace?: boolean; headerNav?: React.ReactNode }) {
  const { t, locale } = useI18n();
  const { user, logout } = useAuth();
  const utils = trpc.useUtils();
  const [location, navigate] = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [security, setSecurity] = useState<{ userId: string; restoreFocus: HTMLButtonElement } | null>(null);
  const mobileNavId = useId();
  const pageHeadingId = useId();
  const pageContentId = useId();
  const pageContent = useRef<HTMLElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const restoreMobileFocus = useRef(false);
  const mobileClose = useRef<HTMLButtonElement>(null);
  const mobilePanel = useRef<HTMLElement>(null);
  const desktopMenuId = useId();
  const desktopSidebar = useRef<HTMLElement>(null);
  const [desktopNavOpen, setDesktopNavOpen] = useState(true);
  const desktopMenuLabel = desktopMenuCopy[locale][desktopNavOpen ? "hide" : "show"];
  const [hideDesktopTooltip, setHideDesktopTooltip] = useState(false);
  const showAdminNav = user?.role === "admin";
  // Un rôle magasin (viewer, operator, manager) n'ouvre jamais l'administration :
  // l'écran le dit et ne propose que la consultation, le serveur refusant les écritures.
  const readOnlyShell = readOnlyNotice && !!user && !showAdminNav;
  const adminLabels = trpc.adminInterfaceLabels.labels.useQuery({ locale }, {
    enabled: showAdminNav, retry: false, staleTime: 30_000,
  });
  const overrides = showAdminNav ? adminLabels.data?.overrides : undefined;
  // Une seule rangée dans le bandeau : soit les onglets de la section, soit
  // la navigation d'espace fournie par la page (Communication), jamais les deux.
  const sectionTabs = showAdminNav && !headerNav && hasSectionTabs(currentSection(location));
  const topNav = sectionTabs ? <AdminTopNav overrides={overrides} /> : undefined;
  const activePage = ALL_NAV.find((item) => isAdminPageActive(location, item.href));
  const titleKey = activePage?.key ?? "adm.dashboard";
  const pageTitle = getAdminLabelOverride(overrides, titleKey) ?? t(titleKey);
  useProfileCookiePreferences(!!user);

  useEffect(() => {
    if (mobileNavOpen || !restoreMobileFocus.current) return;
    restoreMobileFocus.current = false;
    // Wait for the content surface to lose inert after the drawer is removed.
    mobileTrigger.current?.focus();
  }, [mobileNavOpen]);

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

  function openSecurity(restoreFocus: HTMLButtonElement) {
    if (user?.role === "admin") setSecurity({ userId: user.id, restoreFocus });
  }

  function closeSecurity() {
    setSecurity(null);
    window.requestAnimationFrame(() => security?.restoreFocus.focus());
  }

  function closeMobileNav(restoreFocus = true) {
    restoreMobileFocus.current = restoreFocus;
    setMobileNavOpen(false);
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
      <aside id={desktopMenuId} ref={desktopSidebar} hidden={showAdminNav && !desktopNavOpen}
        className={cn("fixed inset-y-0 start-0 z-30 hidden w-[264px] flex-col border-e border-white/5 bg-[#101b33] text-paper shadow-2xl shadow-ink/20",
          (!showAdminNav || desktopNavOpen) && "lg:flex")}>
        <div className="flex h-[76px] items-center border-b border-white/[0.08] px-5">
          <Brand light />
        </div>
        {showAdminNav && <AdminNav overrides={overrides} />}
        {user && <div className="mt-auto border-t border-white/[0.08] p-4">
          <AdminAccountMenu key={user.id} user={user} onLogout={onLogout} onCookies={openCookiePreferences} onSecurity={openSecurity}
            />
        </div>}
      </aside>

      <div className={cn("min-h-screen", (!showAdminNav || desktopNavOpen) && "lg:ps-[264px]")} inert={(showAdminNav && mobileNavOpen) || undefined}>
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
            {showAdminNav && <div className="group relative hidden shrink-0 lg:block"
              onPointerEnter={() => setHideDesktopTooltip(false)}>
              <button
                type="button"
                onClick={event => {
                  setHideDesktopTooltip(true);
                  setDesktopNavOpen(!desktopNavOpen);
                  if (!desktopNavOpen && event.detail === 0) window.requestAnimationFrame(() => {
                    const item = desktopSidebar.current?.querySelector<HTMLElement>('nav [aria-current]')
                      ?? desktopSidebar.current?.querySelector<HTMLElement>('nav a[href]');
                    item?.focus();
                  });
                }}
                onFocus={() => setHideDesktopTooltip(false)}
                onKeyDown={event => {
                  if (event.key === "Escape") setHideDesktopTooltip(true);
                }}
                aria-label={desktopMenuLabel}
                aria-expanded={desktopNavOpen}
                aria-controls={desktopMenuId}
                className={cn("peer grid size-11 place-items-center rounded-xl border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  desktopNavOpen
                    ? "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                    : "border-slate-800 bg-[#172747] text-white hover:bg-[#263f67]")}>
                {desktopNavOpen ? <PanelLeftClose className="size-5 rtl:rotate-180" aria-hidden="true" />
                  : <PanelLeftOpen className="size-5 rtl:rotate-180" aria-hidden="true" />}
              </button>
              {!hideDesktopTooltip && <span aria-hidden="true"
                className="invisible absolute start-0 top-full z-10 w-max max-w-56 pt-1.5 group-hover:visible peer-focus-visible:visible">
                <span className="block rounded-lg bg-[#172747] px-2.5 py-1.5 text-start text-xs font-medium leading-snug text-white shadow-md">
                  {desktopMenuLabel}
                </span>
              </span>}
            </div>}
            <h1 id={pageHeadingId} className="min-w-0 break-words font-display text-base font-semibold leading-tight tracking-tight text-[#152541] sm:text-xl">
              {pageTitle}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link href="/" className="hidden min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:flex">
              <span>{t("adm.backToSite")}</span><ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            {user?.role === "admin" && <AdminMailboxAlerts key={user.id} adminId={user.id} />}
            {user?.role === "admin" && <AdminDefenseTedAlerts key={`ted-defense-${user.id}`} adminId={user.id} />}
            <ActivityFeed toolbar />
          </div>
        </header>

        {/* Navigation d'espace (Communication) : rendue dans le bandeau dès que le
            bandeau DK fournit cet emplacement. Sans emplacement, la page garde sa
            propre barre d'onglets dans le contenu. */}
        {(topNav || headerNav) && <div data-admin-header-nav="true"
          className="flex min-w-0 items-center gap-2 border-b border-slate-200/80 bg-white/95 px-3 py-1.5 backdrop-blur-xl sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            {topNav}
            {headerNav && <div className="min-w-0 flex-1">{headerNav}</div>}
          </div>
        </div>}

        <div className="mx-auto max-w-[1700px] px-3 py-3 sm:px-5 lg:px-8 lg:py-5">
          {readOnlyShell && <p role="note" data-admin-readonly="true"
            className="mb-3 rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs font-medium leading-snug text-amber-900 sm:px-4">
            <span className="font-semibold">{t("adm.readOnly")}</span>{" — "}{t("adm.readOnlyHint")}
          </p>}
          <section id={pageContentId} ref={pageContent} tabIndex={-1} aria-labelledby={pageHeadingId}
            className={lightWorkspace
              ? "min-h-[65vh] scroll-mt-24 text-slate-900 focus-visible:outline-2 focus-visible:outline-brand"
              : "min-h-[65vh] scroll-mt-24 rounded-2xl border border-slate-700/20 bg-ink p-3 shadow-[0_18px_55px_rgba(15,23,42,.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-5 lg:rounded-[1.35rem] lg:p-7"}>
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
            {sectionTabs && <div className="border-b border-white/[0.08] bg-white px-3 py-2">
              <AdminTopNav overrides={overrides} onNavigate={() => closeMobileNav(false)} />
            </div>}
            <AdminNav overrides={overrides} onNavigate={() => closeMobileNav(false)} />
            {user && <div className="border-t border-white/[0.08] p-4">
              <AdminAccountMenu key={user.id} user={user} onLogout={onLogout}
                onLeave={() => closeMobileNav()}
                onSecurity={source => {
                  closeMobileNav(false);
                  openSecurity(mobileTrigger.current ?? source);
                }}
                onCookies={source => {
                  const returnTo = mobileTrigger.current ?? source;
                  closeMobileNav(false);
                  openCookiePreferences(returnTo);
                }} />
            </div>}
          </aside>
        </div>
      )}
      {security && user?.role === "admin" && security.userId === user.id &&
        <AdminAccountSecurity name={user.name} email={user.email} onDismiss={closeSecurity} />}
    </main>
  );
}

/** Shown when a signed-in user without the admin role opens /admin. */
export function NotAdmin() {
  const { t } = useI18n();
  return (
    <AdminShell readOnlyNotice={false}>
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
  const { t, locale } = useI18n();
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
  const mainRevision = trpc.admin.mainRevision.useQuery(undefined, {
    staleTime: 5 * 60_000,
    retry: false,
  });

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

      <GlobalProductSearch variant="panel" className="mb-5" />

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

      <AdminDownloads />

      <AdminVersionStatus
        locale={locale}
        t={t}
        deployedVersion={deployedVersion}
        deployedCommit={deployedCommit}
        release={latestRelease.isError ? null : latestRelease.data}
        main={mainRevision.isError ? null : mainRevision.data}
      />

      <ReleaseControlPanel locale={locale} />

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
