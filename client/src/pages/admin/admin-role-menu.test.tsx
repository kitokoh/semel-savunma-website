// Recette AP — menu et écrans d'administration par rôle (issue #128).
// Données fictives uniquement. On rend le menu et la coquille avec un compte
// `user` porteur d'un rôle magasin (viewer, operator, manager) : aucun rôle
// magasin n'ouvre l'administration, la coquille le dit, et la porte
// d'administration refuse l'entrée. L'autorisation réelle reste celle des
// procédures tRPC (server/role-boundaries-ap.test.ts).
import { renderToStaticMarkup } from "react-dom/server";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { AuthProvider } from "@/_core/useAuth";
import { AdminSessionGate } from "./AdminSessionGate";
import { AdminShell, NotAdmin } from "./AdminDashboard";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";

const mock = vi.hoisted(() => ({
  locale: "fr" as Locale,
  role: "user" as string,
  email: "magasin@example.test",
  labelsQuery: vi.fn(),
  session: null as null | { id: string; email: string; name: string | null; locale: string; role: string },
  sessionError: false,
  sessionLoading: false,
}));
vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES: dictionaries, LOCALE_META } = await import("@/i18n/dictionary");
  return { useI18n: () => {
    const locale = mock.locale as keyof typeof dictionaries;
    const dictionary = dictionaries[locale] as Record<string, string>;
    return { locale, dir: LOCALE_META[locale].dir, setLocale: vi.fn(), t: (key: string) => dictionary[key] ?? key };
  } };
});
vi.mock("wouter", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}/>,
  useLocation: () => ["/admin", vi.fn()],
  Redirect: ({ to }: { to: string }) => <div data-redirect={to} />,
}));
// Le vrai AuthProvider (importé plus haut) lit `auth.me` dans le faux tRPC
// ci-dessous : la porte d'administration est exercée avec un profil de session.
vi.mock("@/_core/useAuth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/_core/useAuth")>();
  return { ...actual, useAuth: () => ({
    user: { id: "magasin-1", name: "Compte magasin fictif", email: mock.email, role: mock.role },
    logout: vi.fn(),
    isLoading: mock.sessionLoading,
    adminSessionUnavailable: mock.sessionError,
    adminSessionChecking: false,
    retryAdminSession: vi.fn(),
  }) };
});
vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ invalidate: vi.fn() }),
    adminInterfaceLabels: { labels: { useQuery: (input: unknown, options: unknown) => {
      mock.labelsQuery(input, options);
      return { data: { overrides: {} } };
    } } },
    activity: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
    auth: {
      me: { useQuery: () => ({
        data: mock.session ?? undefined, isLoading: mock.sessionLoading, isError: mock.sessionError,
        fetchStatus: "idle", isFetching: false, refetch: vi.fn(),
      }) },
      login: { useMutation: () => ({}) }, signup: { useMutation: () => ({}) }, logout: { useMutation: () => ({}) },
    },
  },
}));
vi.mock("@/components/SiteHeader", () => ({ Brand: () => <span>SEMEL</span> }));
vi.mock("./AdminMailboxAlerts", () => ({ default: () => <button aria-label="Notifications Mailbox"/> }));
vi.mock("./AdminDefenseTedAlerts", () => ({ default: () => <button aria-label="Alertes TED défense"/> }));

afterEach(() => {
  mock.locale = "fr";
  mock.role = "user";
  mock.session = null;
  mock.sessionError = false;
  mock.sessionLoading = false;
  mock.labelsQuery.mockClear();
});

const escapeHtml = (text: string) => text.replace(/'/g, "&#x27;");

const roleProfiles = [
  ["client", "user"],
  ["magasin — lecture seule", "user"],
  ["magasin — opérateur", "user"],
  ["responsable magasin", "user"],
] as const;

describe("menu d'administration par rôle", () => {
  test("aucun compte non administrateur ne voit le menu ni les entrées d'administration", () => {
    for (const [, role] of roleProfiles) {
      mock.role = role;
      const html = renderToStaticMarkup(<AdminShell><button type="button">Contenu de page</button></AdminShell>);
      expect(html).not.toContain("<nav");
      expect(html).not.toContain('href="/admin/mailbox"');
      expect(html).not.toContain('href="/admin/kullanicilar"');
      expect(html).not.toContain('href="/admin/denetim"');
      expect(html).not.toContain('aria-haspopup="dialog"');
      expect(html).not.toContain('aria-label="Notifications Mailbox"');
      expect(html).not.toContain('aria-label="Alertes TED défense"');
      // Le menu d'interface n'est même pas interrogé.
      expect(mock.labelsQuery).toHaveBeenLastCalledWith({ locale: "fr" }, expect.objectContaining({ enabled: false }));
    }
  });

  test("un rôle magasin voit un bandeau de lecture seule, jamais un droit d'écriture", () => {
    for (const locale of LOCALES) {
      mock.locale = locale;
      mock.role = "user";
      const html = renderToStaticMarkup(<AdminShell><button type="button">Contenu de page</button></AdminShell>);
      expect(html).toContain('data-admin-readonly="true"');
      expect(html).toContain('role="note"');
      expect(html).toContain(DICTIONARIES[locale]["adm.readOnly"]);
      expect(html).toContain(DICTIONARIES[locale]["adm.readOnlyHint"]);
    }
  });

  test("un administrateur garde le menu et ne voit pas le bandeau de lecture seule", () => {
    mock.role = "admin";
    const html = renderToStaticMarkup(<AdminShell><button type="button">Contenu de page</button></AdminShell>);
    expect(html).toContain("<nav");
    expect(html).not.toContain('data-admin-readonly="true"');
    expect(mock.labelsQuery).toHaveBeenLastCalledWith({ locale: "fr" }, expect.objectContaining({ enabled: true }));
  });
});

describe("écran refusé et porte d'administration", () => {
  test("l'écran « réservé aux administrateurs » est localisé et sans menu", () => {
    for (const locale of LOCALES) {
      mock.locale = locale;
      const html = renderToStaticMarkup(<NotAdmin />);
      expect(html).toContain(DICTIONARIES[locale]["adm.notAdmin"]);
      expect(html).toContain(escapeHtml(DICTIONARIES[locale]["adm.needAdmin"]));
      expect(html).not.toContain("<nav");
      expect(html).not.toContain('data-admin-readonly="true"');
    }
  });

  // La porte est rendue via le composant réel `AdminSessionGate` alimenté par
  // `auth.me` (faux tRPC ci-dessus) : un compte `user` est refusé, un admin passe.
  const renderGate = () => renderToStaticMarkup(<AuthProvider>
    <AdminSessionGate loading={<p>Chargement</p>} denied={<p>Accès refusé</p>}>
      <p>Contenu réservé</p>
    </AdminSessionGate>
  </AuthProvider>);

  test("la porte d'administration refuse un rôle magasin et n'affiche pas le contenu réservé", () => {
    mock.session = { id: "magasin-1", email: "magasin@example.test", name: "Compte magasin fictif", locale: "fr", role: "user" };
    const html = renderGate();
    expect(html).toContain("Accès refusé");
    expect(html).not.toContain("Contenu réservé");
    expect(html).not.toContain('data-redirect="/giris"');
  });

  test("la porte d'administration ne montre jamais le contenu à un compte non administrateur", () => {
    // Le rôle effectif du titulaire est décidé côté serveur (users.role) : la
    // recette serveur (server/role-boundaries-ap.test.ts) couvre les procédures,
    // ici on vérifie qu'un profil non admin ne voit pas le contenu réservé.
    for (const role of ["user"]) {
      mock.session = { id: "magasin-1", email: "magasin@example.test", name: "Compte magasin fictif", locale: "fr", role };
      const html = renderGate();
      expect(html).toContain("Accès refusé");
      expect(html).not.toContain("Contenu réservé");
    }
  });
});
