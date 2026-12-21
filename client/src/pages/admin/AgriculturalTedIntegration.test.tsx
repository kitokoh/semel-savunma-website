import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { AgriculturalTedIntegrationView as View, agriculturalTedTabLabel } from "./AgriculturalTedIntegration";

const baseline = {
  locale: "fr", configuration: { state: "off", enabled: false, canManage: true, nextRunAt: null, lastRun: null },
  activity: [], refresh: vi.fn(), changeEnabled: vi.fn(),
} as const;
const startedAt = Date.UTC(2026, 11, 21, 2);
const run = { day: "2026-12-21", status: "found" as const, count: 1, startedAt, finishedAt: startedAt + 1000, failureCode: null };
const pub = "20022754-2026";
const good = { publicationNumber: pub, deadline: "2026-12-30", officialNoticeUrl: `https://ted.europa.eu/fr/notice/${pub}/html` };

test("all locales have a distinct tab label and retain the same fixed pilot scope", () => {
  const translations = LOCALES.map((locale) => {
    const html = renderToStaticMarkup(<View {...baseline} locale={locale} />);
    expect(html).toContain(agriculturalTedTabLabel(locale));
    expect(html).toContain("INRAE");
    expect(html).toContain("Teagasc");
    expect(html).toMatch(/05(?::00|\.00| h 00)/);
    expect(html).not.toContain("06:00 UTC");
    return agriculturalTedTabLabel(locale);
  });
  expect(new Set(translations).size).toBe(6);
});

test("source status is fail-closed; only an eligible administrator can turn it on", () => {
  expect(renderToStaticMarkup(<View {...baseline} />)).toContain("Activer la veille TED");
  const blocked = renderToStaticMarkup(<View {...baseline} configuration={{ ...baseline.configuration, state: "blocked" }} />);
  expect(blocked).toContain("Non prête");
  expect(blocked).not.toContain("Activer la veille TED");
  const restricted = renderToStaticMarkup(<View {...baseline} configuration={{ ...baseline.configuration, canManage: false }} />);
  expect(restricted).toContain("Seul le super-administrateur");
  expect(restricted).not.toContain("Activer la veille TED");
  expect(renderToStaticMarkup(<View {...baseline} statusError />)).not.toContain("Activer la veille TED");
});

test("zero, failed and pending outcomes cannot be confused; stale notices never display after failure", () => {
  const config = { ...baseline.configuration, enabled: true, state: "ready" as const, nextRunAt: startedAt + 86400000 };
  const failed = { ...run, status: "failed" as const, count: 0 };
  const zero = { ...run, status: "empty" as const, count: 0 };
  const no = renderToStaticMarkup(<View {...baseline} configuration={{ ...config, lastRun: zero }} activity={[zero]} />);
  const bad = renderToStaticMarkup(<View {...baseline} configuration={{ ...config, lastRun: failed }} activity={[failed]} notices={[good]} />);
  expect(no).toContain("Contrôle terminé : aucun avis retenu");
  expect(bad).toContain("Échec du contrôle ; résultats inconnus.");
  expect(bad).not.toContain("Contrôle terminé : aucun avis retenu");
  expect(bad).not.toContain(good.officialNoticeUrl);
  expect(bad).toContain("Prochain contrôle");
  expect(bad).toContain("heure d’Istanbul");
  expect(bad).toContain("05:00");
  expect(bad).toContain("2026-12-21T02:00:00.000Z");
  expect(bad).not.toContain("02:00 UTC");
  const initial = renderToStaticMarkup(<View {...baseline} statusLoading historyLoading noticesLoading />);
  expect(initial).toContain("Chargement du statut");
});

test("retained notice links match the fixed TED adapter and manual references cannot become notice links", () => {
  const notices = [
    good,
    { ...good, publicationNumber: "1234-2026", officialNoticeUrl: "https://example.invalid/fr/notice/1234-2026/html" },
    { ...good, publicationNumber: "123-2026", officialNoticeUrl: "https://ted.europa.eu/fr/notice/123-2026/html?next=example.invalid" },
  ];
  const html = renderToStaticMarkup(<View {...baseline} configuration={{ ...baseline.configuration, enabled: true, state: "ready", lastRun: run }} activity={[run]} notices={notices} />);
  expect(html).toContain(good.officialNoticeUrl);
  expect(html).toContain("Consultation manuelle · non connectée");
  expect(html).toContain("/admin/prospection-agricole#agricultural-tenders-title");
  expect(html).not.toContain("example.invalid");
});
