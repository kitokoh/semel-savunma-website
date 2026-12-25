import { ADMIN_TERMINOLOGY_PATH } from "./pages/admin/admin-terminology-coverage";
import { lazy, Suspense, useEffect, useState } from "react";
import { Route, Switch, Router, Link } from "wouter";
import Protected from "./_core/Protected";
import { AdminSessionGate } from "./pages/admin/AdminSessionGate";
import { useI18n } from "./i18n/I18nProvider";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";
import WhatsAppBubble from "./components/WhatsAppBubble";
import { CookiePreferencesProvider } from "./components/CookieConsent";

// ── Public : chargé avec le bundle initial (c'est la page d'atterrissage). ──
import Home from "./pages/Home";
import Corporate from "./pages/Corporate";
import Capabilities from "./pages/Capabilities";
import Products from "./pages/Products";
import ProductDetail from "./pages/ProductDetail";
import Returns from "./pages/Returns";
import LegacyRedirect from "./pages/LegacyRedirect";
import Contact from "./pages/Contact";
import Legal from "./pages/Legal";
import InstitutionalRoute from "./pages/InstitutionalRoute";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import { installNavigationSounds } from "./lib/sound";

// ── Admin + portail client : chargés à la demande. ──
// Un visiteur du site public ne télécharge jamais le code de l'administration
// ni celui du portail : c'est ~40 % du bundle en moins sur le premier chargement.
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));

const ClientDashboard = lazy(() => import("./pages/client/ClientDashboard"));
const ClientOrders = lazy(() => import("./pages/client/ClientOrders"));
const ClientRequests = lazy(() => import("./pages/client/ClientRequests"));
const OrderTracking = lazy(() => import("./pages/client/OrderTracking"));
const NewOrder = lazy(() => import("./pages/client/NewOrder"));
const TransferNotice = lazy(() => import("./pages/client/TransferNotice"));
const ClientProfile = lazy(() => import("./pages/client/ClientProfile"));
const ClientFavorites = lazy(() => import("./pages/client/ClientFavorites"));
const ClientConnections = lazy(() => import("./pages/client/ClientConnections"));
const ClientMobileApp = lazy(() => import("./pages/client/ClientMobileApp"));

const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const NotAdmin = lazy(() =>
  import("./pages/admin/AdminDashboard").then((m) => ({ default: m.NotAdmin })),
);
const AdminQuotes = lazy(() => import("./pages/admin/AdminQuotes"));
const AdminPrices = lazy(() => import("./pages/admin/AdminPrices"));
const AdminOrders = lazy(() => import("./pages/admin/AdminOrders"));
const AdminProducts = lazy(() => import("./pages/admin/AdminProducts"));
const AdminCategories = lazy(() => import("./pages/admin/AdminCategories"));
const AdminKkairis = lazy(() => import("./pages/admin/AdminKkairis"));
const AdminMessages = lazy(() => import("./pages/admin/AdminMessages"));
const AdminContent = lazy(() => import("./pages/admin/cms/AdminContent"));
const AdminBlog = lazy(() => import("./pages/admin/AdminBlog"));
const AdminPages = lazy(() => import("./pages/admin/cms/AdminPages"));
const AdminMedia = lazy(() => import("./pages/admin/cms/AdminMedia"));
const AdminSettings = lazy(() => import("./pages/admin/cms/AdminSettings"));
const AdminHistory = lazy(() => import("./pages/admin/cms/AdminHistory"));
const AdminEmails = lazy(() => import("./pages/admin/AdminEmails"));
const AdminIntegrations = lazy(() => import("./pages/admin/AdminIntegrations"));
const AdminCommunication = lazy(() => import("./pages/admin/AdminCommunication"));
const AdminMailbox = lazy(() => import("./pages/admin/AdminMailbox"));
const AdminInboundRequests = lazy(() => import("./pages/admin/AdminInboundRequests"));
const AdminAgriculturalProspecting = lazy(
  () => import("./pages/admin/AdminAgriculturalProspecting"),
);
const AdminDefensePartsProspecting = lazy(
  () => import("./pages/admin/AdminDefensePartsProspecting"),
);
const AdminProspectionModule = lazy(() => import("./pages/admin/AdminProspectionModule"));
const AdminTerminology = lazy(() => import("./pages/admin/AdminTerminology"));
const AdminLoginProviders = lazy(() => import("./pages/admin/AdminLoginProviders"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));
const AdminAudit = lazy(() => import("./pages/admin/AdminAudit"));

/** Écran de chargement minimal, sans saut de mise en page. */
function Loading() {
  const { t } = useI18n();
  return (
    <div
      className="flex min-h-[60vh] items-center justify-center bg-paper px-6"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="relative flex h-24 w-24 items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-1 rounded-full border border-brand/15 border-t-brand motion-reduce:animate-none animate-spin"
          />
          <img
            src="/images/logo-semel-mark.png"
            alt=""
            className="brand-loader-mark h-14 w-14 object-contain"
          />
        </span>
        <span className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-muted-foreground">
          {t("cat.loading")}
        </span>
      </div>
    </div>
  );
}

type TransitionVisual = { image: string | null; label: string };

function platformVisual(value: string): string {
  const name = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (name.includes("m113") || name.includes("m577") || name.includes("m901"))
    return "/images/hero-m113.jpg";
  if (name.includes("m88")) return "/images/recovery-m88.jpg";
  if (name.includes("hmmwv") || name.includes("humvee") || name.includes("m1117"))
    return "/images/hmmwv.jpg";
  if (name.includes("m939") || name.includes("5-ton") || name.includes("m911"))
    return "/images/truck-m939.jpg";
  if (name.includes("m109") || name.includes("m110") || name.includes("m198"))
    return "/images/apc.jpg";
  if (
    name.includes("leopard") ||
    name.includes("m60") ||
    name.includes("m48") ||
    name.includes("abrams") ||
    name.includes("bradley")
  )
    return "/images/tank.jpg";
  return "/images/hero-vehicle.jpg";
}

/** Transition brève et identifiable pour les changements de page et de plateforme. */
function PageTransition() {
  const [visual, setVisual] = useState<TransitionVisual | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (next: TransitionVisual) => {
      if (timer) clearTimeout(timer);
      setVisual(next);
      timer = setTimeout(
        () => setVisual(null),
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 220 : 820,
      );
    };

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const target =
        event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!target || target.target === "_blank" || target.hasAttribute("download")) return;
      const destination = new URL(target.href, window.location.href);
      if (
        destination.origin !== window.location.origin ||
        destination.pathname === window.location.pathname
      )
        return;

      const query = destination.searchParams.get("q")?.trim() ?? "";
      const isProductRoute = /\/urun(?:ler)?(?:\/|$)/i.test(destination.pathname);
      const image = query
        ? platformVisual(query)
        : isProductRoute
          ? "/images/vehicle-detail.jpg"
          : null;
      show({ image, label: query || "Semel Savunma" });
    };

    const onPlatformSelect = (event: Event) => {
      const detail = (event as CustomEvent<{ platform: string; image?: string }>).detail;
      if (detail?.platform)
        show({ image: detail.image ?? platformVisual(detail.platform), label: detail.platform });
    };

    document.addEventListener("click", onClick, true);
    window.addEventListener("semel:platform-transition", onPlatformSelect);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("semel:platform-transition", onPlatformSelect);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!visual) return null;
  return (
    <div
      className="semel-page-transition"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={`${visual.label} — Semel Savunma`}
    >
      <div className="semel-page-transition__frame">
        <span className="semel-page-transition__halo" aria-hidden="true" />
        {visual.image ? (
          <>
            <img
              className="semel-page-transition__vehicle"
              src={visual.image}
              alt=""
              aria-hidden="true"
            />
            <span className="semel-page-transition__badge" aria-hidden="true">
              <img src="/images/logo-semel-mark.png" alt="" />
            </span>
          </>
        ) : (
          <img
            className="semel-page-transition__solo-mark"
            src="/images/logo-semel-mark.png"
            alt=""
            aria-hidden="true"
          />
        )}
      </div>
      <span className="semel-page-transition__label">{visual.label}</span>
    </div>
  );
}

/** Public pages share the marketing chrome (header + footer). */
function PublicLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col">
      {/* Lien d'évitement : premier élément focalisable de la page. Sans lui,
          un utilisateur au clavier devait traverser la barre supérieure, le
          menu, le sélecteur de langue et le panier avant d'atteindre le
          contenu. Il n'est visible qu'au focus. */}
      <a href="#main-content" className="skip-link">
        {t("a11y.skip")}
      </a>
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      <WhatsAppBubble />
    </div>
  );
}

/** Admin routes use the shared gate with the existing loading and denied views. */
function AdminOnly({ children }: { children: React.ReactNode }) {
  return (
    <AdminSessionGate
      loading={<Loading />}
      denied={
        <Suspense fallback={<Loading />}>
          <NotAdmin />
        </Suspense>
      }
    >
      {children}
    </AdminSessionGate>
  );
}

function NotFound() {
  const { t } = useI18n();
  return (
    <PublicLayout>
      <div className="wrap flex min-h-[50vh] flex-col items-center justify-center py-20 text-center">
        <p className="eyebrow mb-3">404</p>
        <h1 className="display text-ink">{t("legal.notFound")}</h1>
        {/* Une 404 utile mène quelque part : accueil, catalogue et contact. */}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn--dark">
            {t("nav.home")}
          </Link>
          <Link href="/urunler" className="btn btn--ghost">
            {t("nav.products")}
          </Link>
          <Link href="/iletisim" className="btn btn--ghost">
            {t("nav.contact")}
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}

/**
 * Toutes les URL publiques portent un préfixe de langue (`/tr`, `/en`, `/fr`,
 * `/ar`, `/ru`) : c'est ce qui donne à chaque langue sa propre URL canonique et
 * ses alternates hreflang. `Router base` fait que les `<Link>` internes restent
 * écrits sans préfixe (`/urunler`) et sont résolus sous la langue courante.
 */
function LocalizedRoutes() {
  const { locale } = useI18n();
  return (
    <Router base={`/${locale}`}>
      <Suspense fallback={<Loading />}>
        <Switch>
          {/* ── public ── */}
          <Route path="/">
            <PublicLayout>
              <Home />
            </PublicLayout>
          </Route>
          <Route path="/kurumsal">
            <PublicLayout>
              <Corporate />
            </PublicLayout>
          </Route>
          <Route path="/kabiliyetler">
            <PublicLayout>
              <Capabilities />
            </PublicLayout>
          </Route>
          {/* Pages institutionnelles du site d'origine : ar-ge, uretim, tedarik… */}
          <Route path="/kurumsal/:slug">
            <PublicLayout>
              <InstitutionalRoute />
            </PublicLayout>
          </Route>
          <Route path="/urunler">
            <PublicLayout>
              <Products />
            </PublicLayout>
          </Route>
          {/* Fiche d'une référence : /urun/<code stock ou NSN>. */}
          <Route path="/urun/:code">
            <PublicLayout>
              <ProductDetail />
            </PublicLayout>
          </Route>
          {/* Formulaire de retour / annulation du site d'origine. */}
          <Route path="/iade-ve-iptal-formu">
            <PublicLayout>
              <Returns />
            </PublicLayout>
          </Route>
          <Route path="/iletisim">
            <PublicLayout>
              <Contact />
            </PublicLayout>
          </Route>
          {/* Blog d'entreprise : liste éditoriale + article. */}
          <Route path="/blog">
            <PublicLayout>
              <Blog />
            </PublicLayout>
          </Route>
          <Route path="/blog/:slug">
            <PublicLayout>
              <BlogPost />
            </PublicLayout>
          </Route>
          {/* Adresse du formulaire de contact du site d'origine. */}
          <Route path="/iletisim-formu">
            <PublicLayout>
              <Contact />
            </PublicLayout>
          </Route>
          {/* Ancienne adresse du formulaire de retour (`/iade-ve-iptal`), celle du
            pied de page « Alışveriş » : la même page que /iade-ve-iptal-formu. */}
          <Route path="/iade-ve-iptal">
            <PublicLayout>
              <Returns />
            </PublicLayout>
          </Route>
          {/* Pages légales turques obligatoires (contrat à distance, KVKK…). */}
          <Route path="/yasal/:slug">
            <PublicLayout>
              <Legal />
            </PublicLayout>
          </Route>

          {/* ── auth (own full-screen layout) ── */}
          <Route path="/giris" component={Login} />
          <Route path="/kayit" component={Signup} />
          <Route path="/login" component={Login} />
          <Route path="/signup" component={Signup} />
          <Route path="/sifremi-unuttum" component={ForgotPassword} />
          <Route path="/sifre-sifirla" component={ResetPassword} />

          {/* ── client area ── */}
          <Route path="/hesabim">
            <Protected>
              <ClientDashboard />
            </Protected>
          </Route>
          <Route path="/hesabim/talepler">
            <Protected>
              <ClientRequests />
            </Protected>
          </Route>
          <Route path="/hesabim/siparisler">
            <Protected>
              <ClientOrders />
            </Protected>
          </Route>
          <Route path="/hesabim/siparisler/:id">
            <Protected>
              <OrderTracking />
            </Protected>
          </Route>
          {/* La sélection de pièces reste ouverte au visiteur : sans compte, la
            demande part en demande de devis (nom, e-mail, message). */}
          <Route path="/hesabim/yeni-siparis">
            <NewOrder />
          </Route>
          <Route path="/hesabim/havale-bildirim">
            <Protected>
              <TransferNotice />
            </Protected>
          </Route>
          <Route path="/hesabim/profil">
            <Protected>
              <ClientProfile />
            </Protected>
          </Route>
          <Route path="/hesabim/favoriler">
            <Protected>
              <ClientFavorites />
            </Protected>
          </Route>
          <Route path="/hesabim/connexions">
            <Protected>
              <ClientConnections />
            </Protected>
          </Route>
          <Route path="/hesabim/mobil">
            <Protected>
              <ClientMobileApp />
            </Protected>
          </Route>

          {/* ── admin ── */}
          <Route path="/admin">
            <AdminOnly>
              <AdminDashboard />
            </AdminOnly>
          </Route>
          <Route path="/admin/talepler">
            <AdminOnly>
              <AdminQuotes />
            </AdminOnly>
          </Route>
          <Route path="/admin/prix">
            <AdminOnly>
              <AdminPrices />
            </AdminOnly>
          </Route>
          <Route path="/admin/siparisler">
            <AdminOnly>
              <AdminOrders />
            </AdminOnly>
          </Route>
          <Route path="/admin/urunler">
            <AdminOnly>
              <AdminProducts />
            </AdminOnly>
          </Route>
          <Route path="/admin/kkairis">
            <AdminOnly>
              <AdminKkairis />
            </AdminOnly>
          </Route>
          <Route path="/admin/categories">
            <AdminOnly>
              <AdminCategories />
            </AdminOnly>
          </Route>
          <Route path={ADMIN_TERMINOLOGY_PATH}>
            <AdminOnly>
              <AdminTerminology />
            </AdminOnly>
          </Route>
          <Route path="/admin/kullanicilar">
            <AdminOnly>
              <AdminUsers />
            </AdminOnly>
          </Route>
          <Route path="/admin/analiz">
            <AdminOnly>
              <AdminAnalytics />
            </AdminOnly>
          </Route>
          <Route path="/admin/denetim">
            <AdminOnly>
              <AdminAudit />
            </AdminOnly>
          </Route>
          <Route path="/admin/messages">
            <AdminOnly>
              <AdminMessages />
            </AdminOnly>
          </Route>
          <Route path="/admin/blog">
            <AdminOnly>
              <AdminBlog />
            </AdminOnly>
          </Route>
          <Route path="/admin/contenu">
            <AdminOnly>
              <AdminContent />
            </AdminOnly>
          </Route>
          <Route path="/admin/pages">
            <AdminOnly>
              <AdminPages />
            </AdminOnly>
          </Route>
          <Route path="/admin/medias">
            <AdminOnly>
              <AdminMedia />
            </AdminOnly>
          </Route>
          <Route path="/admin/reglages">
            <AdminOnly>
              <AdminSettings />
            </AdminOnly>
          </Route>
          <Route path="/admin/historique">
            <AdminOnly>
              <AdminHistory />
            </AdminOnly>
          </Route>
          <Route path="/admin/emails">
            <AdminOnly>
              <AdminEmails />
            </AdminOnly>
          </Route>
          <Route path="/admin/communication">
            <AdminOnly>
              <AdminCommunication />
            </AdminOnly>
          </Route>
          <Route path="/admin/mailbox">
            <AdminOnly>
              <AdminMailbox />
            </AdminOnly>
          </Route>
          <Route path="/admin/demandes-entrantes">
            <AdminOnly>
              <AdminInboundRequests />
            </AdminOnly>
          </Route>
          <Route path="/admin/prospection-agricole">
            <AdminOnly>
              <AdminAgriculturalProspecting />
            </AdminOnly>
          </Route>
          <Route path="/admin/prospection-pieces-detachees">
            <AdminOnly>
              <AdminDefensePartsProspecting />
            </AdminOnly>
          </Route>
          <Route path="/admin/prospection">
            <AdminOnly>
              <AdminProspectionModule />
            </AdminOnly>
          </Route>
          <Route path="/admin/integrations">
            <AdminOnly>
              <AdminIntegrations />
            </AdminOnly>
          </Route>
          <Route path="/admin/integrations/*">
            <AdminOnly>
              <AdminIntegrations />
            </AdminOnly>
          </Route>
          {/* Les modes de connexion client (fournisseurs OAuth) sont un onglet
            de la page Intégrations. L'ancienne adresse /admin/connexions reste
            valide : elle redirige vers /admin/integrations. */}
          <Route path="/admin/connexions">
            <AdminOnly>
              <AdminLoginProviders />
            </AdminOnly>
          </Route>

          {/* Anciennes adresses du site d'origine (/sayfa/…, /kategoriler…). */}
          <Route path="/sayfa/:slug">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/sayfalar">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/kategoriler">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/markalar">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/indirimli-urunler">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/yeni-urunler">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/populer-urunler">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/sponsor-urunler">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/Teklif-Al,DFO-1.html">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>
          <Route path="/Get-Offer,DFO-2.html">
            <PublicLayout>
              <LegacyRedirect />
            </PublicLayout>
          </Route>

          <Route component={NotFound} />
        </Switch>
      </Suspense>
    </Router>
  );
}

export default function App() {
  // Retours sonores : un seul écouteur pour toute la navigation. Il ne joue
  // rien tant que le visiteur n'a pas activé le son dans le pied de page.
  useEffect(() => installNavigationSounds(), []);

  return (
    <>
      <CookiePreferencesProvider>
        <PageTransition />
        <LocalizedRoutes />
      </CookiePreferencesProvider>
    </>
  );
}
