import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DICTIONARIES, LOCALES, LOCALE_META } from "@/i18n/dictionary";
import AdminTerminology, { LanguageDetails } from "./AdminTerminology";
import { explorationCopy } from "./admin-terminology-labels";

const localeFixture = vi.hoisted(() => ({ locale: "fr" }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: localeFixture.locale }) }));
vi.mock("./AdminDashboard", () => ({ AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
const labelFixture = vi.hoisted(() => ({
  query: { data: { canEdit: false, revision: null, overrides: {} } as undefined | {
    canEdit: boolean; revision: string | null; overrides: Record<string, string>;
  }, isError: false, refetch: vi.fn() },
  save: vi.fn(),
  restore: vi.fn(),
}));
vi.mock("@/_core/trpc", () => ({ trpc: {
  useUtils: () => ({ client: { adminInterfaceLabels: { save: { mutate: labelFixture.save }, restore: { mutate: labelFixture.restore } } } }),
  adminInterfaceLabels: { labels: { useQuery: () => labelFixture.query } },
} }));
afterEach(() => {
  localeFixture.locale = "fr";
  labelFixture.query = { data: { canEdit: false, revision: null, overrides: {} }, isError: false, refetch: vi.fn() };
});


test("the page names the scope and states who may read and edit", () => {
  const html = renderToStaticMarkup(<AdminTerminology />);
  expect(html).toContain("Terminologie de l’interface et couverture des langues");
  expect(html).toContain("Tous les administrateurs peuvent consulter");
  expect(html).toContain("cinq libellés autorisés");
});

test("six native language disclosures expose named controls and preserve privacy scope", () => {
  const html = renderToStaticMarkup(<AdminTerminology />);
  expect(html.match(/aria-expanded="false"/g)).toHaveLength(6);
  expect(html.match(/role="region"/g)).toHaveLength(6);
  for (const language of LOCALES) {
    const id = "terminology-language-" + language;
    expect(html).toContain(LOCALE_META[language].label);
    expect(html).toContain(`aria-controls="${id}-details"`);
    expect(html).toContain(`id="${id}-details" aria-labelledby="${id}-toggle"`);
  }
  expect(html).not.toContain('type="search"');
  expect(html).toContain("lecture seule");
});

test("each expanded panel renders a search, reversible filters, result count and at most twelve initial rows", () => {
  for (const interfaceLocale of LOCALES) {
    const html = renderToStaticMarkup(<LanguageDetails language="ar" interfaceLocale={interfaceLocale} />);
    expect(html).toContain(explorationCopy[interfaceLocale].search);
    expect(html).toContain('type="search"');
    expect(html).toContain('dir="auto"');
    expect(html).toContain(explorationCopy[interfaceLocale].filter);
    expect(html).toContain('value="missing"');
    expect(html).toContain('role="status"');
    expect(html).toContain('lang="ar" dir="rtl"');
    expect(html).toContain('lang="tr" dir="ltr"');
    expect(html.match(/<code dir="ltr"/g)).toHaveLength(12);
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain(explorationCopy[interfaceLocale].next);
  }
});


test("page offers the editor where expected but does not render write actions to ordinary admins", () => {
  const html = renderToStaticMarkup(<AdminTerminology />);
  expect(html).toContain("Libellés personnalisables");
  expect(html).toContain("Seul le super-administrateur peut modifier");
  expect(html).toContain("Aucun libellé personnalisé dans cette langue.");
  expect(html).not.toContain("Nouvelle valeur");
  expect(html).not.toContain('type="submit"');
  expect(labelFixture.save).not.toHaveBeenCalled();
});

test("super-admin sees real original, pinned custom marker, draft preview and single-key restore", () => {
  labelFixture.query.data = {
    canEdit: true, revision: "61d32b75-f574-41a4-8d4c-43566b7c8977",
    overrides: { "adm.navContent": "Contenu interne" },
  };
  const html = renderToStaticMarkup(<AdminTerminology />);
  expect(html).toContain("Contenu du site");
  expect(html).toContain("Contenu interne");
  expect(html).toContain("Personnalisé");
  expect(html).toContain("Aperçu avant enregistrement");
  expect(html).toContain("Rétablir l’original");
  expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  expect(labelFixture.save).not.toHaveBeenCalled();
  expect(labelFixture.restore).not.toHaveBeenCalled();
});

test("missing database results never present an editable or successful state", () => {
  labelFixture.query.data = undefined;
  labelFixture.query.isError = true;
  const html = renderToStaticMarkup(<AdminTerminology />);
  expect(html).toContain("Impossible de charger les libellés.");
  expect(html).toContain("Recharger les libellés");
  expect(html).not.toContain("Libellé enregistré");
  expect(html).not.toContain('type="submit"');
});

test("Terminology links to separate editable and searchable regions with focus targets", () => {
  const html = renderToStaticMarkup(<AdminTerminology />);
  const editorId = "admin-terminology-editor";
  const glossaryId = "admin-terminology-glossary";
  expect(html).toContain('href="#' + editorId + '"');
  expect(html).toContain('href="#' + glossaryId + '"');
  expect(html).toContain('<section id="' + editorId + '" tabindex="-1"');
  expect(html).toContain('<section id="' + glossaryId + '" tabindex="-1"');
  expect(html.indexOf('href="#' + editorId + '"')).toBeLessThan(html.indexOf('<section id="' + editorId + '"'));
  expect(html).toContain("Seul le super-administrateur peut modifier");
  expect(labelFixture.save).not.toHaveBeenCalled();
});

 test("interface terminology heading and request-access explanation render in every language", () => {
  for (const locale of LOCALES) {
    localeFixture.locale = locale;
    const html = renderToStaticMarkup(<AdminTerminology />);
    expect(html).toContain(DICTIONARIES[locale]["adm.qualityTitle"]);
    expect(html).toContain(DICTIONARIES[locale]["adm.qualitySub"]);
    expect(html).not.toContain('type="submit"');
    expect(html).toContain('id="terminology-title"');
  }
  expect(DICTIONARIES.uk["adm.qualityTitle"]).toBe("Термінологія та мови інтерфейсу");
  expect(DICTIONARIES.uk["adm.quality"]).toBe("Термінологія інтерфейсу");
  expect(labelFixture.save).not.toHaveBeenCalled();
});
