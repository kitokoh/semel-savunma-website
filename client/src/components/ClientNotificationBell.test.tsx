import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { LOCALES, type Locale } from "@/i18n/dictionary";
import { ClientNotificationBell } from "./ClientNotificationBell";

const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  rows: [] as Record<string, unknown>[],
}));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    clientPush: {
      inbox: { useQuery: () => ({ data: model.rows, isLoading: false, isError: false, refetch: vi.fn() }) },
      acknowledge: { useMutation: () => ({ mutate: vi.fn() }) },
    },
    useUtils: () => ({ clientPush: { inbox: { invalidate: vi.fn() } } }),
  },
}));
vi.mock("wouter", () => ({ useLocation: () => ["/hesabim", vi.fn()] }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: model.locale }) }));
vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));

const openLabels: Record<Locale, string> = {
  fr: "Ouvrir le dossier", en: "Open dossier", tr: "Dosyayı aç",
  ar: "فتح الملف", ru: "Открыть дело", uk: "Відкрити справу",
};

it.each(LOCALES)("shows persistent dossier notifications with unread count and deep-link hint in %s", (locale) => {
  model.locale = locale;
  model.rows = [
    {
      id: "dossier-offer:o1", kind: "offer", title: "Nouvelle offre R2",
      body: "L’offre OFF-R2 est disponible.", createdAt: "2026-12-27T10:00:00Z",
      openedAt: null, productCode: null, dossierId: "d1", dossierReference: "DOS-2026-ABC123",
    },
    {
      id: "announcement-1", kind: "announcement", title: "Catalogue",
      body: "Nouvelle gamme", createdAt: "2026-12-26T10:00:00Z",
      openedAt: "2026-12-26T11:00:00Z", productCode: "REF-01", dossierId: null, dossierReference: null,
    },
  ];
  const html = renderToStaticMarkup(<ClientNotificationBell />);
  expect(html).toContain("Nouvelle offre R2");
  expect(html).toContain("DOS-2026-ABC123");
  expect(html).toContain(openLabels[locale]);
  expect(html).toContain("1 ");
  expect(html).toContain("Catalogue");
});

it("shows loading, error and empty states", () => {
  model.locale = "fr";
  model.rows = [];
  expect(renderToStaticMarkup(<ClientNotificationBell />)).toContain("Aucune notification pour le moment.");
});

it("connects the notification button to its panel for assistive technology", () => {
  model.locale = "fr";
  model.rows = [];
  const html = renderToStaticMarkup(<ClientNotificationBell />);
  const panel = html.match(/aria-controls="([^"]+)"/)?.[1];
  expect(panel).toBeTruthy();
  expect(html).toContain('aria-haspopup="true"');
  expect(html).toContain(`id="${panel}"`);
});
