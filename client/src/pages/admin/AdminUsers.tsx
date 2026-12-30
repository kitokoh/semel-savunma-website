import { useMemo, useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { EmptyState, Spinner } from "@/components/ui-kit";
import { AdminShell } from "./AdminDashboard";
import AdminUserActivity from "./AdminUserActivity";
import { DistributorAdmin } from "@/components/DistributorPanel";
import { cn } from "@/lib/utils";

/**
 * `/admin/kullanicilar` — comptes et rôles.
 *
 * Un seul compte administrateur ne peut pas être rétrogradé : sans lui, plus
 * personne n'ouvre l'admin. Le serveur le refuse déjà ; l'écran le dit avant.
 */
export default function AdminUsers() {
  const { t, locale } = useI18n();
  const [securityUser, setSecurityUser] = useState<string | null>(null);
  const users = trpc.admin.users.useQuery();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "user">("all");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [token, setToken] = useState<{ email: string; token: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const privileges = trpc.admin.privileges.useQuery();
  const setRole = trpc.admin.setUserRole.useMutation({
    onSuccess: () => {
      setFeedback({ ok: true, text: t("adm.roleChanged") });
      void users.refetch();
    },
    onError: (e) => setFeedback({ ok: false, text: e.message || t("adm.roleError") }),
  });
  const reset = trpc.admin.resetUserPassword.useMutation({
    onError: (e) => setFeedback({ ok: false, text: e.message }),
  });

  const rows = users.data ?? [];
  const adminCount = rows.filter((u) => u.role === "admin").length;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.name ?? "").toLowerCase().includes(q) ||
        (u.company ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, search, roleFilter]);

  async function copyToken(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers refusé par le navigateur : le jeton reste lisible à l'écran.
      setCopied(false);
    }
  }

  return (
    <AdminShell>
      <DistributorAdmin />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          {users.isSuccess && (
            <p className="mt-1 font-mono text-[0.6875rem] text-paper/45">
              {rows.length} {t("adm.total").toLowerCase()} · {adminCount} {t("adm.roleAdmin").toLowerCase()}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("adm.searchUsers")}
            className="input max-w-xs border-paper/25 bg-ink/50 text-paper"
          />
          {(["all", "admin", "user"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              aria-pressed={roleFilter === r}
              className={cn(
                "border px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
                roleFilter === r ? "border-brand bg-brand text-white" : "border-paper/20 text-paper/60 hover:text-paper",
              )}
            >
              {r === "all" ? t("adm.filterAll") : r === "admin" ? t("adm.roleAdmin") : t("adm.roleUser")}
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

      {users.isLoading && <Spinner label={t("adm.loading")} />}

      {users.isError && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-red-200">
          <span>{t("adm.error")}</span>
          <button type="button" onClick={() => void users.refetch()} className="btn btn--ghost btn--sm text-paper">
            {t("adm.retry")}
          </button>
        </div>
      )}

      {users.isSuccess && visible.length === 0 && (
        <EmptyState title={rows.length === 0 ? t("adm.none") : t("adm.noResults")} hint={rows.length === 0 ? undefined : t("adm.searchUsers")} />
      )}

      {visible.length > 0 && (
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
            <tbody className="[&>tr]:border-paper/10 [&>tr:hover]:bg-ink/40">
              {visible.map((u) => {
                const lastAdmin = u.role === "admin" && adminCount <= 1;
                return (
                  <tr key={u.id}>
                    <td className="font-mono text-[0.75rem] text-paper" dir="ltr">
                      {u.email}
                    </td>
                    <td className="text-paper/80">{u.name ?? "—"}</td>
                    <td className="text-paper/60">{u.company ?? "—"}</td>
                    <td>
                      <select
                        value={u.role}
                        onChange={(e) => setRole.mutate({ id: u.id, role: e.target.value as "user" | "admin" })}
                        disabled={!privileges.data?.superAdmin || lastAdmin || setRole.isPending}
                        title={lastAdmin ? t("adm.roleLastAdmin") : undefined}
                        aria-label={`${t("adm.role")} · ${u.email}`}
                        className={cn(
                          "border bg-ink px-2 py-1 text-xs text-paper",
                          lastAdmin ? "border-paper/10 text-paper/40" : "border-paper/25",
                        )}
                      >
                        <option value="user">{t("adm.roleUser")}</option>
                        <option value="admin">{t("adm.roleAdmin")}</option>
                      </select>
                      {lastAdmin && (
                        <p className="mt-1 max-w-[12rem] text-[0.5625rem] leading-snug text-paper/35">
                          {t("adm.roleLastAdmin")}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap font-mono text-[0.6875rem] text-paper/50">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className="whitespace-nowrap text-end">
                      {privileges.data?.superAdmin && <button type="button" className="btn btn--ghost btn--sm" onClick={() => {setSecurityUser(u.id);}}>
                        {auditLabels[locale].title}
                      </button>}
                      <button
                        type="button"
                        disabled={!privileges.data?.superAdmin || reset.isPending}
                        onClick={async () => {
                          setFeedback(null);
                          const r = await reset.mutateAsync({ id: u.id });
                          setToken({ email: r.email, token: r.resetToken });
                          setCopied(false);
                        }}
                        className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline disabled:opacity-40"
                      >
                        {t("adm.resetLink")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {privileges.data?.superAdmin && securityUser && <SecurityAudit key={securityUser} userId={securityUser} onClose={() => setSecurityUser(null)} />}
      <AdminUserActivity users={rows.map((u) => ({ id: u.id, email: u.email }))} />
      {token && (
        <div className="mt-4 border border-brand/40 bg-brand/10 p-4 text-sm text-paper">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand-soft">
                {t("adm.resetLinkFor")} {token.email}
              </p>
              <p className="mt-2 break-all font-mono text-xs text-paper/85" dir="ltr">
                {token.token}
              </p>
              <p className="mt-2 text-[0.6875rem] leading-relaxed text-paper/50">{t("adm.resetTokenHint")}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void copyToken(token.token)} className="btn btn--ghost btn--sm text-paper">
                {copied ? t("adm.copied") : t("adm.copy")}
              </button>
              <button type="button" onClick={() => setToken(null)} className="btn btn--ghost btn--sm text-paper">
                {t("cms.close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}


const auditLabels = {
  fr: {notice:"Connexions par mot de passe uniquement ; historique incomplet avant activation.", title:"Connexions", from:"Du", until:"Au", previous:"Précédent", next:"Suivant", none:"Aucune connexion enregistrée", time:"Date", method:"Méthode", browser:"Navigateur", password:"Mot de passe"},
  en: {notice:"Password sign-ins only; history before activation is incomplete.", title:"Sign-ins", from:"From", until:"Until", previous:"Previous", next:"Next", none:"No sign-ins recorded", time:"Date", method:"Method", browser:"Browser", password:"Password"},
  tr: {notice:"Yalnızca parola ile girişler; etkinleştirme öncesindeki geçmiş eksiktir.", title:"Girişler", from:"Başlangıç", until:"Bitiş", previous:"Önceki", next:"Sonraki", none:"Kayıtlı giriş yok", time:"Tarih", method:"Yöntem", browser:"Tarayıcı", password:"Parola"},
  ar: {notice:"تسجيل الدخول بكلمة المرور فقط؛ السجل قبل التفعيل غير مكتمل.", title:"تسجيل الدخول", from:"من", until:"إلى", previous:"السابق", next:"التالي", none:"لا توجد عمليات دخول مسجلة", time:"التاريخ", method:"الطريقة", browser:"المتصفح", password:"كلمة المرور"},
  ru: {notice:"Только входы по паролю; история до активации неполная.", title:"Входы", from:"От", until:"До", previous:"Назад", next:"Далее", none:"Нет записей о входах", time:"Дата", method:"Способ", browser:"Браузер", password:"Пароль"},
  uk: {notice:"Лише входи за паролем; історія до активації неповна.", title:"Входи", from:"Від", until:"До", previous:"Назад", next:"Далі", none:"Немає записів про входи", time:"Дата", method:"Спосіб", browser:"Браузер", password:"Пароль"},
};

function SecurityAudit({userId,onClose}:{userId:string;onClose:()=>void}) {
  const { locale,t } = useI18n();
  const l = auditLabels[locale];
  const [from,setFrom]=useState("");
  const [until,setUntil]=useState("");
  const [offset,setOffset]=useState(0);
  const valid= !from || !until || from <= until;
  const audit=trpc.admin.loginSecurityAudit.list.useQuery({
    userId, offset,
    from: from ? new Date(from+"T00:00:00").toISOString() : undefined,
    until: until ? new Date(new Date(until+"T00:00:00").setDate(new Date(until+"T00:00:00").getDate()+1)).toISOString() : undefined,
  },{enabled:valid, retry:false, gcTime:0});
  return <section className="mt-4 border border-paper/20 p-4 text-paper">
    <div className="flex items-center justify-between"><h2 className="text-lg">{l.title}</h2><button type="button" onClick={onClose}>{t("cms.close")}</button></div>
    <p className="mt-2 text-xs text-paper/70">{l.notice}</p>
    <div className="flex flex-wrap gap-3 my-3">
      <label>{l.from}<input type="date" className="input" value={from} onChange={e=>{setFrom(e.target.value);setOffset(0)}}/></label>
      <label>{l.until}<input type="date" className="input" value={until} onChange={e=>{setUntil(e.target.value);setOffset(0)}}/></label>
    </div>
    {!valid || audit.isError ? <p role="alert">{t("adm.error")}</p> : audit.isFetching ? <Spinner label={t("adm.loading")}/> :
      audit.data?.rows.length ? <table className="dtable"><thead><tr><th>{l.time}</th><th>{l.method}</th><th>{l.browser}</th><th>IP</th></tr></thead><tbody>
        {audit.data.rows.map(row=><tr key={row.id}><td>{new Date(row.occurredAt).toLocaleString(locale)}</td><td>{row.method==="password"?l.password:"OAuth"}</td><td>{row.agentFamily}</td><td>{row.trustedIp ?? "—"}</td></tr>)}
      </tbody></table> : <p>{l.none}</p>}
    <div className="mt-3 flex gap-3"><button type="button" disabled={offset===0} onClick={()=>setOffset(Math.max(0,offset-50))}>{l.previous}</button><button type="button" disabled={!audit.data?.nextOffset || !valid} onClick={()=>setOffset(audit.data?.nextOffset ?? offset)}>{l.next}</button></div>
  </section>;
}
