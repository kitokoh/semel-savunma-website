import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { AuthProvider, useAuth } from "@/_core/useAuth";
import { AdminSessionGate } from "./AdminSessionGate";
import { LOCALES, type Locale } from "@/i18n/dictionary";

const fixture = vi.hoisted(() => ({
  locale: "fr" as string,
  data: undefined as undefined | null | { id: string; role: string },
  isError: false,
  isLoading: false,
  fetchStatus: "idle",
  isFetching: false,
  refetch: vi.fn(),
}));
vi.mock("wouter", () => ({ Redirect: ({ to }: { to: string }) => <div data-redirect={to} /> }));
vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return { useI18n: () => ({
    locale: fixture.locale, t: (key: keyof typeof DICTIONARIES.fr) => DICTIONARIES[fixture.locale as Locale][key],
  }) };
});
vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
    auth: {
      me: { useQuery: () => fixture },
      login: { useMutation: () => ({}) },
      signup: { useMutation: () => ({}) },
      logout: { useMutation: () => ({}) },
    },
  },
}));

const admin = { id: "test-session", role: "admin" };
let retry: (() => void) | undefined;
function ObserveRetry() { retry = useAuth().retryAdminSession; return null; }
function renderGuard() {
  return renderToStaticMarkup(<AuthProvider>
    <ObserveRetry />
    <AdminSessionGate loading={<p>Waiting for auth</p>} denied={<p>Access denied</p>}>
      <p>Private fixture content</p>
    </AdminSessionGate>
  </AuthProvider>);
}
beforeEach(() => {
  Object.assign(fixture, { locale: "fr", data: undefined, isError: false, isLoading: false, fetchStatus: "idle", isFetching: false });
  fixture.refetch.mockReset();
  retry = undefined;
});

test("an unavailable first check keeps the admin page URL and offers a working session retry", () => {
  fixture.isError = true;
  const blocked = renderGuard();
  expect(blocked).toContain("Impossible de vérifier votre session");
  expect(blocked).toContain("Réessayer");
  expect(blocked).not.toMatch(/data-redirect|Private fixture content/);
  expect(fixture.refetch).not.toHaveBeenCalled();
  retry?.();
  expect(fixture.refetch).toHaveBeenCalledOnce();
  fixture.isFetching = true;
  expect(renderGuard()).toMatch(/<button[^>]+disabled/);
  Object.assign(fixture, { data: admin, isError: false, isFetching: false });
  expect(renderGuard()).toContain("Private fixture content");
});

test("a failed or paused recheck cannot expose cached administrator content", () => {
  fixture.data = admin;
  expect(renderGuard()).toContain("Private fixture content");
  fixture.isError = true;
  expect(renderGuard()).not.toMatch(/data-redirect|Private fixture content/);
  fixture.isError = false;
  fixture.fetchStatus = "paused";
  expect(renderGuard()).not.toMatch(/data-redirect|Private fixture content/);
  fixture.fetchStatus = "idle";
  fixture.data = null;
  expect(renderGuard()).toContain('data-redirect="/giris"');
  expect(renderGuard()).not.toContain("Private fixture content");
});

test("initial loading, confirmed anonymous, denied and authorized paths remain distinct", () => {
  fixture.isLoading = true;
  expect(renderGuard()).toContain("Waiting for auth");
  fixture.isLoading = false;
  fixture.data = null;
  expect(renderGuard()).toContain('data-redirect="/giris"');
  fixture.data = { id: "test-session", role: "user" };
  expect(renderGuard()).toContain("Access denied");
  expect(renderGuard()).not.toContain("Private fixture content");
  fixture.data = admin;
  expect(renderGuard()).toContain("Private fixture content");
});

test("all six locales expose localized retry and an announced error", () => {
  fixture.fetchStatus = "paused";
  for (const locale of LOCALES) {
    fixture.locale = locale;
    const result = renderGuard();
    expect(result).toContain('role="alert"');
    expect(result).toContain("<h1");
    expect(result).toContain("<button");
    expect(result).not.toMatch(/Private fixture content|data-redirect|>undefined</);
  }
});
