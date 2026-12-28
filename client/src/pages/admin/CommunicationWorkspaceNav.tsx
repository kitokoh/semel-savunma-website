import { Link, useLocation } from "wouter";
import { useI18n } from "@/i18n/I18nProvider";
import type { Locale } from "@/i18n/dictionary";
import { cn } from "@/lib/utils";

type WorkspaceTab = "mailbox" | "contacts" | "templates" | "workflow" | "channels";

const labels = {
  fr: { title: "Espace communication", mailbox: "Boîte mail", contacts: "Contacts", templates: "Modèles", workflow: "Suivi communication", channels: "Newsletter, virements et avis" },
  en: { title: "Communication workspace", mailbox: "Mailbox", contacts: "Contacts", templates: "Templates", workflow: "Communication tracking", channels: "Newsletter, transfers and reviews" },
  tr: { title: "İletişim alanı", mailbox: "Posta kutusu", contacts: "Kişiler", templates: "Şablonlar", workflow: "İletişim takibi", channels: "Bülten, havaleler ve yorumlar" },
  ar: { title: "مساحة التواصل", mailbox: "صندوق البريد", contacts: "جهات الاتصال", templates: "القوالب", workflow: "متابعة التواصل", channels: "النشرة والحوالات والتقييمات" },
  ru: { title: "Раздел коммуникаций", mailbox: "Почта", contacts: "Контакты", templates: "Шаблоны", workflow: "Отслеживание коммуникаций", channels: "Рассылка, переводы и отзывы" },
  uk: { title: "Розділ комунікацій", mailbox: "Пошта", contacts: "Контакти", templates: "Шаблони", workflow: "Відстеження комунікацій", channels: "Розсилка, перекази й відгуки" },
} satisfies Record<Locale, Record<"title" | WorkspaceTab, string>>;

export function communicationWorkspaceItems(locale: Locale) {
  const copy = labels[locale];
  return [
    { id: "mailbox" as const, href: "/admin/mailbox", label: copy.mailbox },
    { id: "contacts" as const, href: "/admin/mailbox?tab=contacts", label: copy.contacts },
    { id: "templates" as const, href: "/admin/emails", label: copy.templates },
    { id: "workflow" as const, href: "/admin/communication", label: copy.workflow },
    { id: "channels" as const, href: "/admin/messages", label: copy.channels },
  ];
}

export function isWorkspaceItemActive(
  active: WorkspaceTab,
  item: { id: WorkspaceTab; href: string },
  location: string,
): boolean {
  if (active !== item.id) return false;
  const [itemPath, itemQuery = ""] = item.href.split("?", 2);
  const [path] = location.split("?", 1);
  if (path !== itemPath) return false;
  const itemTab = new URLSearchParams(itemQuery).get("tab");
  if (itemTab) {
    // Callers passing useLocation() omit query params, so active already identifies the tab.
    const [, rawQuery] = location.split("?", 2);
    return rawQuery === undefined ? true : new URLSearchParams(rawQuery).get("tab") === itemTab;
  }
  return true;
}

export function CommunicationWorkspaceNav({ active }: { active: WorkspaceTab }) {
  const { locale } = useI18n();
  const [location] = useLocation();
  const copy = labels[locale];
  return (
    <nav aria-label={copy.title} className="mb-4 overflow-x-auto border-b border-paper/15">
      <ul className="flex min-w-max gap-1 pb-2">
        {communicationWorkspaceItems(locale).map((item) => {
          const selected = isWorkspaceItemActive(active, item, location);
          return (
            <li key={item.id}>
              <Link href={item.href} aria-current={selected ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft",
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
