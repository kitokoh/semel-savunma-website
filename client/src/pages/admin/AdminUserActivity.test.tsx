import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import AdminUserActivity, { dateBoundary, pageMatchesSelection } from "./AdminUserActivity";

const state = vi.hoisted(() => ({
  previousPage: false, viewer: "admin-a", role: "admin", unavailable: false, checking: false,
  error: false, pending: false, fresh: true, lastViewer: "",
  scope: "all" as "all" | "self",
  nextCursor: null as string | null,
  rows: [{
    id: "event-1",
    createdAt: "2026-12-26T08:00:00.000Z",
    userId: "u1",
    email: "admin@example.org",
    event: "loginFailed",
    ip: "203.0.113.9",
    userAgent: "FixtureBrowser/1.0",
    method: "password",
  }],
}));

vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({
  user: { id: state.viewer, role: state.role },
  adminSessionUnavailable: state.unavailable, adminSessionChecking: state.checking,
}) }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: "fr" }) }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    storefrontActivity: {list:{useQuery:({viewerId}:{viewerId:string})=>({
      data:{viewerId,rows:[{id:"event",email:"a@example.test",kind:"product_view",code:"F-014",at:new Date()}]},
      isFetchedAfterMount:true,
    })}},
    userActivity: {
      journal: {
        useQuery: ({ viewerId }: {viewerId:string}) => {
          state.lastViewer = viewerId;
          return {
          data: { selection: { viewerId, limit: 50, afterId: state.previousPage ? "prior" : undefined }, scope: state.scope, retentionDays: 90, rows: state.rows, nextCursor: state.nextCursor },
          isLoading: false,
          isError: state.error, isFetching: state.pending, isFetchedAfterMount: state.fresh,
          refetch: vi.fn(),
        }; },
      },
    },
  },
}));

beforeEach(() => { Object.assign(state, {previousPage:false,viewer:"admin-a",role:"admin",unavailable:false,checking:false,error:false,pending:false,fresh:true,lastViewer:""}); state.scope = "all"; state.nextCursor = null; });

test("shows date, IP address, browser, authentication method, event and retention period", () => {
  const html = renderToStaticMarkup(<AdminUserActivity users={[{ id: "u1", email: "admin@example.org" }]} />);
  expect(html).toContain("Journal de connexion et d’activité");
  expect(html).toContain("90 jours");
  expect(html).toContain("Activité de la vitrine");
  expect(html).toContain("Avec accord explicite");
  expect(html).toContain("F-014");
  expect(html).toContain("admin@example.org");
  expect(html).toContain("Échec de connexion");
  expect(html).toContain("203.0.113.9");
  expect(html).toContain("FixtureBrowser/1.0");
  expect(html).toContain("Mot de passe");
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

test("discard cached rows and cursor after a role change, account change, failed or pending page", () => {
  const render = () => renderToStaticMarkup(<AdminUserActivity users={[{id:"u1",email:"admin@example.org"}]} />);
  state.nextCursor = "event-old";
  expect(render()).toContain("203.0.113.9");
  expect(state.lastViewer).toBe("admin-a");
  state.viewer = "admin-b";
  state.fresh = false;
  expect(render()).not.toContain("203.0.113.9");
  expect(state.lastViewer).toBe("admin-b");
  state.fresh = true;
  state.pending = true;
  expect(render()).not.toContain("admin@example.org");
  state.pending = false;
  state.error = true;
  expect(render()).not.toContain("203.0.113.9");
  expect(render()).not.toContain("Tous les utilisateurs");
  expect(render()).toContain("Réessayer");
  state.error = false;
  state.unavailable = true;
  expect(render()).toBe("");
  state.unavailable = false;
  state.role = "user";
  expect(render()).toBe("");
  expect(dateBoundary("2026-02-31")).toBeUndefined();
});

test("a delayed journal page never supplies rows or pagination to another selection", () => {
  const current = { viewerId: "a", userId: "u1", event: "login" as const, afterId: "next",
    from: "2026-12-01", before: "2026-12-31", limit: 50 };
  expect(pageMatchesSelection(current, current)).toBe(true);
  expect(pageMatchesSelection(undefined, current)).toBe(false);
  for (const key of Object.keys(current)) {
    expect(pageMatchesSelection({ ...current, [key]: undefined }, current)).toBe(false);
  }
  state.previousPage = true;
  state.nextCursor = "older";
  const html = renderToStaticMarkup(<AdminUserActivity users={[]} />);
  expect(html).not.toContain("203.0.113.9");
  expect(html).not.toContain("admin@example.org");
  expect(html).toContain("Réessayer");
});
