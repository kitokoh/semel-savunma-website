import { Activity } from "@/components/Activity";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { useI18n, localeTagOf } from "@/i18n/I18nProvider";
import { EmptyState, Spinner, StatusPill } from "@/components/ui-kit";
import { Brand } from "@/components/SiteHeader";
import { cn } from "@/lib/utils";
import { ClientNotificationBell } from "@/components/ClientNotificationBell";
import { cookieConsentCopy, openCookiePreferences, useProfileCookiePreferences } from "@/components/CookieConsent";
import { Cookie } from "lucide-react";
import { GlobalProductSearch } from "@/components/GlobalProductSearch";
import { safeGoogleReviewUrl } from "@shared/public-settings";

export function AccountNav() {
  const { t } = useI18n();
  const [location, navigate] = useLocation();
  const items = [
    { href: "/hesabim", key: "acc.overview" as const },
    { href: "/hesabim/dossiers", key: "acc.dossiers" as const },
    { href: "/hesabim/siparisler", key: "acc.orders" as const },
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

export function AccountShell({ children, showActivity = false }: { children: React.ReactNode; showActivity?: boolean }) {
  const { t, locale } = useI18n();
  useProfileCookiePreferences(true);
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
        {/* Anchor the notification panel to the full header, including when buttons wrap. */}
        <div className="relative mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
          <Brand />
          <div className="flex items-center gap-2">
            {user?.role === "admin" && (
              <Link
                href="/admin"
                className="btn btn--ghost btn--sm text-ink"
                aria-label={t("nav.admin")}
              >
                {t("nav.admin")}
              </Link>
            )}
            <ClientNotificationBell />
            <button type="button" onClick={onLogout} className="btn btn--ghost btn--sm text-ink">
              {t("nav.logout")}
            </button>
          </div>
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
        <div className="pt-6">{showActivity && <Activity />}{children}</div>
        <footer className="mt-7 flex justify-end border-t border-hairline pt-2">
          <button type="button" onClick={event => openCookiePreferences(event.currentTarget)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm text-ink/80 hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <Cookie className="size-4 shrink-0" aria-hidden="true" />
            {cookieConsentCopy(locale).reopen}
          </button>
        </footer>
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
  const safeReviewUrl = safeGoogleReviewUrl(reviewUrl);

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
  const dossierTitle = ({
    fr: "Mes demandes et commandes", en: "My requests and orders", tr: "Taleplerim ve siparişlerim",
    ar: "طلباتي وطلباتي الشرائية", ru: "Мои запросы и заказы", uk: "Мої запити та замовлення",
  } as const)[locale];
  const requestAction = ({
    fr: "Demander un devis", en: "Request a quotation", tr: "Teklif iste", ar: "طلب عرض سعر",
    ru: "Запросить предложение", uk: "Запросити пропозицію",
  } as const)[locale];
  const partnerCopy = ({
    fr: {
      title: "Parcours partenaire distributeur",
      lead: "Le programme vise les clients qui développent une relation commerciale suivie avec Semel.",
      target: "Objectif initial proposé : 3 commandes livrées",
      next: "Une fois le seuil configuré atteint, Semel peut vous proposer le statut partenaire distributeur.",
      terms: "Le statut, la zone, la durée et les avantages ne sont actifs qu’après une proposition écrite et votre acceptation.",
    },
    en: {
      title: "Distributor partner path",
      lead: "The programme is intended for customers building a sustained commercial relationship with Semel.",
      target: "Proposed initial target: 3 delivered orders",
      next: "Once the configured threshold is met, Semel may offer you distributor partner status.",
      terms: "Status, territory, duration and benefits take effect only after a written proposal and your acceptance.",
    },
    tr: {
      title: "Distribütör iş ortağı yolu",
      lead: "Program, Semel ile sürdürülebilir ticari ilişki geliştiren müşteriler için tasarlanmıştır.",
      target: "Önerilen ilk hedef: teslim edilmiş 3 sipariş",
      next: "Yönetici tarafından belirlenen eşik karşılandığında Semel distribütör iş ortaklığı statüsü önerebilir.",
      terms: "Statü, bölge, süre ve avantajlar yalnızca yazılı teklif ve kabulünüzden sonra geçerli olur.",
    },
    ar: {
      title: "مسار شريك التوزيع",
      lead: "صُمم البرنامج للعملاء الذين يطوّرون علاقة تجارية مستمرة مع Semel.",
      target: "الهدف الأولي المقترح: ثلاثة طلبات تم تسليمها",
      next: "بعد بلوغ الحد الذي يحدده المدير، قد تعرض Semel عليك صفة شريك توزيع.",
      terms: "لا يسري الوضع أو النطاق أو المدة أو المزايا إلا بعد عرض مكتوب وموافقتك.",
    },
    ru: {
      title: "Путь к статусу партнёра-дистрибьютора",
      lead: "Программа рассчитана на клиентов, развивающих долгосрочные деловые отношения с Semel.",
      target: "Предлагаемый начальный порог: 3 доставленных заказа",
      next: "После достижения порога, заданного администратором, Semel может предложить статус партнёра-дистрибьютора.",
      terms: "Статус, территория, срок и преимущества действуют только после письменного предложения и вашего согласия.",
    },
    uk: {
      title: "Шлях до статусу партнера-дистриб’ютора",
      lead: "Програма призначена для клієнтів, які розвивають тривалі ділові відносини з Semel.",
      target: "Запропонований початковий поріг: 3 доставлені замовлення",
      next: "Після досягнення порога, заданого адміністратором, Semel може запропонувати статус партнера-дистриб’ютора.",
      terms: "Статус, територія, строк і переваги діють лише після письмової пропозиції та вашої згоди.",
    },
  } as const)[locale];
  const orders = trpc.orders.mine.useQuery();

  const { user } = useAuth();
  const rows = orders.data ?? [];
  const requests = trpc.quotes.mineByEmail.useQuery(
    { email: user?.email ?? "" },
    { enabled: Boolean(user?.email), refetchInterval: 30000 },
  );
  const quoteRows = requests.data ?? [];
  const inProgress = rows.filter((o) => ["submitted", "review", "production", "shipped"].includes(o.status)).length;
  const delivered = rows.filter((o) => o.status === "delivered").length;
  const openQuotes = quoteRows.filter((r) => r.status !== "closed");
  const quoteNeedsDecision = openQuotes.some((r) => r.status === "quoted" && !r.expired);
  const dossierRows = [
    ...rows.map((order) => ({
      id: order.id,
      reference: order.reference,
      createdAt: order.createdAt,
      itemCount: order.items.length,
      status: order.status,
      kind: "order" as const,
      href: `/hesabim/siparisler/${order.id}`,
    })),
    ...quoteRows.map((request) => ({
      id: request.id,
      reference: request.reference,
      createdAt: request.createdAt,
      itemCount: request.items.length,
      status: request.status,
      kind: "request" as const,
      href: "/hesabim/talepler",
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6);

  return (
    <AccountShell showActivity>
      {user?.role === "user" && (
        <section className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-hairline bg-white p-5">
          <div className="max-w-xl">
            <h2 className="font-display text-xl font-semibold text-ink">Semel Client · Android</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("acc.mobileHint")}</p>
          </div>
          <Link href="/hesabim/mobil" className="btn btn--primary btn--sm">
            {t("acc.mobileDownload")} <span aria-hidden="true">↓</span>
          </Link>
        </section>
      )}
      {/* Prochaine étape : une phrase, une action. */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-hairline bg-white px-4 py-3">
        <div>
          <p className="font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-muted-foreground">
            {t("cli.nextAction")}
          </p>
          <p className="mt-0.5 text-sm text-ink">
            {orders.isError || requests.isError
              ? t("adm.error")
              : orders.isLoading || requests.isLoading
                ? t("acc.loading")
                : quoteNeedsDecision
                  ? t("cli.quoteNotice")
                  : openQuotes.length > 0
                    ? `${t("cli.quoteNotice")} · ${openQuotes.length}`
                    : inProgress > 0
                      ? `${t("cli.ordersNotice")} · ${inProgress}`
                      : rows.length === 0 && quoteRows.length === 0
                    ? t("acc.noOrdersHint")
                    : t("cli.quoteNotice")}
          </p>
        </div>
        <div className="flex gap-2">
          {orders.isError || requests.isError ? (
            <button type="button" onClick={() => { void orders.refetch(); void requests.refetch(); }} className="btn btn--ghost btn--sm text-ink">
              {t("adm.retry")}
            </button>
          ) : quoteNeedsDecision || openQuotes.length > 0 ? (
            <Link href="/hesabim/talepler" className="btn btn--primary btn--sm">
              {t("acc.requests")} <span className="arw">→</span>
            </Link>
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

      <GlobalProductSearch variant="panel" className="mb-6" />

      <div className="grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-4">
        {[
          { n: rows.length, l: "acc.totalOrders" as const },
          { n: quoteRows.length, l: "cli.requestsTitle" as const },
          { n: inProgress, l: "acc.inProgress" as const },
          { n: delivered, l: "acc.delivered" as const },
        ].map((s) => (
          <div key={s.l} className="bg-white px-5 py-5">
            <b className="block font-display text-3xl font-semibold text-ink">
              {orders.isError || requests.isError ? (
                <span className="text-sm font-normal text-muted-foreground">{t("adm.error")}</span>
              ) : orders.isLoading || requests.isLoading ? (
                <span className="inline-block h-6 w-10 animate-pulse bg-hairline" aria-hidden="true" />
              ) : (
                s.n
              )}
            </b>
            <span className="mt-1 block text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">{t(s.l)}</span>
          </div>
        ))}
      </div>

      <section className="mt-5 rounded-xl border border-hairline bg-white p-5 sm:p-6" aria-labelledby="distributor-progress-title">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow">Semel Savunma · Partner</p>
            <h2 id="distributor-progress-title" className="mt-1 font-display text-xl font-semibold text-ink">{partnerCopy.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{partnerCopy.lead}</p>
          </div>
          <span className="rounded-full border border-hairline bg-paper-2 px-3 py-1.5 font-mono text-xs font-semibold text-ink" dir="auto">{partnerCopy.target}</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink">{partnerCopy.next}</p>
        <p className="mt-2 border-s-2 border-brand/40 ps-3 text-xs leading-relaxed text-muted-foreground">{partnerCopy.terms}</p>
      </section>

      <div className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-ink">{dossierTitle}</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/hesabim/dossiers" className="btn btn--ghost btn--sm text-ink">
              {t("cli.viewDossiers")} <span className="arw">→</span>
            </Link>
            <Link href="/hesabim/yeni-siparis?quote=1" className="btn btn--primary btn--sm">
              {requestAction} <span className="arw">→</span>
            </Link>
          </div>
        </div>

        {(orders.isLoading || requests.isLoading) && <Spinner label={t("acc.loading")} />}

        {orders.isSuccess && requests.isSuccess && dossierRows.length === 0 && (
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

        {dossierRows.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {dossierRows.map((row) => (
              <article key={`${row.kind}:${row.id}`} className="rounded-xl border border-hairline bg-white p-4 transition hover:border-brand/40 hover:shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="eyebrow">{row.kind === "request" ? t("acc.requests") : t("acc.orders")}</p>
                    <h3 className="mt-1 font-mono text-sm font-semibold text-ink" dir="ltr">{row.reference}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(row.createdAt).toLocaleDateString(localeTagOf(locale), { dateStyle: "medium" })} · {row.itemCount} {t("acc.items")}
                    </p>
                  </div>
                  <StatusPill status={row.status} />
                </div>
                <div className="mt-4 flex justify-end border-t border-hairline pt-3">
                  <Link href={row.href} className="font-mono text-[0.625rem] uppercase tracking-[0.08em] text-brand hover:underline">
                    {row.kind === "request" ? t("acc.requests") : t("acc.detail")} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
        {dossierRows.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-hairline pt-3 text-xs font-medium text-brand">
            <Link href="/hesabim/talepler" className="hover:underline">{t("acc.requests")} →</Link>
            <Link href="/hesabim/siparisler" className="hover:underline">{t("acc.orders")} →</Link>
          </div>
        )}
      </div>
    </AccountShell>
  );
}
