import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { Link } from "wouter";

export default function ResetPassword() {
  const { t } = useI18n();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const reset = trpc.auth.resetPassword.useMutation({ onSuccess: () => setDone(true) });

  return (
    <div className="wrap flex min-h-[60vh] items-center justify-center py-12">
      <div className="w-full max-w-md border border-hairline bg-white p-6">
        <h1 className="display text-ink">{t("auth.resetTitle")}</h1>
        {!done ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reset.mutate({ token, password });
            }}
            className="mt-5 space-y-3"
          >
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("auth.token")}
              <input value={token} onChange={(e) => setToken(e.target.value)} className="input mt-1 w-full font-mono" required />
            </label>
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("profile.next")}
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input mt-1 w-full" required />
            </label>
            {reset.error && <p className="text-sm text-destructive">{reset.error.message}</p>}
            <button type="submit" disabled={reset.isPending} className="btn btn--primary w-full">
              {reset.isPending ? "…" : t("auth.reset")}
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-ink">{t("auth.resetDone")}</p>
            <Link href="/giris" className="btn btn--dark w-full text-center">
              {t("nav.login")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
