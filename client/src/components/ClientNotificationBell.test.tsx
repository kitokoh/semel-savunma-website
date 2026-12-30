import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { LOCALES, type Locale } from "@/i18n/dictionary";
import { ClientNotificationBell } from "./ClientNotificationBell";

const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  rows: [] as Record<string, unknown>[],
  loading: false,
  error: false,
}));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    clientPush: {
      inbox: { useQuery: () => ({ data: model.rows, isLoading: model.loading, isError: model.error, refetch: vi.fn() }) },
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

const unreadLabels: Record<Locale, { one: string; many: string }> = {
  fr: { one: "non lue", many: "non lues" },
  en: { one: "unread", many: "unread" },
  tr: { one: "okunmamış", many: "okunmamış" },
  ar: { one: "غير مقروءة", many: "غير مقروءة" },
  ru: { one: "непрочитанное", many: "непрочитанных" },
  uk: { one: "непрочитане", many: "непрочитаних" },
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const row = (over: Record<string, unknown> = {}) => ({
  id: "dossier-offer:o1", kind: "offer", title: "Nouvelle offre R2",
  body: "L’offre OFF-R2 est disponible.", createdAt: "2026-12-27T10:00:00Z",
  openedAt: null, productCode: null, dossierId: "d1", dossierReference: "DOS-2026-ABC123",
  ...over,
});

it.each(LOCALES)("shows persistent dossier notifications with unread count and deep-link hint in %s", (locale) => {
  model.locale = locale;
  model.rows = [
    row(),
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

  model.loading = true;
  expect(renderToStaticMarkup(<ClientNotificationBell />)).toContain("Chargement des notifications");
  model.loading = false;

  model.error = true;
  expect(renderToStaticMarkup(<ClientNotificationBell />)).toContain("Impossible de charger les notifications.");
  model.error = false;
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

it.each(LOCALES)("accorde le libellé des non-lues au singulier et au pluriel en %s", (locale) => {
  model.locale = locale;
  const one = unreadLabels[locale].one;
  const many = unreadLabels[locale].many;

  model.rows = [row()];
  const single = renderToStaticMarkup(<ClientNotificationBell />);
  expect(single).toContain(`1 ${one}`);
  // Le libellé du résumé et celui de l'en-tête s'accordent au singulier.
  expect(single).toMatch(new RegExp(`aria-label="[^"]*· 1 ${escape(one)}"`));

  model.rows = [row(), row({ id: "dossier-offer:o2" })];
  const plural = renderToStaticMarkup(<ClientNotificationBell />);
  expect(plural).toContain(`2 ${many}`);
  expect(plural).toMatch(new RegExp(`aria-label="[^"]*· 2 ${escape(many)}"`));
});

it("keeps the unread count honest and exposes the read action to keyboard users", () => {
  model.locale = "fr";
  model.rows = [row(), row({ id: "announcement-2", dossierId: null, dossierReference: null, productCode: "REF-02" })];
  const html = renderToStaticMarkup(<ClientNotificationBell />);
  // Deux non lues : le compteur du résumé et l'en-tête du panneau s'accordent.
  expect(html).toContain("2 non lues");
  // Chaque ligne reste un vrai bouton (focus clavier + Entrée/Espace natifs).
  expect(html.match(/<button type="button"/g)?.length).toBe(2);
  // L'anneau de focus clavier est porté par le bouton de ligne.
  expect(html).toContain("focus-visible:outline-2");
});
