import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { I18nProvider, useI18n } from "./I18nProvider";
import { DICTIONARIES } from "./dictionary";

afterEach(() => vi.unstubAllGlobals());

const keys = ["auth.loginTitle", "auth.email", "auth.password", "auth.login",
  "auth.forgotTitle", "profile.info", "profile.name", "profile.save", "profile.title",
  "adm.users", "adm.settings", "adm.loading", "footer.cookies", "lang.label"] as const;

function NeutralShell() {
  const { locale, t, dir } = useI18n();
  return <div lang={locale} dir={dir}>{keys.map(key => <span key={key}>{t(key)}</span>)}</div>;
}

test("explicit Ukrainian choice wins over French CMS fallback on neutral shell keys", () => {
  vi.stubGlobal("window", { location: { pathname: "/uk" }, localStorage: { getItem: () => "fr" } });
  const html = renderToStaticMarkup(<I18nProvider content={{ fr: { "auth.email": "French fallback" } }}>
    <NeutralShell />
  </I18nProvider>);
  expect(html).toContain('lang="uk" dir="ltr"');
  for (const key of keys) expect(html).toContain(DICTIONARIES.uk[key]);
  expect(html).not.toContain("French fallback");
});

test("saved Ukrainian locale wins over unsupported browser locale when URL is not prefixed", () => {
  vi.stubGlobal("window", { location: { pathname: "/admin" }, localStorage: { getItem: () => "uk" } });
  const html = renderToStaticMarkup(<I18nProvider><NeutralShell /></I18nProvider>);
  expect(html).toContain('lang="uk"');
  expect(html).toContain("Налаштування");
});

test("Ukrainian locale resolves date and decimal formatting for neutral example values", () => {
  const date = new Intl.DateTimeFormat("uk", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" });
  expect(date.format(new Date("2026-12-26T12:00:00Z"))).toContain("грудня");
  const parts = new Intl.NumberFormat("uk", { style: "currency", currency: "UAH" }).formatToParts(1234.5);
  expect(parts.some(part => part.type === "decimal" && part.value === ",")).toBe(true);
  expect(parts.some(part => part.type === "currency" && part.value === "₴")).toBe(true);
});
