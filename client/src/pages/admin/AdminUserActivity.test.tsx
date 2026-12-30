import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import AdminUserActivity, { dateBoundary } from "./AdminUserActivity";

const state = vi.hoisted(() => ({
  scope: "all" as "all" | "self",
  nextCursor: null as string | null,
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
          data: { scope: state.scope, retentionDays: 90, rows: state.rows, nextCursor: state.nextCursor },
          isLoading: false,
          isError: false,
          refetch: vi.fn(),
        }),
      },
    },
  },
}));

beforeEach(() => { state.scope = "all"; state.nextCursor = null; });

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

test("offers two labelled date inputs and bounded next/previous controls", () => {
  const html = renderToStaticMarkup(<AdminUserActivity users={[]} />);
  expect(html.match(/type="date"/g)).toHaveLength(2);
  expect(html).toContain("Du<input");
  expect(html).toContain("Au<input");
  expect(html).toMatch(/<button[^>]*disabled[^>]*>Précédent<\/button>/);
  expect(html).toMatch(/<button[^>]*disabled[^>]*>Suivant<\/button>/);
  state.nextCursor = "event-2";
  const more = renderToStaticMarkup(<AdminUserActivity users={[]} />);
  expect(more).not.toMatch(/<button[^>]*disabled[^>]*>Suivant<\/button>/);
});

test("converts the end day to next local midnight and handles malformed dates", () => {
  expect(dateBoundary("2026-12-29")).toBe(new Date(2026, 11, 29).toISOString());
  expect(dateBoundary("2026-12-31", true)).toBe(new Date(2027, 0, 1).toISOString());
  expect(dateBoundary("")).toBeUndefined();
  expect(dateBoundary("99999-01-01")).toBeUndefined();
});
