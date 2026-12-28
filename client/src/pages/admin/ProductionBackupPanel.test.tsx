import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import ProductionBackupPanel from "./ProductionBackupPanel";

const fixtures = vi.hoisted(() => ({
  locale: "fr",
  state: "failed",
  lastReportedSuccessAt: new Date("2026-12-27T12:00:00Z") as Date | null,
  mutate: vi.fn(),
}));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: fixtures.locale }) }));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ integrations: { productionBackupStatus: { invalidate: vi.fn() } } }),
    integrations: {
      productionBackupStatus: { useQuery: () => ({ data: {
        enabled: true, ready: false, canManage: false, checkedAt: null, activity: [],
        executionHealth: { scope: "reported_activity_only", state: fixtures.state, lastReportedSuccessAt: fixtures.lastReportedSuccessAt },
      } }) },
      setProductionBackupEnabled: { useMutation: () => ({ mutate: fixtures.mutate, isPending: false }) },
    },
  },
}));
afterEach(() => {
  fixtures.locale = "fr";
  fixtures.state = "failed";
  fixtures.lastReportedSuccessAt = new Date("2026-12-27T12:00:00Z");
  expect(fixtures.mutate).not.toHaveBeenCalled();
});
test("real backup admin panel warns about failed execution and never claims a restore", () => {
  const html = renderToStaticMarkup(<ProductionBackupPanel />);
  expect(html).toMatch(/role="alert"[^>]*>Alerte : dernière sauvegarde en échec/);
  expect(html).toContain("Dernière sauvegarde déclarée terminée");
  expect(html).toContain("pas d’une restauration vérifiée");
  expect(html).toContain("Seul le super-administrateur");
  expect(html).not.toContain("Activer les sauvegardes");
});
test("English stale status warns even when the old date is visible", () => {
  fixtures.locale = "en";
  fixtures.state = "stale";
  expect(renderToStaticMarkup(<ProductionBackupPanel />)).toMatch(/role="alert"[^>]*>Alert: no success for at least 36 hours/);
});
test("Turkish recent is a report of success, not a restore assertion", () => {
  fixtures.locale = "tr";
  fixtures.state = "recent";
  const html = renderToStaticMarkup(<ProductionBackupPanel />);
  expect(html).toContain("36 saatten kısa süre önce");
  expect(html).toContain("doğrulanmış bir geri yükleme değildir");
  expect(html).not.toContain('role="alert"');
});
test("no historical success stays explicit", () => {
  fixtures.lastReportedSuccessAt = null;
  fixtures.state = "missing";
  expect(renderToStaticMarkup(<ProductionBackupPanel />)).toContain("Aucun succès de sauvegarde déclaré");
});
