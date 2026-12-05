import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { AdminShell } from "../AdminDashboard";
import { Spinner } from "@/components/ui-kit";
import { cn } from "@/lib/utils";

const ACTION_LABEL: Record<string, string> = {
  create: "Création",
  update: "Modification",
  delete: "Suppression",
};

export default function AdminHistory() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const list = trpc.cms.revisions.useQuery({ limit: 200 });
  const restore = trpc.cms.restoreRevision.useMutation({
    onSuccess: () => {
      utils.cms.revisions.invalidate();
      utils.cms.adminContent.invalidate();
      utils.cms.publicContent.invalidate();
      utils.cms.adminSettings.invalidate();
      utils.cms.publicSettings.invalidate();
    },
  });

  const rows = list.data ?? [];

  return (
    <AdminShell>
      <div className="mb-4">
        <h2 className="font-display text-xl font-semibold text-paper">{t("cms.historyTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm text-paper/50">{t("cms.historyHint")}</p>
      </div>

      {list.isLoading && <Spinner label={t("adm.loading")} />}

      {list.isSuccess && rows.length === 0 && (
        <p className="border border-paper/15 bg-steel px-4 py-10 text-center text-sm text-paper/50">
          {t("cms.noHistory")}
        </p>
      )}

      {rows.length > 0 && (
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
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap font-mono text-[0.625rem] text-paper/50" dir="ltr">
                    {new Date(r.createdAt).toLocaleString("fr-FR")}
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
                            : "text-brass/80",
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
                        onClick={() => restore.mutate({ id: r.id })}
                        disabled={restore.isPending}
                        className="font-mono text-[0.625rem] uppercase text-brass hover:underline disabled:opacity-40"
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
