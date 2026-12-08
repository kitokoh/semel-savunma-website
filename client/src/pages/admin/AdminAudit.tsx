import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";

/**
 * `/admin/denetim` — journal des modifications.
 *
 * Lecture seule : chaque ligne est un changement fait dans l'admin (qui, quoi,
 * sur quel objet, quand). Le filtrage se fait côté client : le journal renvoie
 * déjà les 200 dernières entrées.
 */
export default function AdminAudit() {
  const { t, locale } = useI18n();
  const data = trpc.admin.audit.useQuery();
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("all");

  const rows = data.data ?? [];

  const actions = useMemo(() => [...new Set(rows.map((r) => r.action))].sort(), [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (action !== "all" && r.action !== action) return false;
      if (!q) return true;
      return (
        (r.actorEmail ?? "").toLowerCase().includes(q) ||
        r.action.toLowerCase().includes(q) ||
        r.entity.toLowerCase().includes(q) ||
        (r.entityId ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, action]);

  const fmt = (d: string | Date) =>
    new Date(d).toLocaleString(locale === "tr" ? "tr-TR" : locale === "ar" ? "ar" : locale === "ru" ? "ru-RU" : locale === "en" ? "en-GB" : "fr-FR", {
      dateStyle: "short",
      timeStyle: "short",
    });

  return (
    <AdminShell>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-paper">{t("adm.audit")}</h2>
          {data.isSuccess && (
            <p className="mt-1 font-mono text-[0.6875rem] text-paper/45">
              {visible.length} / {rows.length} {t("adm.results")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adm.auditSearch")}
            className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
          />
          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            aria-label={t("adm.action")}
            className="select border-paper/25 bg-ink/50 text-paper"
          >
            <option value="all">{t("adm.auditAllActions")}</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {data.isLoading && <Spinner label={t("adm.loading")} />}

      {data.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void data.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {data.isSuccess && rows.length === 0 && <EmptyState title={t("adm.none")} hint={t("adm.auditEmptyHint")} />}
      {data.isSuccess && rows.length > 0 && visible.length === 0 && (
        <EmptyState title={t("adm.noResults")} hint={t("adm.auditSearch")} />
      )}

      {visible.length > 0 && (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{t("acc.date")}</th>
                <th>{t("adm.actor")}</th>
                <th>{t("adm.action")}</th>
                <th>{t("adm.entity")}</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {visible.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">{fmt(r.createdAt)}</td>
                  <td className="font-mono text-[0.75rem] text-paper/80" dir="ltr">
                    {r.actorEmail ?? "—"}
                  </td>
                  <td>
                    <span className="inline-block border border-brand/40 bg-brand/10 px-2 py-0.5 font-mono text-[0.625rem] text-brand-soft">
                      {r.action}
                    </span>
                  </td>
                  <td className="text-paper/70">
                    {r.entity}
                    {r.entityId && (
                      <span className="ms-2 font-mono text-[0.625rem] text-paper/35" dir="ltr">
                        {r.entityId.slice(0, 8)}
                      </span>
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
