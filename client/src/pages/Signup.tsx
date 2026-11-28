import { useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { Brand, LanguageSwitcher } from "@/components/SiteHeader";

export default function Signup() {
  const { t } = useI18n();
  const { signup, user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signup(email, password, name || undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.signupFailed"));
    } finally {
      setBusy(false);
    }
  }

  if (user) return <Redirect to={user.role === "admin" ? "/admin" : "/hesabim"} />;

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <img src="/images/components.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/30" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Brand light />
          <div>
            <p className="eyebrow mb-3">{t("acc.title")}</p>
            <h2 className="display text-paper">
              {t("acc.newOrderTitle")}
              <br />
              <span className="text-brass">{t("acc.tracking")}</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/60">{t("auth.signupSub")}</p>
          </div>
          <p className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-paper/30">Semel Savunma · Konya</p>
        </div>
      </div>

      <div className="flex flex-col bg-paper">
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4 lg:justify-end">
          <div className="lg:hidden">
            <Brand />
          </div>
          <LanguageSwitcher />
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm">
            <p className="eyebrow mb-2">{t("nav.account")}</p>
            <h1 className="display text-ink">{t("auth.signupTitle")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t("auth.signupSub")}</p>

            <form onSubmit={onSubmit} className="mt-7 space-y-4">
              <div className="field">
                <label htmlFor="name">{t("auth.name")}</label>
                <input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input"
                  autoComplete="organization"
                />
              </div>

              <div className="field">
                <label htmlFor="email">{t("auth.email")}</label>
                <input
                  id="email"
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input"
                  autoComplete="email"
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="password">{t("auth.password")}</label>
                <input
                  id="password"
                  type="password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <span className="text-[0.6875rem] text-muted-foreground">{t("auth.passwordHint")}</span>
              </div>

              {error && <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}

              <button type="submit" disabled={busy} className="btn btn--primary w-full">
                {busy ? t("auth.signingUp") : t("auth.signup")} <span className="arw">→</span>
              </button>
            </form>

            <p className="mt-6 border-t border-hairline pt-4 text-sm text-muted-foreground">
              {t("auth.hasAccount")}{" "}
              <Link href="/giris" className="font-medium text-brass hover:underline">
                {t("auth.toLogin")}
              </Link>
            </p>

            <Link
              href="/"
              className="mt-6 inline-flex items-center gap-1.5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground hover:text-ink"
            >
              <span className="arw">←</span> {t("nav.home")}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
