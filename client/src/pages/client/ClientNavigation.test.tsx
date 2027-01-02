import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import { AccountNav, AccountShell } from "./ClientDashboard";

const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  location: "/hesabim",
  role: "user" as string | null,
  name: "Client Fictif" as string | null,
  email: "client@example.test" as string | null,
}));

vi.mock("wouter", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
  useLocation: () => [model.location, vi.fn()],
}));
vi.mock("@/_core/useAuth", () => ({
  useAuth: () => ({
    user: model.role === null ? null : { id: "u-1", role: model.role, name: model.name, email: model.email },
    logout: vi.fn(),
  }),
}));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ invalidate: vi.fn() }),
    orders: { mine: { useQuery: () => ({ data: [], isLoading: false, isError: false }) } },
    activity: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) },
    cms: { publicSettings: { useQuery: () => ({ data: {} }) } },
  },
}));
vi.mock("@/i18n/I18nProvider", () => ({
  localeTagOf: (l: string) => l,
  pickLocalized: (row: Record<string, unknown>, base: string) => String(row[base] ?? ""),
  useI18n: () => ({
    locale: model.locale,
    t: (key: keyof (typeof DICTIONARIES)["fr"]) => DICTIONARIES[model.locale][key] ?? String(key),
  }),
}));
vi.mock("@/components/ClientNotificationBell", () => ({ ClientNotificationBell: () => null }));
vi.mock("@/components/SiteHeader", () => ({ Brand: () => <span>Semel</span> }));
vi.mock("@/components/ui-kit", () => ({ Spinner: () => null, EmptyState: () => null, StatusPill: () => null }));

beforeEach(() => {
  model.locale = "fr";
  model.location = "/hesabim";
  model.role = "user";
  model.name = "Client Fictif";
  model.email = "client@example.test";
});

it("le menu du portail client contient les commandes et reste identique dans les six langues", () => {
  for (const locale of LOCALES) {
    model.locale = locale;
    const html = renderToStaticMarkup(<AccountNav />);
    for (const href of ["/hesabim", "/hesabim/dossiers", "/hesabim/siparisler", "/hesabim/profil"]) {
      expect(html).toContain('href="' + href + '"');
    }
    expect(html).toContain(DICTIONARIES[locale]["acc.orders"]);
    // Une seule entrée courante, même avec un sous-chemin.
    model.location = "/hesabim/siparisler/CMD-1";
    expect(renderToStaticMarkup(<AccountNav />).match(/aria-current="page"/g)).toHaveLength(1);
    model.location = "/hesabim";
  }
});

it("un client n'a pas de raccourci Administration dans son espace", () => {
  const html = renderToStaticMarkup(<AccountShell><p>Contenu</p></AccountShell>);
  expect(html).not.toContain('href="/admin"');
});

it("un administrateur voit un raccourci Administration depuis son espace client", () => {
  model.role = "admin";
  const html = renderToStaticMarkup(<AccountShell><p>Contenu</p></AccountShell>);
  expect(html).toContain('href="/admin"');
  expect(html).toContain(DICTIONARIES.fr["nav.admin"]);
});

it("le raccourci Administration est traduit dans les six langues", () => {
  model.role = "admin";
  for (const locale of LOCALES) {
    model.locale = locale;
    expect(renderToStaticMarkup(<AccountShell><p>x</p></AccountShell>)).toContain(DICTIONARIES[locale]["nav.admin"]);
  }
});
