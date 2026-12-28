import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALES, LOCALE_META, type Locale } from "@/i18n/dictionary";
import { AdminShell } from "./AdminDashboard";
import { CommunicationWorkspaceNav } from "./CommunicationWorkspaceNav";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

/**
 * Aperçu des e-mails sortants dans toutes les langues du site.
 *
 * L'écran ne simule rien : il rend les mêmes gabarits que le service d'envoi
 * (`server/services/email.ts`), langue par langue, et signale toute ligne
 * restée en français dans une version étrangère. Il permet de vérifier ce que
 * reçoit un client russe ou arabe sans rien lui envoyer.
 */
type Preview = {
  kind: string;
  kindTitle: string;
  locale: string;
  dir: "ltr" | "rtl";
  subject: string;
  lines: string[];
};

export default function AdminEmails() {
  const { t, locale: interfaceLocale } = useI18n();
  const preview = trpc.admin.emailPreview.useQuery();
  const delivery = trpc.quotes.deliveryStatus.useQuery(undefined, { refetchInterval: 60_000 });
  const [kind, setKind] = useState<string | null>(null);
  const [preferred, setPreferred] = useState<Locale | null>(null);
  const locale = preferred ?? interfaceLocale;
  const titles: Record<string, string> = {
    quote: t("adm.quotes"), return: t("ret.title"),
    newOrder: t("acc.newOrder"), orderStatus: t("acc.tracking"),
  };

  const all = (preview.data ?? []) as Preview[];
  const kinds = Array.from(new Map(all.map((p) => [p.kind, p.kindTitle])).entries());
  const currentKind = kind ?? kinds[0]?.[0] ?? null;
  const shown = all.filter((p) => p.kind === currentKind);

  return (
    <AdminShell>
      <CommunicationWorkspaceNav active="templates" />
      <p className="mb-6 max-w-3xl text-sm leading-relaxed text-paper/60">
        {t("adm.emailsIntro")}
      </p>

      <div role="status" className="mb-5 rounded-lg border border-paper/15 bg-paper/5 p-4 text-sm text-paper">
        <strong>{t("adm.emailConfigTitle")} · VDS</strong>
        {delivery.isLoading ? <Spinner /> : delivery.isError || !delivery.data ? (
          <p>{t("adm.error")} <button type="button" className="underline" onClick={() => void delivery.refetch()}>{t("adm.retry")}</button></p>
        ) : !delivery.data.configured ? (
          <p className="mt-1 text-amber-200">{t("adm.emailConfigVdsOff")}</p>
        ) : delivery.data.enabled ? (
          <p className="mt-1">{t("adm.emailConfigOn")} <bdi dir="ltr" className="break-all">{delivery.data.recipient}</bdi></p>
        ) : (
          <p className="mt-1 text-amber-200">{t("adm.quoteAlertsOff")}</p>
        )}
        <p className="mt-1 text-xs leading-relaxed text-paper/70">{t("adm.emailsNote")}</p>
      </div>

      {preview.isLoading && <Spinner />}
      {preview.isError && <div role="alert" className="text-sm text-amber-200">{t("adm.error")} <button type="button" className="underline" onClick={() => void preview.refetch()}>{t("adm.retry")}</button></div>}

      {preview.isSuccess && all.length === 0 && (
        <EmptyState title={t("adm.emailsEmpty")} hint={t("adm.emailsIntro")} />
      )}

      {kinds.length > 0 && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-1 border-b border-paper/15 pb-3">
            {kinds.map(([key, title]) => (
              <button
                key={key}
                type="button"
                aria-pressed={key === currentKind}
                onClick={() => setKind(key)}
                className={cn(
                  "border px-3 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.06em] transition-colors",
                  key === currentKind
                    ? "border-brand bg-brand text-white"
                    : "border-paper/20 text-paper/60 hover:border-paper/40 hover:text-paper",
                )}
              >
                {titles[key] ?? title}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            {LOCALES.map((l) => {
              const has = shown.some((p) => p.locale === l);
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => setPreferred(l)}
                  aria-pressed={l === locale}
                  lang={l}
                  disabled={!has}
                  className={cn(
                    "border px-3 py-1.5 text-xs transition-colors disabled:opacity-30",
                    l === locale
                      ? "border-brand text-brand-soft"
                      : "border-paper/20 text-paper/60 hover:border-paper/40 hover:text-paper",
                  )}
                >
                  {LOCALE_META[l].label}
                  {!has && " —"}
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {LOCALES.map((l) => {
              const item = shown.find((p) => p.locale === l);
              if (!item) {
                return (
                  <section key={l} className="border border-amber-300/40 bg-amber-300/5 p-4">
                    <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-amber-200">
                      {LOCALE_META[l].label}
                    </p>
                    <p className="mt-2 text-sm text-amber-100/80">{t("adm.emailsMissing")}</p>
                  </section>
                );
              }
              const highlighted = l === locale;
              return (
                <section
                  key={l}
                  lang={l}
                  dir={item.dir}
                  className={cn(
                    "border p-4",
                    highlighted ? "border-brand bg-brand/5" : "border-paper/15",
                  )}
                >
                  <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-paper/50">
                    {LOCALE_META[l].label}
                    {item.dir === "rtl" && ` · ${t("adm.emailsRtl")}`}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-paper">{item.subject}</p>
                  <div className="mt-3 space-y-1.5 text-sm leading-relaxed text-paper/70">
                    {item.lines.map((line, i) => (
                      <p key={i}>{line}</p>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

        </div>
      )}
    </AdminShell>
  );
}
