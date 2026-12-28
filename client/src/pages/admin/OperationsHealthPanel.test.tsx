import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { OperationsHealth } from "../../../../server/operations-health";
import OperationsHealthPanel from "./OperationsHealthPanel";
import MonitoringIntegrationsPanel from "./MonitoringIntegrationsPanel";

const fixture = vi.hoisted(() => ({
  locale: "fr",
  query: vi.fn(),
  status: {
    sampledAt: "2026-01-01T00:00:00.000Z",
    database: { checkedAt: "2026-01-01T00:00:00.000Z", status: "migrations_pending", applied: 128, expected: 129 },
    databaseChecks: { completed: 5, notReady: 2, observedMinutes: 60 },
  } as OperationsHealth,
}));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: fixture.locale }) }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
    operationsHealth: { status: { useQuery: fixture.query } },
    sentryMonitoring: { status: { useQuery: () => ({}) } },
    posthogMonitoring: { status: { useQuery: () => ({}) } },
  },
}));

function render(status?: OperationsHealth, failed = false) {
  return renderToStaticMarkup(<OperationsHealthPanel status={status} failed={failed} refresh={() => {}} />);
}

test("shows server responding distinct from DB pending, local count and observation limits", () => {
  fixture.locale = "fr";
  const html = render(fixture.status);
  expect(html).toContain("Répond");
  expect(html).toContain("Migrations en attente");
  expect(html).toContain("128 / 129");
  expect(html).toContain("Contrôles DB non prêts / terminés");
  expect(html).toContain("2 / 5");
  expect(html).toContain("remis à zéro au redémarrage");
  expect(html).toContain("autres incidents API, services externes et autres instances ne sont pas inclus.");
});

test("does not display stale green when refresh fails; unknown is visibly distinct", () => {
  fixture.locale = "fr";
  const stale = render(fixture.status, true);
  expect(stale).toContain("État non confirmé.");
  expect(stale).not.toContain("Migrations en attente");
  expect(stale).not.toContain("Répond");
  const unknown = render({ ...fixture.status, database: { status: "unverified", checkedAt: null } });
  expect(unknown).toContain("Non vérifiée");
  expect(unknown).not.toContain("Disponible");
});

test("six languages render and label the locally scoped panel", () => {
  for (const [locale, title] of Object.entries({
    en: "Local service health", fr: "État local des services", tr: "Yerel hizmet durumu",
    ar: "حالة الخدمات المحلية", ru: "Локальное состояние сервисов", uk: "Локальний стан сервісів",
  })) {
    fixture.locale = locale;
    const html = render(fixture.status);
    expect(html).toContain(title);
    expect(html).not.toContain("undefined");
    expect(html).toContain("aria-labelledby");
  }
});

test("actual Monitoring integrations component uses local endpoint and retains provider panels", () => {
  fixture.locale = "fr";
  fixture.query.mockReturnValue({ data: fixture.status, isFetching: false });
  const html = renderToStaticMarkup(<MonitoringIntegrationsPanel />);
  expect(fixture.query).toHaveBeenCalledWith(undefined, { retry: false, refetchInterval: 60_000, refetchIntervalInBackground: false });
  expect(html).toContain("État local des services");
  expect(html).toContain("Sentry");
  expect(html).toContain("PostHog");
});
