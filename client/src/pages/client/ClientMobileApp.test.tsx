import { readFileSync } from "node:fs";
import path from "node:path";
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

// Réponses locales simulées du scénario #98 : l'écran interroge uniquement
// l'APK Client en HEAD, jamais le paquet Stock réservé à l'administration.
const source = readFileSync(path.resolve(__dirname, "ClientMobileApp.tsx"), "utf-8");

it("probes only the Client APK in HEAD and never the Stock package", () => {
  expect(source).toContain('const APK_URL = "/api/mobile/client/latest.apk";');
  expect(source.match(/fetch\(/g)).toHaveLength(1);
  expect(source).toContain('fetch(APK_URL, { method: "HEAD"');
  // Une seule URL d'APK dans l'écran, celle du paquet Client.
  expect(source.match(/latest\.apk/g)).toHaveLength(1);
  expect(source).not.toMatch(/admin\/mobile|semel-stock|Semel Stock/i);
});

it("keeps the six-language copy free of Stock wording", () => {
  for (const locale of LOCALES) {
    model.locale = locale;
    const html = renderToStaticMarkup(<ClientMobileApp />);
    expect(html).not.toContain("Semel Stock");
    expect(html).not.toMatch(/admin\/mobile|semel-stock/);
  }
  model.locale = "fr";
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

const CLIENT_IOS = "https://apps.apple.com/app/semel-client/id6500000000";
const STOCK_IOS = "https://testflight.apple.com/join/AbCdEf123456";

it("announces iOS unavailability instead of a fake button when no link is approved", () => {
  model.locale = "fr";
  model.settings = {};
  const html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).not.toContain("apps.apple.com");
  expect(html).not.toContain("testflight.apple.com");
  expect(html).toContain("Version iOS indisponible : aucun lien approuvé.");
  expect(html).not.toContain("Télécharger sur l’App Store");
});

it("labels a TestFlight destination as such and an App Store one as the store", () => {
  model.locale = "fr";
  model.settings = { "mobile.appStoreUrl": CLIENT_IOS };
  let html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).toContain("Télécharger sur l’App Store");
  expect(html).not.toContain("Rejoindre TestFlight");
  model.settings = { "mobile.appStoreUrl": STOCK_IOS };
  html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).toContain("Rejoindre TestFlight");
  expect(html).not.toContain("Télécharger sur l’App Store");
  model.settings = {};
});

it("never shows the Stock iOS link to the Client role", () => {
  model.locale = "fr";
  model.settings = { "mobile.stockAppStoreUrl": STOCK_IOS };
  const html = renderToStaticMarkup(<ClientMobileApp />);
  expect(html).not.toContain(STOCK_IOS);
  expect(html).not.toContain("testflight.apple.com");
  expect(html).toContain("Version iOS indisponible : aucun lien approuvé.");
  model.settings = {};
});

it("keeps the iOS action in the six languages and never falls back to undefined", () => {
  for (const locale of LOCALES) {
    model.locale = locale;
    model.settings = { "mobile.appStoreUrl": CLIENT_IOS };
    const html = renderToStaticMarkup(<ClientMobileApp />);
    expect(html).toContain(CLIENT_IOS);
    expect(html).not.toMatch(/undefined/);
    model.settings = {};
    const unavailable = renderToStaticMarkup(<ClientMobileApp />);
    expect(unavailable).not.toMatch(/undefined/);
    expect(unavailable).toContain("iOS");
  }
  model.locale = "fr";
});
