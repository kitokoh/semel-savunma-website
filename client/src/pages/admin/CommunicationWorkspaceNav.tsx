import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { cn } from "@/lib/utils";

export type WorkspaceTab = "mailbox" | "contacts" | "templates" | "workflow" | "channels" | "supports";
export const WORKSPACE_TABS: readonly WorkspaceTab[] = [
  "mailbox", "contacts", "templates", "workflow", "channels", "supports",
];

/**
 * Entrée réservée au composant Campagnes (lot DT). Elle n'est jamais rendue
 * ici : le menu garde six destinations et la route `?tab=campaigns` reste
 * inconnue du routeur tant que DT ne l'a pas livrée.
 */
export const CAMPAIGNS_ENTRY = {
  id: "campaigns",
  href: "/admin/communication?tab=campaigns",
  reservedFor: "DT",
} as const;

const labels = {
  fr: { title: "Espace communication", mailbox: "Boîte mail", contacts: "Contacts", templates: "Modèles", workflow: "Suivi communication", channels: "Newsletter, virements et avis", supports: "Supports de communication" },
  en: { title: "Communication workspace", mailbox: "Mailbox", contacts: "Contacts", templates: "Templates", workflow: "Communication tracking", channels: "Newsletter, transfers and reviews", supports: "Communication documents" },
  tr: { title: "İletişim alanı", mailbox: "Posta kutusu", contacts: "Kişiler", templates: "Şablonlar", workflow: "İletişim takibi", channels: "Bülten, havaleler ve yorumlar", supports: "İletişim belgeleri" },
  ar: { title: "مساحة التواصل", mailbox: "صندوق البريد", contacts: "جهات الاتصال", templates: "القوالب", workflow: "متابعة التواصل", channels: "النشرة والحوالات والتقييمات", supports: "مستندات التواصل" },
  ru: { title: "Раздел коммуникаций", mailbox: "Почта", contacts: "Контакты", templates: "Шаблоны", workflow: "Отслеживание коммуникаций", channels: "Рассылка, переводы и отзывы", supports: "Документы для коммуникаций" },
  uk: { title: "Розділ комунікацій", mailbox: "Пошта", contacts: "Контакти", templates: "Шаблони", workflow: "Відстеження комунікацій", channels: "Розсилка, перекази й відгуки", supports: "Документи для комунікацій" },
} satisfies Record<Locale, Record<"title" | WorkspaceTab, string>>;

/** Toutes les rubriques communication vivent dans un seul menu et se parcourent par onglets. */
export function communicationWorkspaceItems(locale: Locale) {
  const copy = labels[locale];
  return [
    { id: "mailbox" as const, href: "/admin/communication", label: copy.mailbox },
    { id: "contacts" as const, href: "/admin/communication?tab=contacts", label: copy.contacts },
    { id: "templates" as const, href: "/admin/communication?tab=templates", label: copy.templates },
    { id: "workflow" as const, href: "/admin/communication?tab=workflow", label: copy.workflow },
    { id: "channels" as const, href: "/admin/communication?tab=channels", label: copy.channels },
    { id: "supports" as const, href: "/admin/communication?tab=supports", label: copy.supports },
  ];
}

export function isWorkspaceItemActive(
  active: WorkspaceTab,
  item: { id: WorkspaceTab; href: string },
  location: string,
): boolean {
  if (active !== item.id) return false;
  const [itemPath, itemQuery = ""] = item.href.split("?", 2);
  const [path, rawQuery] = location.split("?", 2);
  const itemTab = new URLSearchParams(itemQuery).get("tab");
  // Hors de la route workspace (rendu autonome / redirection), l'onglet actif fait foi.
  if (path !== itemPath) return true;
  if (!itemTab) return true;
  // `useLocation()` de wouter omet la query : l'onglet actif suffit alors.
  return rawQuery === undefined ? true : new URLSearchParams(rawQuery).get("tab") === itemTab;
}

const workflowPanels = ["models", "procedures", "plans", "tests", "history", "push", "bulletin"];

export function resolveWorkspaceTab(search: string): WorkspaceTab {
  const tab = new URLSearchParams(search).get("tab");
  if (tab && workflowPanels.includes(tab)) return "workflow";
  return WORKSPACE_TABS.includes(tab as WorkspaceTab) ? tab as WorkspaceTab : "mailbox";
}

/** Anciennes adresses et liens profonds → onglet unique de la page Communication. */
export function legacyCommunicationHref(path: string, search = ""): string {
  const params = new URLSearchParams(search);
  const tab = params.get("tab");
  if (path === "/admin/mailbox") {
    return tab === "contacts" ? "/admin/communication?tab=contacts" : "/admin/communication";
  }
  if (path === "/admin/emails") return "/admin/communication?tab=templates";
  if (path === "/admin/messages") {
    const panel = tab && ["reviews", "transfers", "newsletter"].includes(tab) ? `&panel=${tab}` : "";
    return `/admin/communication?tab=channels${panel}`;
  }
  if (path === "/admin/communication") {
    const panel = tab && workflowPanels.includes(tab) ? `&panel=${tab}` : "";
    return `/admin/communication?tab=workflow${panel}`;
  }
  return "/admin/communication";
}

/**
 * Barre d'onglets de la communication.
 *
 * `variant="header"` : rendue dans le bandeau DK, sans marge basse ni filet,
 * pour tenir sur une seule ligne défilante sur petit écran.
 * `variant="content"` : rendue dans le contenu (repli quand le bandeau DK
 * n'est pas encore intégré), avec son filet de séparation.
 */
/** Menu compact des rubriques, pour les écrans étroits du bandeau. */
export function CommunicationWorkspaceSelect({ active, onNavigate }: { active: WorkspaceTab; onNavigate?: () => void }) {
  const { locale } = useI18n();
  const [location] = useLocation();
  const copy = labels[locale];
  const [open, setOpen] = useState(false);
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const items = communicationWorkspaceItems(locale);
  const current = items.find((item) => isWorkspaceItemActive(active, item, location)) ?? items[0]!;
  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  };
  useEffect(() => { setOpen(false); }, [location, active]);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: globalThis.MouseEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (!open || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    const links = Array.from(wrapper.current?.querySelectorAll<HTMLElement>("[data-communication-select-item]") ?? []);
    if (links.length === 0) return;
    event.preventDefault();
    const at = links.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "ArrowDown"
      ? (at < 0 || at === links.length - 1 ? 0 : at + 1)
      : (at <= 0 ? links.length - 1 : at - 1);
    links[next]?.focus();
  };
  return (
    <div ref={wrapper} data-communication-select="true" className="relative min-w-0 lg:hidden" onKeyDown={onKeyDown}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${copy.title} — ${current.label}`}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-start text-xs font-semibold leading-snug text-[#152541] transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="min-w-0 flex-1 truncate">{current.label}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-slate-500 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>
      {open && (
        <ul id={listId} role="menu" aria-label={copy.title} data-communication-select-menu="true"
          className="absolute start-0 top-full z-40 mt-1 w-[min(18rem,calc(100vw-1.5rem))] max-w-[calc(100vw-1.5rem)] max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/10">
          {items.map((item) => {
            const selected = item.id === current.id;
            return (
              <li key={item.id} role="none">
                <Link href={item.href} role="menuitem" data-communication-select-item="true"
                  aria-current={selected ? "page" : undefined}
                  onClick={(event) => {
                    if (event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
                    close();
                    onNavigate?.();
                  }}
                  className={cn(
                    "flex min-h-11 items-center rounded-lg px-2.5 py-1.5 text-xs font-medium leading-snug focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                    selected ? "bg-brand/10 font-semibold text-[#152541]" : "text-slate-600 hover:bg-slate-50 hover:text-[#152541]",
                  )}>
                  <span className="min-w-0 [overflow-wrap:anywhere]">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CommunicationWorkspaceNav({
  active,
  variant = "content",
}: {
  active: WorkspaceTab;
  variant?: "content" | "header";
}) {
  const { locale } = useI18n();
  const [location] = useLocation();
  const copy = labels[locale];
  const header = variant === "header";
  return (
    <>
      {header && <CommunicationWorkspaceSelect active={active} />}
      <nav
        aria-label={copy.title}
        data-communication-nav={variant}
        className={cn(
          "overflow-x-auto",
          header ? "hidden min-w-0 max-w-full lg:block" : "mb-4 border-b border-paper/15",
        )}
      >
        <ul className={cn("flex gap-1", header ? "min-w-max items-center" : "min-w-max pb-2")}>
          {communicationWorkspaceItems(locale).map((item) => {
            const selected = isWorkspaceItemActive(active, item, location);
            return (
              <li key={item.id}>
                <Link href={item.href} aria-current={selected ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-10 items-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft",
                    header ? "whitespace-nowrap" : "",
                    selected ? "border-brand/40 bg-brand/15 text-brand-soft" : "border-transparent text-paper/65 hover:border-paper/15 hover:bg-paper/5 hover:text-paper",
                  )}>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
