import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { Spinner } from "@/components/ui-kit";

/**
 * `/hesabim/connexions` — les moyens de se connecter au compte.
 *
 * Un client peut lier plusieurs fournisseurs (Google, Facebook, Microsoft…)
 * tant que l'adresse e-mail est la même : ils mènent tous au même compte. Le
 * détachement est refusé quand il ne resterait aucun moyen d'entrer — un compte
 * sans mot de passe et sans fournisseur serait perdu.
 */
export default function ClientConnections() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const available = trpc.auth.availableProviders.useQuery();
  const mine = trpc.auth.myIdentities.useQuery();
  const unlink = trpc.auth.unlinkIdentity.useMutation({
    onSuccess: async () => {
      setMessage({ kind: "ok", text: t("acc.connUnlinked") });
      await utils.auth.myIdentities.invalidate();
    },
    onError: (e) => setMessage({ kind: "error", text: e.message }),
  });

  const linked = mine.data ?? [];
  const providers = available.data ?? [];
  const linkedIds = new Set(linked.map((l) => l.provider));

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow mb-1">{t("nav.account")}</p>
        <h1 className="display text-ink">{t("acc.connTitle")}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("acc.connSub")}</p>
      </header>

      {message && (
        <p
          className={
            message.kind === "ok"
              ? "border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700"
              : "border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          }
        >
          {message.text}
        </p>
      )}

      {mine.isLoading ? (
        <Spinner label={t("acc.connLoading")} />
      ) : (
        <ul className="divide-y divide-hairline border border-hairline bg-white">
          {providers.map((p) => {
            const isLinked = linkedIds.has(p.provider);
            return (
              <li key={p.provider} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-ink text-xs font-bold text-paper">
                    {p.label.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">{p.label}</p>
                    <p className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">
                      {isLinked ? t("acc.connLinked") : t("acc.connNotLinked")}
                    </p>
                  </div>
                </div>
                {isLinked ? (
                  <button
                    type="button"
                    onClick={() => unlink.mutate({ provider: p.provider })}
                    disabled={unlink.isPending}
                    className="border border-hairline px-3 py-2 text-xs text-ink/70 transition hover:border-destructive/40 hover:text-destructive"
                  >
                    {t("acc.connUnlink")}
                  </button>
                ) : (
                  <a
                    href={`/api/auth/${p.provider}/start?retour=${encodeURIComponent("/hesabim/connexions")}`}
                    className="border border-ink/20 bg-ink px-3 py-2 text-xs font-semibold text-paper transition hover:bg-ink/90"
                  >
                    {t("acc.connLink")} {p.label}
                  </a>
                )}
              </li>
            );
          })}

          {providers.length === 0 && (
            <li className="px-4 py-6 text-sm text-muted-foreground">{t("acc.connNone")}</li>
          )}
        </ul>
      )}

      <div className="border border-hairline bg-white px-4 py-4">
        <p className="text-sm font-semibold text-ink">{t("acc.connPasswordTitle")}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("acc.connPasswordBody")}</p>
        <a href="/hesabim/profil" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
          {t("acc.profile")} <span className="arw">→</span>
        </a>
      </div>
    </div>
  );
}
