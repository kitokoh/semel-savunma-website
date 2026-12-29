import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import ClientMobileApp from "./ClientMobileApp";

const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  settings: {} as Record<string, string>,
}));

vi.mock("@/i18n/I18nProvider", () => ({
  localeTagOf: (l: string) => l,
  useI18n: () => ({
    locale: model.locale,
    settings: model.settings,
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
  model.settings = {};
  const html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).not.toContain("/api/mobile/client/latest.apk");
  expect(html).toContain(DICTIONARIES.fr["acc.mobileTitle"]);
  expect(html).toContain(DICTIONARIES.fr["acc.mobileAndroid"]);
});

it("offers only the store links configured by the admin, even before the APK check finishes", () => {
  model.locale = "fr";
  model.settings = {
    "mobile.playStoreUrl": "https://play.google.com/store/apps/details?id=com.semelsavunma.client",
    "mobile.appStoreUrl": "https://apps.apple.com/app/semel-savunma/id6500000000",
  };
  const html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).toContain('href="https://play.google.com/store/apps/details?id=com.semelsavunma.client"');
  expect(html).toContain(DICTIONARIES.fr["acc.mobilePlayStore"]);
  expect(html).toContain('href="https://apps.apple.com/app/semel-savunma/id6500000000"');
  expect(html).toContain(DICTIONARIES.fr["acc.mobileAppStore"]);
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).not.toContain(DICTIONARIES.fr["acc.mobileAndroid"]);
});

it("ignores an unsafe store setting and hides the corresponding button", () => {
  model.locale = "fr";
  model.settings = {
    "mobile.playStoreUrl": "javascript:alert(1)",
    "mobile.appStoreUrl": "https://itunes.apple.com/app/id6500000000",
  };
  const html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).not.toContain("javascript:");
  expect(html).not.toContain(DICTIONARIES.fr["acc.mobilePlayStore"]);
  expect(html).toContain('href="https://itunes.apple.com/app/id6500000000"');
  model.settings = {};
});
