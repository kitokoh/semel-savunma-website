import { Activity } from "@/components/Activity";
import { clientApkPath, purchaseStatuses } from "@shared/mobile";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, localeTagOf } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { Brand } from "@/components/SiteHeader";
import { cn } from "@/lib/utils";

export function AccountNav() {
  const { t } = useI18n();
  const [location, navigate] = useLocation();
  const items = [
    { href: "/hesabim", key: "acc.overview" as const },
    { href: "/hesabim/talepler", key: "acc.requests" as const },
    { href: "/hesabim/siparisler", key: "acc.orders" as const },
    { href: "/hesabim/yeni-siparis", key: "acc.newOrder" as const },
    { href: "/hesabim/havale-bildirim", key: "acc.transfer" as const },
    { href: "/hesabim/profil", key: "acc.profile" as const },
    { href: "/hesabim/favoriler", key: "acc.favorites" as const },
    { href: "/hesabim/connexions", key: "acc.connections" as const },
    { href: "/hesabim/mobil", key: "acc.mobileApp" as const },
  ];
  const activeHref = items.find((i) => i.href === "/hesabim" ? location === i.href : location.startsWith(i.href))?.href ?? "/hesabim";
  return (
    <>
      <div className="border-b border-hairline py-3 lg:hidden">
        <label className="sr-only" htmlFor="account-navigation">{t("acc.title")}</label>
        <select
          id="account-navigation"
          className="select w-full"
          value={activeHref}
          onChange={(e) => navigate(e.currentTarget.value)}
        >
          {items.map((i) => <option key={i.href} value={i.href}>{t(i.key)}</option>)}
        </select>
      </div>
      <nav className="hidden flex-wrap gap-1 border-b border-hairline lg:flex" aria-label={t("acc.title")}>
        {items.map((i) => {
          const active = i.href === "/hesabim" ? location === i.href : location.startsWith(i.href);
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px min-h-11 border-b-2 px-3 py-2.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors",
                active ? "border-brand text-ink" : "border-transparent text-muted-foreground hover:text-ink",
              )}
            >
              {t(i.key)}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function AccountShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const utils = trpc.useUtils();
  const [, navigate] = useLocation();

  async function onLogout() {
    await logout();
    utils.invalidate();
    navigate("/");
  }

  return (
    <main className="min-h-[60vh] bg-paper-2 py-10 md:py-14">
      <div className="wrap">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
          <Brand />
          <button type="button" onClick={onLogout} className="btn btn--ghost btn--sm text-ink">
            {t("nav.logout")}
          </button>
        </div>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-1.5">{t("acc.title")}</p>
            <h1 className="display text-ink">
              {t("acc.hello")}
              {user?.name ? `, ${user.name}` : ""}
            </h1>
            <p className="mt-1 font-mono text-[0.6875rem] text-muted-foreground" dir="ltr">
              {user?.email}
            </p>
          </div>
        </div>

        <AccountNav />
        <div className="pt-6"><Activity />{children}</div>
      </div>
      {user?.id && <GoogleReviewPrompt userId={user.id} />}
    </main>
  );
}

function GoogleReviewPrompt({ userId }: { userId: string }) {
  const { t } = useI18n();
  const orders = trpc.orders.mine.useQuery();
  const settings = trpc.cms.publicSettings.useQuery();
  const [open, setOpen] = useState(false);
  const storageKey = `semel-review-prompt:${userId}`;
  const delivered = orders.data?.some((order) => order.status === "delivered") ?? false;
  const reviewUrl = settings.data?.["reviews.googleUrl"];
  const safeReviewUrl = (() => {
    if (!reviewUrl) return null;
    try {
      const url = new URL(reviewUrl);
      return url.protocol === "https:" && ["google.com", "www.google.com", "g.page", "maps.app.goo.gl"].includes(url.hostname) ? url.toString() : null;
    } catch { return null; }
  })();

  useEffect(() => {
    if (!delivered || !safeReviewUrl) return;
    try { setOpen(localStorage.getItem(storageKey) !== "done"); } catch { setOpen(false); }
  }, [delivered, safeReviewUrl, storageKey]);

  function dismiss() {
    try { localStorage.setItem(storageKey, "done"); } catch { /* storage may be unavailable in private mode */ }
    setOpen(false);
  }

  if (!open || !safeReviewUrl) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-ink/65 p-3 sm:items-center" role="presentation" onClick={dismiss}>
      <section role="dialog" aria-modal="true" aria-labelledby="review-prompt-title" className="w-full max-w-lg border border-hairline bg-white p-6 text-ink shadow-2xl sm:p-8" onClick={(event) => event.stopPropagation()}>
        <p className="eyebrow">{t("rev.eyebrow")}</p>
        <h2 id="review-prompt-title" className="mt-2 font-display text-2xl font-semibold">{t("rev.promptTitle")}</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("rev.promptBody")}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <a className="btn btn--primary btn--sm" href={safeReviewUrl} target="_blank" rel="noopener noreferrer" onClick={dismiss}>{t("rev.promptOpen")}</a>
          <button className="btn btn--ghost btn--sm" type="button" onClick={dismiss}>{t("rev.promptLater")}</button>
        </div>
      </section>
    </div>
  );
}

export default function ClientDashboard() {
  const { t, locale } = useI18n();
  const orders = trpc.orders.mine.useQuery();

  const { user } = useAuth();
  const rows = orders.data ?? [];
  const inProgress = rows.filter((o) => ["submitted", "review", "production", "shipped"].includes(o.status)).length;
  const delivered = rows.filter((o) => o.status === "delivered").length;

  return (
    <AccountShell>
      {user?.role === "user" && rows.some(order => purchaseStatuses.includes(order.status)) && (
        <section className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-hairline bg-white p-5">
          <div className="max-w-xl">
            <h2 className="font-display text-xl font-semibold text-ink">Semel Client · Android</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("acc.mobileHint")}</p>
          </div>
          <a href={clientApkPath} download className="btn btn--primary btn--sm">
            {t("acc.mobileDownload")} <span aria-hidden="true">↓</span>
          </a>
        </section>
      )}
      {/* Prochaine étape : une phrase, une action. */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-hairline bg-white px-4 py-3">
        <div>
          <p className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-muted-foreground">
            {t("cli.nextAction")}
          </p>
          <p className="mt-0.5 text-sm text-ink">
            {orders.isError
              ? t("adm.error")
              : orders.isLoading
                ? t("acc.loading")
                : inProgress > 0
                  ? `${t("cli.ordersNotice")} · ${inProgress}`
                  : rows.length === 0
                    ? t("acc.noOrdersHint")
                    : t("cli.quoteNotice")}
          </p>
        </div>
        <div className="flex gap-2">
          {orders.isError ? (
            <button type="button" onClick={() => void orders.refetch()} className="btn btn--ghost btn--sm text-ink">
              {t("adm.retry")}
            </button>
          ) : inProgress > 0 ? (
            <Link href="/hesabim/siparisler" className="btn btn--primary btn--sm">
              {t("cli.trackOrder")} <span className="arw">→</span>
            </Link>
          ) : (
            <Link href="/urunler" className="btn btn--primary btn--sm">
              {t("acc.browse")} <span className="arw">→</span>
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-px border border-hairline bg-hairline sm:grid-cols-3">
        {[
          { n: rows.length, l: "acc.totalOrders" as const },
          { n: inProgress, l: "acc.inProgress" as const },
          { n: delivered, l: "acc.delivered" as const },
        ].map((s) => (
          <div key={s.l} className="bg-white px-5 py-5">
            <b className="block font-display text-3xl font-semibold text-ink">
              {orders.isError ? (
                <span className="text-sm font-normal text-muted-foreground">{t("adm.error")}</span>
              ) : orders.isLoading ? (
                <span className="inline-block h-6 w-10 animate-pulse bg-hairline" aria-hidden="true" />
              ) : (
                s.n
              )}
            </b>
            <span className="mt-1 block text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">{t(s.l)}</span>
          </div>
        ))}
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">{t("acc.recent")}</h2>
          {rows.length > 0 && (
            <Link href="/hesabim/siparisler" className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-brand hover:underline">
              {t("acc.viewAll")} →
            </Link>
          )}
        </div>

        {orders.isLoading && <Spinner label={t("acc.loading")} />}

        {orders.isSuccess && rows.length === 0 && (
          <EmptyState
            title={t("acc.noOrders")}
            hint={t("acc.noOrdersHint")}
            action={
              <Link href="/urunler" className="btn btn--primary btn--sm">
                {t("acc.browse")} <span className="arw">→</span>
              </Link>
            }
          />
        )}

        {rows.length > 0 && (
          <div className="overflow-x-auto border border-hairline bg-white">
            <table className="dtable">
              <thead>
                <tr>
                  <th>{t("acc.reference")}</th>
                  <th>{t("acc.date")}</th>
                  <th>{t("acc.items")}</th>
                  <th>{t("acc.status")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((o) => (
                  <tr key={o.id}>
                    <td className="font-mono text-[0.75rem] font-medium text-ink" dir="ltr">
                      {o.reference}
                    </td>
                    <td className="whitespace-nowrap text-muted-foreground">
                      {new Date(o.createdAt).toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" })}
                    </td>
                    <td className="text-muted-foreground">{o.items.length}</td>
                    <td>
                      <StatusPill status={o.status} />
                    </td>
                    <td className="text-end">
                      <Link
                        href={`/hesabim/siparisler/${o.id}`}
                        className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline"
                      >
                        {t("acc.detail")} →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AccountShell>
  );
}
