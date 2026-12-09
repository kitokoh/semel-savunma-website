import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "../AdminDashboard";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";
import { LOCALE_META, type Locale } from "@/i18n/dictionary";

const ACTION_LABEL: Record<string, string> = {
  create: "Création",
  update: "Modification",
  delete: "Suppression",
};

export default function AdminHistory() {
  const { t, locale } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.cms.revisions.useQuery({ limit: 200 });
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<"all" | "create" | "update" | "delete">("all");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const restore = trpc.cms.restoreRevision.useMutation({
    onSuccess: () => {
      setFeedback({ ok: true, text: t("cms.historyRestored") });
      utils.cms.revisions.invalidate();
      utils.cms.adminContent.invalidate();
      utils.cms.publicContent.invalidate();
      utils.cms.adminSettings.invalidate();
      utils.cms.publicSettings.invalidate();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message || t("cms.saveError") }),
  });

  const rows = list.data ?? [];

  // Restaurer une version réécrit le contenu publié : l'écran demande d'abord.
  function restoreWithConfirm(id: string) {
    if (!window.confirm(t("cms.historyRestoreConfirm"))) return;
    setFeedback(null);
    restore.mutate({ id });
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (action !== "all" && r.action !== action) return false;
      if (!q) return true;
      return (
        (r.key ?? "").toLowerCase().includes(q) ||
        r.entity.toLowerCase().includes(q) ||
        (r.userEmail ?? "").toLowerCase().includes(q) ||
        (r.after ?? "").toLowerCase().includes(q) ||
        (r.before ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, action]);

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("cms.historyTitle")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/50">{t("cms.historyHint")}</p>
          {list.isSuccess && (
            <p className="mt-1 font-mono text-[0.6875rem] text-paper/45">
              {visible.length} / {rows.length} {t("cms.historyResults")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adm.search")}
            aria-label={t("adm.search")}
            className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
          />
          {(["all", "create", "update", "delete"] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAction(a)}
              aria-pressed={action === a}
              className={cn(
                "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
                action === a ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
              )}
            >
              {a === "all" ? t("adm.filterAll") : (ACTION_LABEL[a] ?? a)}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <p
          className={cn(
            "mb-4 border px-3 py-2 text-sm",
            feedback.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-destructive/40 bg-destructive/10 text-red-200",
          )}
        >
          {feedback.text}
        </p>
      )}

      {list.isLoading && <Spinner label={t("adm.loading")} />}

      {list.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void list.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {list.isSuccess && rows.length === 0 && (
        <EmptyState title={t("cms.historyEmpty")} hint={t("cms.historyHint")} />
      )}

      {list.isSuccess && rows.length > 0 && visible.length === 0 && (
        <EmptyState title={t("cms.historyNoResults")} hint={t("adm.search")} />
      )}

      {visible.length > 0 && (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{t("cms.when")}</th>
                <th>{t("cms.who")}</th>
                <th>{t("cms.action")}</th>
                <th>{t("cms.key")}</th>
                <th>{t("cms.before")}</th>
                <th>{t("cms.after")}</th>
                <th />
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {visible.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-mono text-[0.625rem] text-paper/50" dir="ltr">
                    {new Date(r.createdAt).toLocaleString(LOCALE_META[locale as Locale]?.htmlLang ?? "fr")}
                  </td>
                  <td className="max-w-[10rem] truncate text-[0.6875rem] text-paper/60" dir="ltr">
                    {r.userEmail ?? "—"}
                  </td>
                  <td>
                    <span
                      className={cn(
                        "font-mono text-[0.625rem] uppercase",
                        r.action === "delete"
                          ? "text-red-300/80"
                          : r.action === "create"
                            ? "text-emerald-300/80"
                            : "text-brand/80",
                      )}
                    >
                      {ACTION_LABEL[r.action] ?? r.action}
                    </span>
                  </td>
                  <td className="max-w-[14rem] truncate font-mono text-[0.625rem] text-paper/60" dir="ltr">
                    {r.key ?? r.entity}
                    {r.locale && <span className="ms-1 text-paper/30">· {r.locale}</span>}
                  </td>
                  <td className="max-w-[14rem] truncate text-[0.6875rem] text-paper/40" title={r.before ?? ""}>
                    {r.before ?? "—"}
                  </td>
                  <td className="max-w-[14rem] truncate text-[0.6875rem] text-paper/70" title={r.after ?? ""}>
                    {r.after ?? "—"}
                  </td>
                  <td className="whitespace-nowrap text-end">
                    {r.before !== null && (r.entity === "content" || r.entity === "setting") && (
                      <button
                        type="button"
                        onClick={() => restoreWithConfirm(r.id)}
                        disabled={restore.isPending}
                        className="font-mono text-[0.625rem] uppercase text-brand hover:underline disabled:opacity-40"
                      >
                        {t("cms.restore")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
