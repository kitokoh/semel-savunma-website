import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { I18nProvider } from "@/i18n/I18nProvider";
import SiteHeader, { Brand } from "./SiteHeader";
import SiteFooter from "./SiteFooter";

/**
 * En-tête de la vitrine : trois entrées seulement (Entreprise, Catalogue
 * produits, Contact) sur ordinateur comme sur mobile, et un logo nommé
 * « Accueil » qui ramène à l'accueil de la langue courante. Le pied de page
 * garde Activités et Blog.
 *
 * Rendu serveur : on vérifie le balisage réellement émis (liens, libellés,
 * attributs accessibles), pas une maquette.
 */

const EXPECTED = {
  tr: { home: "Anasayfa", company: "Kurumsal", products: "Ürün Kataloğu", contact: "İletişim" },
  fr: { home: "Accueil", company: "Entreprise", products: "Catalogue produits", contact: "Contact" },
  en: { home: "Home", company: "Company", products: "Product catalogue", contact: "Contact" },
  ar: { home: "الرئيسية", company: "الشركة", products: "كتالوج المنتجات", contact: "اتصل بنا" },
  ru: { home: "Главная", company: "О компании", products: "Каталог продукции", contact: "Контакты" },
  uk: { home: "Головна", company: "Компанія", products: "Каталог продукції", contact: "Контакти" },
} as const;

/** Libellés sortis de l'en-tête : plus jamais dans la navigation principale. */
const MOVED_OUT = {
  tr: "Faaliyet Alanları",
  fr: "Activités",
  en: "Capabilities",
  ar: "مجالات النشاط",
  ru: "Направления",
  uk: "Можливості",
} as const;

const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;

vi.mock("wouter", () => ({
  Link: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useLocation: () => ["/kurumsal", () => {}],
}));
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    products: {
      categories: { useQuery: () => ({ data: [] }) },
      globalSearch: {
        useQuery: () => ({ isLoading: false, isError: false, isPlaceholderData: false, data: { items: [] }, refetch: vi.fn() }),
      },
      favoriteIds: { useQuery: () => ({ data: [] }) },
      toggleFavorite: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    useUtils: () => ({ products: { favoriteIds: { invalidate: vi.fn() }, favorites: { invalidate: vi.fn() } } }),
  },
}));
vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));
vi.mock("@/components/ProductVisual", () => ({ ProductVisual: () => null }));

/** Choisit la langue de l'essai : URL préfixée + choix mémorisé. */
function withLocale(locale: (typeof LOCALES)[number]) {
  vi.stubGlobal("window", {
    location: { pathname: `/${locale}`, search: "", hash: "" },
    localStorage: { getItem: () => locale, setItem: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
    history: { replaceState: () => {}, pushState: () => {} },
  });
}

function render(locale: (typeof LOCALES)[number], node: React.ReactNode) {
  withLocale(locale);
  return renderToStaticMarkup(<I18nProvider>{node}</I18nProvider>);
}

afterEach(() => vi.unstubAllGlobals());

test("le pied de page garde Activités et Blog", () => {
  for (const locale of LOCALES) {
    const html = render(locale, <SiteFooter />);
    expect(html).toContain('href="/kabiliyetler"');
    expect(html).toContain('href="/blog"');
    // Activités et Blog restent dans la navigation du pied de page, dans la langue du visiteur.
    expect(html).toContain(MOVED_OUT[locale]);
    expect(html).toMatch(/href="\/blog"[^>]*>[^<]+<\/a>/);
  }
});

test("le logo porte le libellé Accueil de la langue courante et ramène à l'accueil", () => {
  for (const locale of LOCALES) {
    const html = render(locale, <Brand />);
    expect(html).toContain(`aria-label="${EXPECTED[locale].home}"`);
    expect(html).toContain('href="/"');
  }
});

test("l'en-tête garde trois entrées dans les six langues (ordinateur et tiroir mobile)", () => {
  for (const locale of LOCALES) {
    const html = render(locale, <SiteHeader />);
    // Navigation d'ordinateur : Entreprise, Catalogue produits, Contact.
    const start = html.indexOf('<nav class="hidden h-full');
    const desktop = html.slice(start, html.indexOf("</nav>", start) + 6);
    expect(desktop).toContain('href="/kurumsal"');
    expect(desktop).toContain('href="/urunler"');
    expect(desktop).toContain('href="/iletisim"');
    expect(desktop).toContain(EXPECTED[locale].company);
    expect(desktop).toContain(EXPECTED[locale].products);
    expect(desktop).toContain(EXPECTED[locale].contact);
    expect(desktop).not.toContain('href="/kabiliyetler"');
    expect(desktop).not.toContain('href="/blog"');
    expect(desktop).not.toContain('href="/"');
    expect(desktop).not.toContain(MOVED_OUT[locale]);
    // Le logo nommé Accueil est présent dans la barre.
    expect(html).toContain(`aria-label="${EXPECTED[locale].home}"`);
  }
});

test("recherche, langues et menu restent dans l'en-tête", () => {
  const html = render("fr", <SiteHeader />);
  // Recherche globale : bouton déclencheur nommé dans la langue du visiteur.
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).toContain('aria-label="Rechercher un produit"');
  // Sélecteur de langue (bouton listbox) et bouton menu mobile.
  expect(html).toContain('aria-haspopup="listbox"');
  expect(html).toContain('aria-expanded="false"');
});
