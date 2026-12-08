import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";

export default function AdminAudit() {
  const { t } = useI18n();
  const data = trpc.admin.audit.useQuery();
  if (data.isLoading) return <AdminShell><Spinner label={t("adm.loading")} /></AdminShell>;
  const rows = data.data ?? [];
  return (
    <AdminShell>
      <h2 className="mb-4 font-display text-xl font-semibold text-paper">{t("adm.audit")}</h2>
      {rows.length === 0 ? (
        <EmptyState title={t("adm.none")} />
      ) : (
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
            <tbody className="[&>tr]:border-paper/10">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-[0.6875rem] text-paper/50">{new Date(r.createdAt).toLocaleString()}</td>
                  <td className="font-mono text-[0.75rem] text-paper/80">{r.actorEmail ?? "—"}</td>
                  <td className="font-mono text-[0.75rem] text-brand">{r.action}</td>
                  <td className="text-paper/70">{r.entity}{r.entityId ? ` · ${r.entityId.slice(0, 8)}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
