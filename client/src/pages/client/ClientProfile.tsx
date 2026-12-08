import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { AccountShell } from "./ClientDashboard";
import { cn } from "@/lib/utils";

export default function ClientProfile() {
  const { t } = useI18n();
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [infoMsg, setInfoMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pwdMsg, setPwdMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const profile = trpc.auth.updateProfile.useMutation({
    onSuccess: () => {
      setInfoMsg({ ok: true, text: t("profile.saved") });
      utils.auth.me.invalidate();
    },
    onError: (e) => setInfoMsg({ ok: false, text: e.message }),
  });
  const password = trpc.auth.changePassword.useMutation({
    onSuccess: () => {
      setPwdMsg({ ok: true, text: t("profile.passwordChanged") });
      setCurrent("");
      setNext("");
    },
    onError: (e) => setPwdMsg({ ok: false, text: e.message }),
  });

  if (!user) return null;

  const note = (m: { ok: boolean; text: string } | null) =>
    m && (
      <p
        role="status"
        className={cn(
          "mt-4 border px-3 py-2 text-sm",
          m.ok
            ? "border-emerald-600/30 bg-emerald-600/5 text-emerald-800"
            : "border-destructive/30 bg-destructive/5 text-destructive",
        )}
      >
        {m.text}
      </p>
    );

  return (
    <AccountShell>
      <div className="mb-5">
        <h2 className="font-display text-xl font-semibold text-ink">{t("profile.title")}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{t("profile.hint")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setInfoMsg(null);
            profile.mutate({ name: name.trim() || null, phone: phone.trim() || null, company: company.trim() || null });
          }}
          className="border border-hairline bg-white p-5"
        >
          <h3 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("profile.info")}</h3>
          <div className="mt-4 space-y-3">
            <div className="field">
              <label htmlFor="p-email">{t("adm.email")}</label>
              <input id="p-email" value={user.email} disabled className="input bg-paper-2" dir="ltr" />
            </div>
            <div className="field">
              <label htmlFor="p-name">{t("profile.name")}</label>
              <input id="p-name" value={name} onChange={(e) => setName(e.target.value)} className="input" autoComplete="name" />
            </div>
            <div className="field">
              <label htmlFor="p-phone">{t("profile.phone")}</label>
              <input id="p-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="input" dir="ltr" autoComplete="tel" />
            </div>
            <div className="field">
              <label htmlFor="p-company">{t("profile.company")}</label>
              <input id="p-company" value={company} onChange={(e) => setCompany(e.target.value)} className="input" autoComplete="organization" />
            </div>
          </div>
          {note(infoMsg)}
          <button type="submit" disabled={profile.isPending} className="btn btn--primary mt-5">
            {profile.isPending ? t("cms.saving") : t("profile.save")}
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPwdMsg(null);
            password.mutate({ current, next });
          }}
          className="border border-hairline bg-white p-5"
        >
          <h3 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("profile.password")}</h3>
          <div className="mt-4 space-y-3">
            <div className="field">
              <label htmlFor="p-current">{t("profile.current")}</label>
              <input id="p-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} className="input" autoComplete="current-password" />
            </div>
            <div className="field">
              <label htmlFor="p-next">{t("profile.next")}</label>
              <input id="p-next" type="password" value={next} onChange={(e) => setNext(e.target.value)} className="input" autoComplete="new-password" />
            </div>
          </div>
          {note(pwdMsg)}
          <button type="submit" disabled={password.isPending || !current || !next} className="btn btn--dark mt-5">
            {password.isPending ? t("cms.saving") : t("profile.change")}
          </button>
        </form>
      </div>
    </AccountShell>
  );
}
