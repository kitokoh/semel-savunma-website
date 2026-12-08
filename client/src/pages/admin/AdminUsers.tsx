import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";

export default function AdminUsers() {
  const { t } = useI18n();
  const users = trpc.admin.users.useQuery();
  const setRole = trpc.admin.setUserRole.useMutation({ onSuccess: () => users.refetch() });
  const reset = trpc.admin.resetUserPassword.useMutation();
  const [token, setToken] = useState<{ email: string; token: string } | null>(null);

  if (users.isLoading) return <AdminShell><Spinner label={t("adm.loading")} /></AdminShell>;
  const rows = users.data ?? [];

  return (
    <AdminShell>
      <h2 className="mb-4 font-display text-xl font-semibold text-paper">{t("adm.users")}</h2>
      {rows.length === 0 ? (
        <EmptyState title={t("adm.none")} />
      ) : (
        <div className="overflow-x-auto border border-paper/15 bg-steel">
          <table className="dtable text-paper">
            <thead>
              <tr className="[&>th]:border-paper/15 [&>th]:text-paper/45">
                <th>{t("adm.email")}</th>
                <th>{t("profile.name")}</th>
                <th>{t("profile.company")}</th>
                <th>{t("adm.role")}</th>
                <th>{t("acc.date")}</th>
                <th />
              </tr>
            </thead>
            <tbody className="[&>tr]:border-paper/10">
              {rows.map((u) => (
                <tr key={u.id}>
                  <td className="font-mono text-[0.75rem] text-paper" dir="ltr">{u.email}</td>
                  <td className="text-paper/80">{u.name ?? "—"}</td>
                  <td className="text-paper/60">{u.company ?? "—"}</td>
                  <td>
                    <select
                      value={u.role}
                      onChange={(e) => setRole.mutate({ id: u.id, role: e.target.value as "user" | "admin" })}
                      className="border border-paper/20 bg-ink px-2 py-1 text-xs text-paper"
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="font-mono text-[0.6875rem] text-paper/50">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td className="text-end">
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await reset.mutateAsync({ id: u.id });
                        setToken({ email: r.email, token: r.resetToken });
                      }}
                      className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline"
                    >
                      {t("adm.resetLink")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {token && (
        <div className="mt-4 border border-brand/30 bg-brand/5 p-4 text-sm text-paper">
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand">{t("adm.resetLinkFor")} {token.email}</p>
          <p className="mt-2 break-all font-mono text-xs text-paper/80">{token.token}</p>
        </div>
      )}
    </AdminShell>
  );
}
