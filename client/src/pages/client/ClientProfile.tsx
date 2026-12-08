import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { Link } from "wouter";

export default function ClientProfile() {
  const { t } = useI18n();
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const profile = trpc.auth.updateProfile.useMutation({
    onSuccess: () => {
      setMsg(t("profile.saved"));
      utils.auth.me.invalidate();
    },
    onError: (e) => setMsg(e.message),
  });
  const password = trpc.auth.changePassword.useMutation({
    onSuccess: () => {
      setMsg(t("profile.passwordChanged"));
      setCurrent("");
      setNext("");
    },
    onError: (e) => setMsg(e.message),
  });

  if (!user) return null;

  return (
    <div className="wrap py-10">
      <h1 className="display text-ink">{t("profile.title")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("profile.hint")}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            profile.mutate({ name: name.trim() || null, phone: phone.trim() || null, company: company.trim() || null });
          }}
          className="border border-hairline bg-white p-5"
        >
          <h2 className="font-display text-lg font-semibold text-ink">{t("profile.info")}</h2>
          <div className="mt-4 space-y-3">
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("adm.email")}
              <input value={user.email} disabled className="input mt-1 w-full bg-paper-2" />
            </label>
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("profile.name")}
              <input value={name} onChange={(e) => setName(e.target.value)} className="input mt-1 w-full" />
            </label>
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("profile.phone")}
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input mt-1 w-full" />
            </label>
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("profile.company")}
              <input value={company} onChange={(e) => setCompany(e.target.value)} className="input mt-1 w-full" />
            </label>
          </div>
          <button type="submit" disabled={profile.isPending} className="btn btn--primary mt-5">
            {profile.isPending ? "…" : t("profile.save")}
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            password.mutate({ current, next });
          }}
          className="border border-hairline bg-white p-5"
        >
          <h2 className="font-display text-lg font-semibold text-ink">{t("profile.password")}</h2>
          <div className="mt-4 space-y-3">
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("profile.current")}
              <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} className="input mt-1 w-full" />
            </label>
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("profile.next")}
              <input type="password" value={next} onChange={(e) => setNext(e.target.value)} className="input mt-1 w-full" />
            </label>
          </div>
          <button type="submit" disabled={password.isPending} className="btn btn--dark mt-5">
            {password.isPending ? "…" : t("profile.change")}
          </button>
        </form>
      </div>

      {msg && <p className="mt-6 border border-hairline bg-paper-2 px-4 py-3 text-sm text-ink">{msg}</p>}

      <div className="mt-8">
        <Link href="/hesabim" className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand hover:underline">
          ← {t("nav.account")}
        </Link>
      </div>
    </div>
  );
}
