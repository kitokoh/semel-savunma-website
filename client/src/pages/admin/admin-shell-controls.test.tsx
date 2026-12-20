import { renderToStaticMarkup } from "react-dom/server";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DICTIONARIES, LOCALES } from "@/i18n/dictionary";
import { cookieConsentPresentation, openCookiePreferences } from "@/components/CookieConsent";
import AdminAccountMenu, { dismissAccountOnEscape } from "./AdminAccountMenu";
import { AdminShell, adminDrawerTabTarget } from "./AdminDashboard";

const mock = vi.hoisted(() => ({
  locale: "fr",
  location: "/admin/mailbox",
  logout: vi.fn(),
  setLocale: vi.fn(),
}));
vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES, LOCALE_META } = await import("@/i18n/dictionary");
  return { useI18n: () => {
    const locale = mock.locale as keyof typeof DICTIONARIES;
    const dictionary = DICTIONARIES[locale] as Record<string, string>;
    return { locale, dir: LOCALE_META[locale].dir, setLocale: mock.setLocale, t: (key: string) => dictionary[key] ?? key };
  }};
});
vi.mock("wouter", () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}/>,
  useLocation: () => [mock.location, vi.fn()],
}));
vi.mock("@/_core/useAuth", () => ({
  useAuth: () => ({ user: { id: "fixture", name: "Fixture office", email: "office@example.test", role: "admin" }, logout: mock.logout }),
}));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ invalidate: vi.fn() }),
    activity: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
  },
}));
vi.mock("@/components/SiteHeader", () => ({ Brand: () => <span>SEMEL</span> }));
vi.mock("./AdminMailboxAlerts", () => ({ default: () => <button aria-label="Notifications Mailbox"/> }));

afterEach(() => {
  mock.locale = "fr";
  vi.unstubAllGlobals();
});

test("the sticky admin row contains one page heading, activity and the Mailbox bell", () => {
  const html = renderToStaticMarkup(<AdminShell>
    <button type="button">Existing page control</button>
  </AdminShell>);
  expect(html.match(/<header\b/g)).toHaveLength(1);
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? "";
  expect(header).toContain("sticky top-0");
  expect(header).toContain(DICTIONARIES.fr["adm.mailbox"]);
  expect(header).toContain('aria-label="Notifications Mailbox"');
  expect(header).toContain('aria-label="Activité récente"');
  expect(header).not.toContain(DICTIONARIES.fr["nav.logout"]);
  expect(html.indexOf("Existing page control")).toBeGreaterThan(html.indexOf("</header>"));
  expect(html.match(/aria-label="Activité récente"/g)).toHaveLength(1);
  expect(html).toContain("Options du compte : Fixture office");
});

test("account disclosure exposes localized cookie, language and logout controls in all six languages", () => {
  for (const locale of LOCALES) {
    mock.locale = locale;
    const dictionary = DICTIONARIES[locale];
    const html = renderToStaticMarkup(<AdminAccountMenu
      user={{ name: "Fixture office", role: "admin" }} onLogout={mock.logout} onCookies={vi.fn()}/>);
    const controls = html.match(/aria-controls="([^"]+)"/)?.[1];
    expect(controls).toBeTruthy();
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-label="');
    expect(html).toContain('id="' + controls + '" role="group"');
    expect(html).toMatch(/role="group"[^>]+hidden=""/);
    expect(html).toContain(dictionary["footer.cookies"]);
    expect(html).toContain(dictionary["lang.label"]);
    expect(html).toContain(dictionary["nav.logout"]);
    expect(html.match(/<option\b/g)).toHaveLength(6);
  }
});

test("Escape dismisses an open profile without cascading to the drawer", () => {
  const event = { key: "Escape", preventDefault: vi.fn(), stopPropagation: vi.fn() };
  const focusTrigger = vi.fn();
  dismissAccountOnEscape(event, false, focusTrigger);
  dismissAccountOnEscape({ ...event, key: "Tab" }, true, focusTrigger);
  expect(focusTrigger).not.toHaveBeenCalled();
  dismissAccountOnEscape(event, true, focusTrigger);
  expect(event.preventDefault).toHaveBeenCalledOnce();
  expect(event.stopPropagation).toHaveBeenCalledOnce();
  expect(focusTrigger).toHaveBeenCalledOnce();
});

test("drawer Tab and Shift+Tab wrap only at the ends and recover focus from outside", () => {
  expect(adminDrawerTabTarget(0, -1, false)).toBeUndefined();
  expect(adminDrawerTabTarget(5, 0, false)).toBeUndefined();
  expect(adminDrawerTabTarget(5, 2, true)).toBeUndefined();
  expect(adminDrawerTabTarget(5, 4, false)).toBe(0);
  expect(adminDrawerTabTarget(5, 0, true)).toBe(4);
  expect(adminDrawerTabTarget(5, -1, false)).toBe(0);
  expect(adminDrawerTabTarget(5, -1, true)).toBe(4);
});

test("profile supplies a return-focus target and never suppresses the consent notice", () => {
  const fakeButton = { focus: vi.fn() } as unknown as HTMLElement;
  const dispatchEvent = vi.fn();
  vi.stubGlobal("window", { dispatchEvent });
  openCookiePreferences(fakeButton);
  const event = dispatchEvent.mock.calls[0]?.[0] as CustomEvent<HTMLElement>;
  expect(event.type).toBe("semel:cookie-preferences");
  expect(event.detail).toBe(fakeButton);
  expect(cookieConsentPresentation(false, false, false)).toBe("hidden");
  expect(cookieConsentPresentation(false, true, false)).toBe("hidden");
  expect(cookieConsentPresentation(false, true, true)).toBe("shortcut");
  expect(cookieConsentPresentation(true, false, false)).toBe("notice");
  expect(cookieConsentPresentation(true, true, false)).toBe("notice");
  expect(cookieConsentPresentation(true, true, true)).toBe("notice");
});
