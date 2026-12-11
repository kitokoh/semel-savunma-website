import { Link, useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n } from "@/i18n/I18nProvider";
import { StatusPill } from "@/components/ui-kit";
import { Brand } from "@/components/SiteHeader";
import type { TranslationKey } from "@/i18n/dictionary";
import { cn } from "@/lib/utils";

/**
 * Navigation de l'admin, groupée par métier.
 *
 * Treize entrées à plat débordaient sur trois lignes en mobile. Les groupes
 * (opérations, catalogue, contenu, système) tiennent sur une ligne de pastilles
 * défilante au petit écran, et restent en colonnes à partir de `lg`. Le groupe
 * qui contient la page courante est mis en avant.
 */
const NAV_GROUPS: { key: "adm.navMain" | "adm.navCatalog" | "adm.navContent" | "adm.navSystem"; items: { href: string; key: TranslationKey }[] }[] = [
  {
    key: "adm.navMain",
    items: [
      { href: "/admin", key: "adm.dashboard" },
      { href: "/admin/talepler", key: "adm.quotes" },
      { href: "/admin/siparisler", key: "adm.orders" },
      { href: "/admin/messages", key: "adm.messages" },
    ],
  },
  {
    key: "adm.navCatalog",
    items: [
      { href: "/admin/urunler", key: "adm.products" },
      { href: "/admin/prix", key: "adm.prices" },
      { href: "/admin/medias", key: "adm.media" },
    ],
  },
  {
    key: "adm.navContent",
    items: [
      { href: "/admin/contenu", key: "adm.content" },
      { href: "/admin/pages", key: "adm.pages" },
    ],
  },
  {
    key: "adm.navSystem",
    items: [
      { href: "/admin/kullanicilar", key: "adm.users" },
      { href: "/admin/analiz", key: "adm.analytics" },
      { href: "/admin/denetim", key: "adm.audit" },
      { href: "/admin/reglages", key: "adm.settings" },
      { href: "/admin/historique", key: "adm.history" },
      { href: "/admin/emails", key: "adm.emails" },
      { href: "/admin/integrations", key: "adm.emails" },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((g) => g.items);

export function AdminNav() {
  const { t } = useI18n();
  const [location] = useLocation();
  const isActive = (href: string) => (href === "/admin" ? location === "/admin" : location.startsWith(href));
  const current = ALL_NAV.find((i) => isActive(i.href)) ?? ALL_NAV[0];
  const currentGroup = NAV_GROUPS.find((g) => g.items.some((i) => i.href === current.href)) ?? NAV_GROUPS[0];

  return (
    <nav className="border-b border-paper/15" aria-label={t("adm.title")}>
      {/* Petit écran : le groupe courant et ses entrées, sur une seule ligne défilante. */}
      <div className="lg:hidden">
        <div className="flex flex-wrap gap-1 pb-2">
          {NAV_GROUPS.map((g) => (
            <span
              key={g.key}
              className={cn(
                "px-2 py-1 font-mono text-[0.5625rem] uppercase tracking-[0.1em]",
                g.key === currentGroup.key ? "bg-brand/15 text-brand-soft" : "text-paper/30",
              )}
            >
              {t(g.key)}
            </span>
          ))}
        </div>
        <div className="-mx-1 flex gap-1 overflow-x-auto pb-1">
          {currentGroup.items.map((i) => (
            <Link
              key={i.href}
              href={i.href}
              aria-current={isActive(i.href) ? "page" : undefined}
              className={cn(
                "shrink-0 border px-3 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.06em] transition-colors",
                isActive(i.href)
                  ? "border-brand bg-brand text-white"
                  : "border-paper/20 text-paper/60 hover:border-paper/40 hover:text-paper",
              )}
            >
              {t(i.key)}
            </Link>
          ))}
        </div>
      </div>

      {/* Grand écran : une ligne par groupe. */}
      <div className="hidden gap-6 lg:flex">
        {NAV_GROUPS.map((g) => (
          <div key={g.key} className="flex flex-col">
            <span className="px-1 pb-1 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/30">
              {t(g.key)}
            </span>
            <div className="flex gap-1">
              {g.items.map((i) => (
                <Link
                  key={i.href}
                  href={i.href}
                  aria-current={isActive(i.href) ? "page" : undefined}
                  className={cn(
                    "-mb-px border-b-2 px-2.5 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.06em] transition-colors",
                    isActive(i.href) ? "border-brand text-paper" : "border-transparent text-paper/50 hover:text-paper",
                  )}
                >
                  {t(i.key)}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const utils = trpc.useUtils();
  const [location, navigate] = useLocation();
  const activePage = ALL_NAV.find((item) => item.href === "/admin" ? location === "/admin" : location.startsWith(item.href));

  async function onLogout() {
    await logout();
    utils.invalidate();
    navigate("/");
  }

  return (
    <main className="min-h-[60vh] bg-ink py-10 text-paper md:py-14">
      <div className="wrap">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-paper/10 pb-4">
          <Brand light />
          <div className="flex gap-2">
            <Link href="/" className="btn btn--ghost btn--sm text-paper">
              {t("adm.backToSite")}
            </Link>
            <button type="button" onClick={onLogout} className="btn btn--ghost btn--sm text-paper">
              {t("nav.logout")}
            </button>
          </div>
        </div>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow mb-1.5">{t("adm.title")}</p>
            <h1 className="display text-paper">{t(activePage?.key ?? "adm.dashboard")}</h1>
            <p className="mt-1 font-mono text-[0.6875rem] text-paper/45" dir="ltr">
              {t("adm.signedAs")} {user?.email} · {t("adm.role")}: {user?.role}
            </p>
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
  // Ce qui demande une action : demandes jamais lues, et commandes envoyées par
  // le client mais pas encore passées en revue.
  const toAnswer = q?.new ?? 0;
  const toReview = o?.submitted ?? 0;
  const needsAction = toAnswer + toReview;
  const failed = stats.isError || orders.isError || quotes.isError;

  // Chaque indicateur porte son état : un chargement qui échoue n'affiche jamais 0.
  const cards = [
    {
      n: toAnswer,
      l: "adm.newQuotes" as const,
      href: "/admin/talepler",
      accent: toAnswer > 0,
      loading: stats.isLoading,
      error: stats.isError,
    },
    {
      n: toReview,
      l: "adm.ordersToReview" as const,
      href: "/admin/siparisler",
      accent: toReview > 0,
      loading: stats.isLoading,
      error: stats.isError,
    },
    {
      n: openOrders,
      l: "adm.openOrders" as const,
      href: "/admin/siparisler",
      accent: false,
      loading: stats.isLoading,
      error: stats.isError,
    },
    {
      n: q ? q.new + q.read + q.quoted + q.closed : 0,
      l: "adm.totalQuotes" as const,
      href: "/admin/talepler",
      accent: false,
      loading: stats.isLoading,
      error: stats.isError,
    },
  ];

  return (
    <AdminShell>
      {/* Configuration e-mail — dit la vérité sur l'acheminement des notifications. */}
      <div
        className={cn(
          "mb-5 border px-4 py-3 text-sm",
          delivery.isError
            ? "border-paper/20 bg-paper/5 text-paper/60"
            : delivery.data?.configured
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-brand/40 bg-brand/10 text-brand-soft",
        )}
      >
        <b className="font-mono text-[0.625rem] uppercase tracking-[0.12em]">{t("adm.emailConfigTitle")}</b>
        <p className="mt-1 text-xs leading-relaxed">
          {delivery.isError
            ? t("adm.error")
            : delivery.data?.configured
              ? `${t("adm.emailConfigOn")} ${delivery.data.recipient}`
              : t("adm.emailConfigOff")}
        </p>
      </div>

      {/* Prochaine action : une seule ligne, la plus utile. */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-paper/15 bg-steel px-4 py-3">
        <div>
          <p className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-paper/40">{t("adm.nextAction")}</p>
          <p className="mt-0.5 text-sm text-paper">
            {failed
              ? t("adm.statsError")
              : needsAction === 0
                ? t("adm.nextActionNone")
                : toReview > 0
                  ? `${t("adm.nextActionOrders")} · ${toReview}`
                  : `${t("adm.nextActionQuotes")} · ${toAnswer}`}
          </p>
        </div>
        <div className="flex gap-2">
          {!failed && toReview > 0 && (
            <Link href="/admin/siparisler" className="btn btn--primary btn--sm">
              {t("adm.nextActionOrders")} <span className="arw">→</span>
            </Link>
          )}
          {!failed && toReview === 0 && toAnswer > 0 && (
            <Link href="/admin/talepler" className="btn btn--primary btn--sm">
              {t("adm.nextActionQuotes")} <span className="arw">→</span>
            </Link>
          )}
          {failed && (
            <button type="button" onClick={() => void stats.refetch()} className="btn btn--ghost btn--sm text-paper">
              {t("adm.retry")}
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-px border border-paper/15 bg-paper/15 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((s) => (
          <Link
            key={s.l}
            href={s.href}
            className={cn("group relative bg-ink px-5 py-5 transition-colors hover:bg-steel", s.accent && "bg-brand/10")}
          >
            {s.accent && <span className="absolute inset-y-0 start-0 w-0.5 bg-brand" aria-hidden="true" />}
            <b className="block font-display text-3xl font-semibold text-paper">
              {s.error ? (
                <span className="text-base font-normal text-paper/40">{t("adm.error")}</span>
              ) : s.loading ? (
                <span className="inline-block h-6 w-10 animate-pulse bg-paper/15" aria-hidden="true" />
              ) : (
                s.n
              )}
            </b>
            <span className="mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-paper/45">{t(s.l)}</span>
          </Link>
        ))}
      </div>

      {/* Rappel : une demande n'est pas une commande. */}
      <p className="mt-3 text-xs leading-relaxed text-paper/40">{t("adm.quoteVsOrder")}</p>

      <section className="mt-5 flex flex-col gap-4 border border-paper/15 bg-steel p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-brand">{t("adm.mobileAppTitle")}</p>
          <p className="mt-1 text-sm text-paper">{t("adm.mobileAppHint")}</p>
        </div>
        <a href="/api/admin/mobile/latest.apk" download className="btn btn--primary btn--sm shrink-0">
          {t("adm.mobileAppDownload")} <span aria-hidden="true">↓</span>
        </a>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {/* dernières demandes */}
        <div className="border border-paper/15 bg-steel">
          <div className="flex items-center justify-between border-b border-paper/15 px-4 py-3">
            <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.latestQuotes")}</h2>
            <Link href="/admin/talepler" className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper">
              {t("adm.seeAll")} →
            </Link>
          </div>
          {quotes.isLoading && <p className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.loading")}</p>}
          {quotes.isError && <p className="px-4 py-8 text-center text-sm text-red-300">{t("adm.error")}</p>}
          {quotes.isSuccess && (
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
                    <span className="shrink-0">
                      <StatusPill status={r.status} />
                    </span>
                  </div>
                </li>
              ))}
              {(quotes.data ?? []).length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.none")}</li>
              )}
            </ul>
          )}
        </div>

        {/* dernières commandes */}
        <div className="border border-paper/15 bg-steel">
          <div className="flex items-center justify-between border-b border-paper/15 px-4 py-3">
            <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.latestOrders")}</h2>
            <Link href="/admin/siparisler" className="font-mono text-[0.625rem] uppercase text-paper/50 hover:text-paper">
              {t("adm.seeAll")} →
            </Link>
          </div>
          {orders.isLoading && <p className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.loading")}</p>}
          {orders.isError && <p className="px-4 py-8 text-center text-sm text-red-300">{t("adm.error")}</p>}
          {orders.isSuccess && (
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
                    <span className="shrink-0">
                      <StatusPill status={r.status} />
                    </span>
                  </div>
                </li>
              ))}
              {(orders.data?.items ?? []).length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-paper/40">{t("adm.none")}</li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* commandes par statut */}
      <div className="mt-5 border border-paper/15 bg-steel p-4">
        <h2 className="mb-3 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-brand">{t("adm.byStatus")}</h2>
        {stats.isError && <p className="text-sm text-red-300">{t("adm.statsError")}</p>}
        {!stats.isError && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {(["submitted", "review", "production", "shipped", "delivered", "cancelled"] as const).map((st) => (
              <div
                key={st}
                className={cn(
                  "border px-3 py-2.5",
                  o?.[st] ? "border-paper/25" : "border-paper/10",
                )}
              >
                <b className="block font-display text-xl font-semibold text-paper">
                  {stats.isLoading ? <span className="inline-block h-4 w-6 animate-pulse bg-paper/15" aria-hidden="true" /> : (o?.[st] ?? 0)}
                </b>
                <span className="text-[0.625rem] uppercase tracking-[0.08em] text-paper/45">{t(`st.${st}` as "st.submitted")}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
