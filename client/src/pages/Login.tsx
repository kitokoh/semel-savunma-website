import { useEffect, useState, type FormEvent } from "react";
import { Link, Redirect } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { Brand, LanguageSwitcher } from "@/components/SiteHeader";
import SelfEmailChangeForm from "@/components/SelfEmailChangeForm";
import { getBasket } from "@/lib/basket";

export default function Login() {
  const { t } = useI18n();
  const { login, user } = useAuth();
  // Keep the token in memory during sign-in. A fragment is never sent to the web server.
  const [emailToken] = useState(() => typeof window === "undefined" ? null
    : /^#email-change=([a-f0-9]{64})$/.exec(window.location.hash)?.[1] ?? null);
  useEffect(() => {
    if (emailToken) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [emailToken]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Fournisseurs réellement configurés dans l espace d administration. Tant que
  // la liste est vide, aucun bouton n apparaît : on n affiche jamais un bouton
  // qui mènerait à une erreur.
  const [providers, setProviders] = useState<{ provider: string; label: string }[]>([]);
  const [refused, setRefused] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("erreur");
    if (error) setRefused(error);
    let alive = true;
    fetch("/api/auth/providers", { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : { providers: [] }))
      .then((data: { providers?: { provider: string; label: string }[] }) => {
        if (alive) setProviders(Array.isArray(data.providers) ? data.providers : []);
      })
      .catch(() => { if (alive) setProviders([]); });
    return () => { alive = false; };
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.failed"));
    } finally {
      setBusy(false);
    }
  }

  // Declarative redirect: waits until `user` actually exists, so the guard on
  // the target route does not bounce the freshly signed-in user back here.
  if (user && emailToken) return (
    <main className="grid min-h-screen place-items-center bg-paper p-4">
      <div className="w-full max-w-lg">
        <SelfEmailChangeForm email={user.email} token={emailToken} />
      </div>
    </main>
  );
  if (user) return <Redirect to={user.role === "admin" ? "/admin" : getBasket().length > 0 ? "/hesabim/yeni-siparis?quote=1" : "/hesabim"} />;

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-ink lg:block">
        <img src="/images/welding.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/30" />
        <div className="relative flex h-full flex-col justify-between p-10">
          <Brand light />
          <div>
            <p className="eyebrow mb-3">{t("acc.title")}</p>
            <h2 className="display text-paper">
              {t("con.accountTitle")}
              <br />
              <span className="text-brand">{t("acc.orders")}</span>
            </h2>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-paper/60">{t("con.accountBody")}</p>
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
            <h1 className="display text-ink">{t("auth.loginTitle")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t("auth.loginSub")}</p>

            <form onSubmit={onSubmit} className="mt-7 space-y-4">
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
                  autoComplete="current-password"
                  required
                />
              </div>

              {(error || refused) && (
                <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error ?? refused}</p>
              )}

              <button type="submit" disabled={busy} className="btn btn--primary w-full">
                {busy ? t("auth.loggingIn") : t("auth.login")} <span className="arw">→</span>
              </button>
            </form>

            {providers.length > 0 && (
              <div className="mt-6 border-t border-hairline pt-5">
                <p className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">{t("auth.orProvider")}</p>
                <div className="space-y-2">
                  {providers.map((p) => (
                    <a
                      key={p.provider}
                      href={`/api/auth/${p.provider}/start?retour=${encodeURIComponent(getBasket().length > 0 ? "/hesabim/yeni-siparis?quote=1" : "/hesabim")}`}
                      className="flex w-full items-center justify-center gap-2 border border-hairline bg-white px-4 py-2.5 text-sm font-medium text-ink transition hover:border-ink/30 hover:bg-paper"
                    >
                      <span aria-hidden="true" className="grid h-5 w-5 place-items-center rounded-full bg-ink text-[0.625rem] font-bold text-paper">
                        {p.label.slice(0, 1).toUpperCase()}
                      </span>
                      {t("auth.continueWith")} {p.label}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-6 border-t border-hairline pt-4 text-sm text-muted-foreground">
              {t("auth.noAccount")}{" "}
              <Link href="/kayit" className="font-medium text-brand hover:underline">
                {t("auth.toSignup")}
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
