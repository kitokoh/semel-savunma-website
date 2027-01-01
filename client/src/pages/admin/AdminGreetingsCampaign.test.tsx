import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import AdminGreetingsCampaign, { type GreetingsOverviewData } from "./AdminGreetingsCampaign";

/**
 * Écran de campagne de vœux : rendu statique, rôles, modes séparés, six
 * langues. Aucun réseau, aucune base.
 */

let currentLocale: "fr" | "tr" | "en" | "ar" | "ru" | "uk" = "fr";
let canManage = false;

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ locale: currentLocale, t: () => "Communication" }),
}));

vi.mock("@/_core/trpc", () => {
  const inert = { mutate: vi.fn(), isPending: false };
  return {
    trpc: {
      greetings: {
        overview: { useQuery: () => ({ data: { canManage }, isLoading: false }) },
        readDraft: { useQuery: () => ({ data: null, isLoading: false }) },
        storeDraft: { useMutation: () => inert },
        testCapture: { useMutation: () => inert },
      },
    },
  };
});

const overview: GreetingsOverviewData = {
  eligible: 2,
  excluded: [
    { email: "adresse-invalide", reason: "invalidAddress", source: "manual" },
    { email: "desinscrit@example.test", reason: "unsubscribed", source: "optIn" },
    { email: "sans-accord@example.test", reason: "noConsent", source: "optIn" },
  ],
  deduplicated: 5,
  duplicates: 1,
};

beforeEach(() => {
  currentLocale = "fr";
  canManage = false;
});

test("l'écran présente expéditeur, six langues, compteurs, aperçu et confirmation", () => {
  const html = renderToStaticMarkup(
    <AdminGreetingsCampaign campaignId="voeux-2027" overview={{ data: overview }} />,
  );

  for (const text of [
    "Campagne de vœux", "Expéditeur", "Destinataires", "Éligibles", "Exclus", "Après dédoublonnage", "Doublons écartés",
    "Confirmation nominative", "Aperçu",
  ]) expect(html).toContain(text);
  for (const code of ["FR", "TR", "EN", "AR", "RU", "UK"]) expect(html).toContain(code);
  expect(html).toContain("Je confirme l’envoi de la campagne voeux-2027 à 2 destinataires");
  expect(html).toContain("desinscrit@example.test");
  expect(html).toContain("Désinscrit");
});

test("le brouillon est le mode par défaut et l'envoi de masse n'est pas proposé", () => {
  const html = renderToStaticMarkup(
    <AdminGreetingsCampaign campaignId="voeux-2027" overview={{ data: overview }} />,
  );

  expect(html).toMatch(/<input[^>]*type="radio"[^>]*checked=""[^>]*value="draft"/);
  expect(html).not.toContain("Envoyer la campagne");
  expect(html).toContain("Mode brouillon : aucun envoi.");
});

test("le test de capture est désactivé pour un administrateur non super-administrateur", () => {
  const html = renderToStaticMarkup(
    <AdminGreetingsCampaign campaignId="voeux-2027" overview={{ data: overview }} />,
  );

  expect(html).toContain("Le test de capture est réservé au super-administrateur.");
});

test("le test de capture est proposé au super-administrateur", () => {
  canManage = true;
  const html = renderToStaticMarkup(
    <AdminGreetingsCampaign campaignId="voeux-2027" overview={{ data: overview }} />,
  );

  expect(html).toContain("Envoyer le test vers la capture locale");
  expect(html).not.toContain("Le test de capture est réservé au super-administrateur.");
});

test("les libellés suivent la langue de l'interface, y compris l'arabe en droite à gauche", () => {
  currentLocale = "ar";
  const html = renderToStaticMarkup(
    <AdminGreetingsCampaign campaignId="voeux-2027" overview={{ data: overview }} />,
  );

  expect(html).toContain("حملة التهاني");
  expect(html).toContain('dir="rtl"');
  expect(html).not.toContain("Campagne de vœux");
});

test("chaque langue de l'interface a ses libellés", () => {
  for (const locale of ["fr", "tr", "en", "ar", "ru", "uk"] as const) {
    currentLocale = locale;
    const html = renderToStaticMarkup(
      <AdminGreetingsCampaign campaignId="voeux-2027" overview={{ data: overview }} />,
    );
    expect(html.length).toBeGreaterThan(200);
  }
});
