import { Route, Switch, Redirect } from "wouter";
import Protected from "./_core/Protected";
import { useAuth } from "./_core/useAuth";
import { ContentProvider } from "./i18n/ContentProvider";
import SiteHeader from "./components/SiteHeader";
import SiteFooter from "./components/SiteFooter";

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
import Login from "./pages/Login";
import Signup from "./pages/Signup";

import ClientDashboard from "./pages/client/ClientDashboard";
import ClientOrders from "./pages/client/ClientOrders";
import OrderTracking from "./pages/client/OrderTracking";
import NewOrder from "./pages/client/NewOrder";

import AdminDashboard, { NotAdmin } from "./pages/admin/AdminDashboard";
import AdminQuotes from "./pages/admin/AdminQuotes";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminContent from "./pages/admin/cms/AdminContent";
import AdminPages from "./pages/admin/cms/AdminPages";
import AdminMedia from "./pages/admin/cms/AdminMedia";
import AdminSettings from "./pages/admin/cms/AdminSettings";
import AdminHistory from "./pages/admin/cms/AdminHistory";

/** Public pages share the marketing chrome (header + footer). */
function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}

/** Admin routes: signed in AND role === "admin". */
function AdminOnly({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="p-10 text-sm text-muted-foreground">…</div>;
  if (!user) return <Redirect to="/giris" />;
  if (user.role !== "admin") return <NotAdmin />;
  return <>{children}</>;
}

function NotFound() {
  return (
    <PublicLayout>
      <div className="wrap flex min-h-[50vh] flex-col items-center justify-center py-20 text-center">
        <p className="eyebrow mb-3">404</p>
        <h1 className="display text-ink">Page introuvable</h1>
        <a href="/" className="btn btn--dark mt-6">
          Retour à l'accueil
        </a>
      </div>
    </PublicLayout>
  );
}

export default function App() {
  return (
    <ContentProvider>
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
        {/* Adresse du formulaire de contact du site d'origine. */}
        <Route path="/iletisim-formu">
          <PublicLayout>
            <Contact />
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
        {/* `_core/Protected` redirects anonymous users to /login — keep that
            path working instead of letting it fall through to the 404. */}
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Signup} />

        {/* ── client area ── */}
        <Route path="/hesabim">
          <Protected>
            <ClientDashboard />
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
        <Route path="/hesabim/yeni-siparis">
          <Protected>
            <NewOrder />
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
    </ContentProvider>
  );
}
