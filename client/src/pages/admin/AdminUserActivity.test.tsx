import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import AdminUserActivity from "./AdminUserActivity";

const state = vi.hoisted(() => ({
  scope: "all" as "all" | "self",
  rows: [{
    id: "event-1",
    createdAt: "2026-12-26T08:00:00.000Z",
    userId: "u1",
    email: "admin@example.org",
    event: "loginFailed",
    ip: "203.0.113.9",
  }],
}));

vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: "fr" }) }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    userActivity: {
      journal: {
        useQuery: () => ({
          data: { scope: state.scope, retentionDays: 90, rows: state.rows },
          isLoading: false,
          isError: false,
          refetch: vi.fn(),
        }),
      },
    },
  },
}));

beforeEach(() => { state.scope = "all"; });

test("shows date, IP address, event and the retention period", () => {
  const html = renderToStaticMarkup(<AdminUserActivity users={[{ id: "u1", email: "admin@example.org" }]} />);
  expect(html).toContain("Journal de connexion et d’activité");
  expect(html).toContain("90 jours");
  expect(html).toContain("La navigation dans les pages n’est pas enregistrée");
  expect(html).toContain("admin@example.org");
  expect(html).toContain("Échec de connexion");
  expect(html).toContain("203.0.113.9");
  expect(html).toContain("Tous les utilisateurs");
});

test("a regular administrator sees the self-only notice and no user filter", () => {
  state.scope = "self";
  const html = renderToStaticMarkup(<AdminUserActivity users={[{ id: "u1", email: "admin@example.org" }]} />);
  expect(html).toContain("Vous voyez uniquement vos propres événements");
  expect(html).not.toContain("Tous les utilisateurs");
});
