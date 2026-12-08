import { Link, useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { cn } from "@/lib/utils";

export function AdminNav() {
  const { t } = useI18n();
  const [location] = useLocation();
  const items = [
    { href: "/admin", key: "adm.dashboard" as const },
    { href: "/admin/talepler", key: "adm.quotes" as const },
    { href: "/admin/siparisler", key: "adm.orders" as const },
    { href: "/admin/urunler", key: "adm.products" as const },
    { href: "/admin/kullanicilar", key: "adm.users" as const },
    { href: "/admin/analiz", key: "adm.analytics" as const },
    { href: "/admin/denetim", key: "adm.audit" as const },
    { href: "/admin/messages", key: "adm.messages" as const },
    { href: "/admin/contenu", key: "adm.content" as const },
    { href: "/admin/pages", key: "adm.pages" as const },
    { href: "/admin/medias", key: "adm.media" as const },
    { href: "/admin/reglages", key: "adm.settings" as const },
    { href: "/admin/historique", key: "adm.history" as const },
  ];
  return (
    <nav className="flex flex-wrap gap-1 border-b border-paper/15" aria-label={t("adm.title")}>
      {items.map((i) => {
        const active = i.href === "/admin" ? location === "/admin" : location.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-3 py-2.5 font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors",
              active ? "border-brand text-paper" : "border-transparent text-paper/50 hover:text-paper",
            )}
          >
            {t(i.key)}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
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
    <main className="min-h-[60vh] bg-ink py-10 text-paper md:py-14">
      <div className="wrap">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-1.5">{t("adm.title")}</p>
            <h1 className="display text-paper">{t("adm.dashboard")}</h1>
            <p className="mt-1 font-mono text-[0.6875rem] text-paper/45" dir="ltr">
              {t("adm.signedAs")} {user?.email} · {t("adm.role")}: {user?.role}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/" className="btn btn--ghost btn--sm text-paper">
              {t("adm.backToSite")}
            </Link>
            <button type="button" onClick={onLogout} className="btn btn--ghost btn--sm text-paper">
              {t("nav.logout")}
            </button>
          </div>
        </div>

        <AdminNav />
        <div className="pt-6">{children}</div>
      </div>
    </main>
  );
}

/** Shown when a signed-in user without the admin role opens /admin. */
export function NotAdmin() {
  const { t } = useI18n();
  return (
    <AdminShell>
      <div className="border border-paper/20 bg-steel p-8 text-center">
        <h2 className="font-display text-xl font-semibold text-paper">{t("adm.notAdmin")}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-paper/60">{t("adm.notAdminHint")}</p>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-paper/40">{t("adm.needAdmin")}</p>
        <Link href="/hesabim" className="btn btn--primary btn--sm mt-5">
          {t("nav.account")} <span className="arw">→</span>
        </Link>
      </div>
    </AdminShell>
  );
}

export default function AdminDashboard() {
  const { t } = useI18n();
  const stats = trpc.admin.stats.useQuery();
  const quotes = trpc.quotes.adminList.useQuery({});
  const orders = trpc.admin.orders.useQuery({});
  const delivery = trpc.quotes.deliveryStatus.useQuery();

  const q = stats.data?.quotes;
  const o = stats.data?.orders;
  const openOrders = o ? o.submitted + o.review + o.production + o.shipped : 0;

  return (
    <AdminShell>
      {/* mail configuration banner — states the truth about delivery */}
      <div
        className={cn(
          "mb-6 border px-4 py-3 text-sm",
          delivery.data?.configured
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
            : "border-brand/40 bg-brand/10 text-brand-soft",
        )}
      >
        <b className="font-mono text-[0.625rem] uppercase tracking-[0.12em]">{t("adm.emailConfigTitle")}</b>
        <p className="mt-1 text-xs leading-relaxed">
          {delivery.data?.configured
            ? `${t("adm.emailConfigOn")} ${delivery.data.recipient}`
            : t("adm.emailConfigOff")}
        </p>
      </div>

      <div className="grid gap-px border border-paper/15 bg-paper/15 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { n: q?.new ?? 0, l: "adm.newQuotes" as const, href: "/admin/talepler" },
          { n: (q?.new ?? 0) + (q?.read ?? 0) + (q?.quoted ?? 0) + (q?.closed ?? 0), l: "adm.totalQuotes" as const, href: "/admin/talepler" },
          { n: openOrders, l: "adm.openOrders" as const, href: "/admin/siparisler" },
          { n: o?.delivered ?? 0, l: "st.delivered" as const, href: "/admin/siparisler" },
        ].map((s) => (
          <Link key={s.l} href={s.href} className="bg-ink px-5 py-5 transition-colors hover:bg-steel">
            <b className="block font-display text-3xl font-semibold text-paper">{s.n}</b>
            <span className="mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-paper/45">{t(s.l)}</span>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* latest quotes */}
        <div className="border border-paper/15 bg-steel">
          <div className="flex items-center justify-between border-b border-paper/15 px-4 py-3">
            <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.latestQuotes")}</h2>
            <Link href="/admin/talepler" className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper">
              {t("adm.seeAll")} →
            </Link>
          </div>
          <ul className="divide-y divide-paper/10">
            {(quotes.data ?? []).slice(0, 5).map((r) => (
              <li key={r.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-paper">{r.fullName}</p>
                    <p className="truncate font-mono text-[0.625rem] text-paper/45" dir="ltr">
                      {r.email}
                      {r.productCode ? ` · ${r.productCode}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[0.625rem] text-paper/40">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </li>
            ))}
            {(quotes.data ?? []).length === 0 && <li className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.none")}</li>}
          </ul>
        </div>

        {/* latest orders */}
        <div className="border border-paper/15 bg-steel">
          <div className="flex items-center justify-between border-b border-paper/15 px-4 py-3">
            <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.latestOrders")}</h2>
            <Link href="/admin/siparisler" className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper">
              {t("adm.seeAll")} →
            </Link>
          </div>
          <ul className="divide-y divide-paper/10">
            {(orders.data?.items ?? []).slice(0, 5).map((r) => (
              <li key={r.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium text-paper" dir="ltr">
                      {r.reference}
                    </p>
                    <p className="truncate text-[0.6875rem] text-paper/45" dir="ltr">
                      {r.customerEmail ?? "—"}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[0.625rem] text-paper/40">{t(`st.${r.status}` as "st.submitted")}</span>
                </div>
              </li>
            ))}
            {(orders.data?.items ?? []).length === 0 && <li className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.none")}</li>}
          </ul>
        </div>
      </div>

      {/* orders by status */}
      <div className="mt-6 border border-paper/15 bg-steel p-4">
        <h2 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.byStatus")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(["submitted", "review", "production", "shipped", "delivered", "cancelled"] as const).map((s) => (
            <div key={s} className="border border-paper/10 px-3 py-2.5">
              <b className="block font-display text-xl font-semibold text-paper">{o?.[s] ?? 0}</b>
              <span className="text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">{t(`st.${s}` as "st.submitted")}</span>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
