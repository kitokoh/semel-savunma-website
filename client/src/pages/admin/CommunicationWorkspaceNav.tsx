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
    <nav
      aria-label={copy.title}
      data-communication-nav={variant}
      className={cn(
        "overflow-x-auto",
        header ? "min-w-0 max-w-full" : "mb-4 border-b border-paper/15",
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
  );
}
