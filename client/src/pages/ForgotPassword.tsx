import { useState } from "react";
import { trpc } from "@/_core/trpc";
import { useI18n } from "@/i18n/I18nProvider";
import { Link } from "wouter";

export default function ForgotPassword() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const req = trpc.auth.requestPasswordReset.useMutation({
    onSuccess: (res) => {
      setDone(true);
      if (res.resetToken) setToken(res.resetToken);
    },
  });

  return (
    <div className="wrap flex min-h-[60vh] items-center justify-center py-12">
      <div className="w-full max-w-md border border-hairline bg-white p-6">
        <h1 className="display text-ink">{t("auth.forgotTitle")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("auth.forgotHint")}</p>
        {!done ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              req.mutate({ email });
            }}
            className="mt-5 space-y-3"
          >
            <label className="block text-xs uppercase tracking-[0.08em] text-muted-foreground">
              {t("adm.email")}
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input mt-1 w-full" required />
            </label>
            <button type="submit" disabled={req.isPending} className="btn btn--primary w-full">
              {req.isPending ? "…" : t("auth.sendLink")}
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-3 text-sm text-ink">
            <p>{t("auth.forgotDone")}</p>
            {token && (
              <p className="border border-brand/30 bg-brand/5 p-3 font-mono text-xs">
                {t("auth.devToken")}: {token}
              </p>
            )}
            <Link href="/sifre-sifirla" className="btn btn--dark w-full text-center">
              {t("auth.resetNow")}
            </Link>
          </div>
        )}
        <div className="mt-4 text-center">
          <Link href="/giris" className="font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-brand hover:underline">
            ← {t("nav.login")}
          </Link>
        </div>
      </div>
    </div>
  );
}
