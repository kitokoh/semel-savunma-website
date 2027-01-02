import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { AdminDownloads, Installation } from "./AndroidDownloads";

const language = vi.hoisted(() => ({
  locale: "fr",
  settings: {} as Record<string, string>,
  t: (key: string) => key,
}));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => language }));

afterEach(() => { language.settings = {}; language.locale = "fr"; });

const CLIENT_IOS = "https://apps.apple.com/app/semel-client/id6500000000";
const STOCK_IOS = "https://testflight.apple.com/join/AbCdEf123456";

it.each(["fr", "tr", "en", "ar", "ru", "uk"])("keeps both protected downloads and local help in %s", locale => {
  language.locale = locale;
  const html = renderToStaticMarkup(<AdminDownloads />);
  // Deux APK protégés et aucune action iOS : le lien n'est pas approuvé, donc
  // l'écran dit l'indisponibilité au lieu d'offrir un bouton factice.
  expect(html.match(/<a /g)).toHaveLength(2);
  expect(html).toContain('href="/api/admin/mobile/latest.apk" download="semel-stock.apk"');
  expect(html).toContain('href="/api/admin/mobile/client/latest.apk" download="semel-client.apk"');
  expect(html).not.toContain('href="/api/mobile/');
  expect(html).not.toContain("testflight.apple.com");
  expect(html).not.toContain("apps.apple.com");
  const help = renderToStaticMarkup(<Installation />);
  expect(help.match(/<li /g)).toHaveLength(3);
  expect(help).not.toContain("/api/admin/");
});

it("offers a distinct iOS action per application, only when its own link is approved", () => {
  language.locale = "fr";
  language.settings = { "mobile.appStoreUrl": CLIENT_IOS, "mobile.stockAppStoreUrl": STOCK_IOS };
  const html = renderToStaticMarkup(<AdminDownloads />);
  expect(html).toContain('href="' + CLIENT_IOS + '"');
  expect(html).toContain('href="' + STOCK_IOS + '"');
  expect(html.match(/target="_blank"/g)).toHaveLength(2);
  expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(2);
  // Chaque action porte le nom de son application, pour ne pas confondre les deux rôles.
  expect(html).toContain("Semel Stock</span>");
  expect(html).toContain("Semel Client</span>");
  // Les deux APK restent en place à côté des liens iOS.
  expect(html).toContain('href="/api/admin/mobile/latest.apk" download="semel-stock.apk"');
  expect(html).toContain('href="/api/admin/mobile/client/latest.apk" download="semel-client.apk"');
});

it("shows an explicit unavailability for Stock when only the Client link exists, never a reused button", () => {
  language.locale = "fr";
  language.settings = { "mobile.appStoreUrl": CLIENT_IOS };
  const html = renderToStaticMarkup(<AdminDownloads />);
  expect(html.match(/<a /g)).toHaveLength(3); // deux APK + l'App Store du Client
  expect(html.split(CLIENT_IOS).length - 1).toBe(1);
  expect(html).not.toContain(STOCK_IOS);
  expect(html).toContain("Version iOS indisponible : aucun lien approuvé.");
});

it("ignores an unapproved iOS destination and falls back to the unavailability text", () => {
  language.locale = "fr";
  language.settings = {
    "mobile.appStoreUrl": "https://evil.example/app",
    "mobile.stockAppStoreUrl": "http://testflight.apple.com/join/AbCdEf123456",
  };
  const html = renderToStaticMarkup(<AdminDownloads />);
  expect(html).not.toContain("evil.example");
  expect(html).not.toContain("testflight.apple.com");
  expect(html.match(/<a /g)).toHaveLength(2);
  expect(html.match(/indisponible/g)).toHaveLength(2);
});

it.each(["fr", "tr", "en", "ar", "ru", "uk"])("keeps the iOS label in the language of the page in %s", locale => {
  language.locale = locale;
  language.settings = { "mobile.appStoreUrl": CLIENT_IOS };
  const html = renderToStaticMarkup(<AdminDownloads />);
  expect(html).not.toMatch(/undefined/);
  expect(html.split(CLIENT_IOS).length - 1).toBe(1);
});
