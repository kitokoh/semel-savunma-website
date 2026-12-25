import type { KeyboardEvent, ReactNode } from "react";
import { Activity, Bell, CloudDownload, ShieldCheck, Tractor, KeyRound, Mail, MessageCircle, Smartphone, Sparkles, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

export const integrationTabs = ["channels", "login", "backups", "ai-api", "monitoring", "agriculture", "defense", "efatura"] as const;
export type IntegrationTab = (typeof integrationTabs)[number];

const area = {
  agriculture: { icon: Tractor, border: "border-emerald-400/50 bg-emerald-400/10", badge: "bg-emerald-400/15 text-emerald-200" },
  defense: { icon: ShieldCheck, border: "border-sky-400/50 bg-sky-400/10", badge: "bg-sky-400/15 text-sky-200" },
  channels: { icon: Bell, border: "border-sky-400/50 bg-sky-400/10", badge: "bg-sky-400/15 text-sky-200" },
  login: { icon: KeyRound, border: "border-indigo-400/50 bg-indigo-400/10", badge: "bg-indigo-400/15 text-indigo-200" },
  backups: { icon: CloudDownload, border: "border-amber-400/50 bg-amber-400/10", badge: "bg-amber-400/15 text-amber-200" },
  "ai-api": { icon: Sparkles, border: "border-violet-400/50 bg-violet-400/10", badge: "bg-violet-400/15 text-violet-200" },
  monitoring: { icon: Activity, border: "border-emerald-400/50 bg-emerald-400/10", badge: "bg-emerald-400/15 text-emerald-200" },
  efatura: { icon: FileText, border: "border-amber-400/50 bg-amber-400/10", badge: "bg-amber-400/15 text-amber-200" },
} as const;

export function resolveIntegrationTab(search: string): IntegrationTab {
  const active = new URLSearchParams(search).get("tab");
  return integrationTabs.find(tab => tab === active) ?? "channels";
}

export function integrationTabFromKey(tab: IntegrationTab, key: string, rtl: boolean): IntegrationTab | undefined {
  if (key === "Home") return integrationTabs[0];
  if (key === "End") return integrationTabs.at(-1);
  if (key !== "ArrowRight" && key !== "ArrowLeft") return;
  const direction = (key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1);
  return integrationTabs[(integrationTabs.indexOf(tab) + direction + integrationTabs.length) % integrationTabs.length];
}

export function IntegrationTabs({
  activeTab, label, tabLabel, rtl, onChange,
}: {
  activeTab: IntegrationTab;
  label: string;
  tabLabel: (tab: IntegrationTab) => string;
  rtl: boolean;
  onChange: (tab: IntegrationTab) => void;
}) {
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, tab: IntegrationTab) {
    const next = integrationTabFromKey(tab, event.key, rtl);
    if (!next) return;
    event.preventDefault();
    onChange(next);
    document.getElementById("integration-tab-" + next)?.focus();
  }

  return <div role="tablist" aria-label={label} className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-6">
    {integrationTabs.map(tab => {
      const active = activeTab === tab;
      const { icon: Icon, badge, border } = area[tab];
      return <button key={tab} type="button" role="tab" id={`integration-tab-${tab}`}
        aria-controls={`integration-panel-${tab}`} aria-selected={active} tabIndex={active ? 0 : -1}
        onKeyDown={event => onKeyDown(event, tab)} onClick={() => onChange(tab)}
        className={cn("flex min-h-14 min-w-0 items-center gap-2 rounded-xl border px-2 py-2 text-start text-xs font-semibold leading-snug transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 sm:gap-3 sm:px-3 sm:text-sm",
          active ? border + " text-paper" : "border-paper/15 bg-paper/[0.04] text-paper/80 hover:border-paper/35 hover:bg-paper/[0.08]")}>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg sm:size-8", badge)}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 [overflow-wrap:anywhere]">{tabLabel(tab)}</span>
      </button>;
    })}
  </div>;
}

const channel = {
  firebase: { icon: Smartphone, surface: "border-sky-400/35", badge: "bg-sky-400/15 text-sky-200" },
  whatsapp: { icon: MessageCircle, surface: "border-emerald-400/35", badge: "bg-emerald-400/15 text-emerald-200" },
  email: { icon: Mail, surface: "border-indigo-400/35", badge: "bg-indigo-400/15 text-indigo-200" },
  resend: { icon: Mail, surface: "border-paper/15", badge: "bg-paper/10 text-paper/80" },
} as const;

type IntegrationChannel = keyof typeof channel;
const jumps = ["firebase", "whatsapp", "email"] as const;
const quickNavLabel: Record<string, string> = {
  fr: "Accès rapide aux canaux", en: "Jump to a channel", tr: "Kanallara hızlı erişim",
  ar: "انتقال سريع إلى القنوات", ru: "Быстрый переход к каналам", uk: "Швидкий перехід до каналів",
};

export const integrationSurface = "min-w-0 rounded-xl border bg-steel p-3.5 sm:p-5";
export const integrationFocus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300";
export const integrationChannelGrid = "grid items-start gap-3 sm:gap-4 xl:grid-cols-2";

export function NotificationJumpLinks({ locale, labels }: { locale: string; labels: Record<(typeof jumps)[number], string> }) {
  return <nav aria-label={quickNavLabel[locale] ?? quickNavLabel.en} className="flex flex-wrap gap-2">
    {jumps.map(key => {
      const { icon: Icon, badge } = channel[key];
      return <a key={key} href={`#integration-channel-${key}`}
        className={cn("inline-flex min-h-10 max-w-full items-center gap-2 rounded-lg border border-paper/15 px-2.5 text-xs text-paper/80 hover:border-paper/35 hover:text-paper", integrationFocus)}>
        <span className={cn("grid size-6 shrink-0 place-items-center rounded-md", badge)}>
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
        <span className="min-w-0 [overflow-wrap:anywhere]">{labels[key]}</span>
      </a>;
    })}
  </nav>;
}

export function IntegrationChannelCard({
  id, title, status, meta, children,
}: {
  id: IntegrationChannel;
  title: string;
  status?: { text: string; ready: boolean };
  meta?: ReactNode;
  children: ReactNode;
}) {
  const { icon: Icon, surface, badge } = channel[id];
  const sectionId = "integration-channel-" + id;
  return <section id={sectionId} aria-labelledby={sectionId + "-title"} tabIndex={-1}
    className={cn(integrationSurface, surface, integrationFocus, "scroll-mt-20")}>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", badge)}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 id={sectionId + "-title"} className="font-display text-base font-semibold leading-snug text-paper [overflow-wrap:anywhere] sm:text-lg">{title}</h3>
          {status && <p className={cn("mt-1 text-xs font-semibold", status.ready ? "text-emerald-300" : "text-amber-200")}>{status.text}</p>}
        </div>
      </div>
      {meta}
    </div>
    {children}
  </section>;
}
