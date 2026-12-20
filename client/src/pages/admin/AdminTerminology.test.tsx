import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { LOCALES, LOCALE_META } from "@/i18n/dictionary";
import AdminTerminology, { LanguageDetails } from "./AdminTerminology";
import { explorationCopy } from "./admin-terminology-labels";

vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: "fr" }) }));
vi.mock("./AdminDashboard", () => ({ AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));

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
