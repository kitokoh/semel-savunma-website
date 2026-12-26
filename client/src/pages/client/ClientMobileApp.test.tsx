import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import ClientMobileApp from "./ClientMobileApp";

const model = vi.hoisted(() => ({ locale: "fr" as Locale }));

vi.mock("@/i18n/I18nProvider", () => ({
  localeTagOf: (l: string) => l,
  useI18n: () => ({
    locale: model.locale,
    t: (key: keyof typeof DICTIONARIES.fr) => DICTIONARIES[model.locale][key],
  }),
}));
vi.mock("./ClientDashboard", () => ({
  AccountShell: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/AndroidDownloads", () => ({
  Installation: () => null,
}));

// Le composant interroge l'APK en HEAD au montage ; en rendu statique l'effet
// ne s'exécute pas, l'état initial est donc « checking ».
it.each(LOCALES)("shows the checking state without a download link in %s", (locale) => {
  model.locale = locale;
  const html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).toContain(DICTIONARIES[locale]["acc.mobileChecking"]);
  expect(html).not.toContain('download="semel-client.apk"');
  expect(html).not.toMatch(/undefined/);
});

it("keeps the download link hidden until a valid APK response is confirmed", () => {
  model.locale = "fr";
  const html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).not.toContain("/api/mobile/client/latest.apk");
  expect(html).toContain(DICTIONARIES.fr["acc.mobileTitle"]);
});
