import { renderToStaticMarkup } from "react-dom/server";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DICTIONARIES, LOCALES } from "@/i18n/dictionary";
import { cookieConsentPresentation, openCookiePreferences } from "@/components/CookieConsent";
import AdminAccountMenu, { copyOwnEmail, dismissAccountOnEscape } from "./AdminAccountMenu";
import { ADMIN_LEGACY_REDIRECTS, AdminNav, AdminShell, adminDrawerTabTarget, adminLegacyRedirect, isAdminNavSelection } from "./AdminDashboard";

const mock = vi.hoisted(() => ({
  locale: "fr",
  labels: {} as Record<string, string>,
  labelsQuery: vi.fn(),
  location: "/admin/communication",
  role: "admin",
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
  useAuth: () => ({ user: { id: "fixture", name: "Fixture office", email: "office@example.test", role: mock.role }, logout: mock.logout }),
}));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ invalidate: vi.fn() }),
    adminInterfaceLabels: { labels: { useQuery: (input: unknown, options: unknown) => {
      mock.labelsQuery(input, options);
      return { data: { overrides: mock.labels } };
    } } },
    activity: { useQuery: () => ({ data: [], isLoading: false, isError: false }) },
  },
}));
vi.mock("@/components/SiteHeader", () => ({ Brand: () => <span>SEMEL</span> }));
vi.mock("./AdminMailboxAlerts", () => ({ default: () => <button aria-label="Notifications Mailbox"/> }));
vi.mock("./AdminDefenseTedAlerts", () => ({ default: () => <button aria-label="Alertes TED défense"/> }));

afterEach(() => {
  mock.locale = "fr";
  mock.location = "/admin/communication";
  mock.role = "admin";
  mock.labels = {};
  mock.labelsQuery.mockClear();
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
  expect(header).toContain(DICTIONARIES.fr["adm.communicationCenter"]);
  expect(header).toContain('aria-label="Notifications Mailbox"');
  expect(header).toContain('aria-label="Activité récente"');
  expect(header).not.toContain(DICTIONARIES.fr["nav.logout"]);
  expect(html.indexOf("Existing page control")).toBeGreaterThan(html.indexOf("</header>"));
  expect(html.match(/aria-label="Activité récente"/g)).toHaveLength(1);
  expect(html).toContain("Options du compte : Fixture office");
});

test("the localized skip link is before navigation and targets a focusable named section on each page", () => {
  for (const locale of LOCALES) {
    mock.locale = locale;
    for (const location of ["/admin/communication", "/admin/integrations"]) {
      mock.location = location;
      const html = renderToStaticMarkup(<AdminShell><button>Page control</button></AdminShell>);
      const firstLink = html.match(/<a href="#([^"]+)"[^>]*>([^<]+)<\/a>/);
      const headingId = html.match(/<h1 id="([^"]+)"/)?.[1];
      expect(firstLink?.[1]).toBeTruthy();
      expect(firstLink?.[2]).toBeTruthy();
      if (locale === "fr") expect(firstLink?.[2]).toBe("Aller au contenu principal");
      if (locale === "ar") expect(firstLink?.[2]).toBe("انتقل إلى المحتوى الرئيسي");
      expect(firstLink?.index).toBeLessThan(html.indexOf("<nav"));
      expect(headingId).toBeTruthy();
      expect(html).toContain(`<section id="${firstLink?.[1]}" tabindex="-1" aria-labelledby="${headingId}"`);
      expect(html.indexOf("Page control")).toBeGreaterThan(html.indexOf(`<section id="${firstLink?.[1]}"`));
    }
  }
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

test("the optional account action displays and copies only the signed-in address", async () => {
  const choices = new Set<string>();
  for (const locale of LOCALES) {
    mock.locale = locale;
    const html = renderToStaticMarkup(<AdminAccountMenu
      user={{ name: "Fixture office", email: "owner@example.test", role: "admin" }}
      onLogout={mock.logout} onCookies={vi.fn()} onSecurity={vi.fn()} />);
    const address = html.indexOf("owner@example.test");
    const status = html.indexOf('role="status"');
    const action = html.slice(address, status).match(/<span[^>]*>([^<]+)<\/span>/)?.[1];
    expect(address).toBeGreaterThan(-1);
    expect(action).toBeTruthy();
    expect(html).toContain(DICTIONARIES[locale]["profile.change"]);
    choices.add(action!);
  }
  expect(choices.size).toBe(LOCALES.length);

  const noAddress = renderToStaticMarkup(<AdminAccountMenu user={{ name: "Fixture office" }}
    onLogout={mock.logout} onCookies={vi.fn()} />);
  expect(noAddress).not.toContain('role="status"');

  const writeText = vi.fn(async () => {});
  await expect(copyOwnEmail("", { writeText })).resolves.toBe(false);
  expect(writeText).not.toHaveBeenCalled();
  await expect(copyOwnEmail("owner@example.test", { writeText })).resolves.toBe(true);
  expect(writeText).toHaveBeenCalledExactlyOnceWith("owner@example.test");
  writeText.mockRejectedValueOnce(new Error("synthetic denied"));
  await expect(copyOwnEmail("owner@example.test", { writeText })).resolves.toBe(false);
  await expect(copyOwnEmail("owner@example.test", undefined)).resolves.toBe(false);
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


const menuGroups = [
  ["adm.navCommunication", "/admin/communication"],
  ["adm.navMain", "/admin/siparisler", "/admin/commandes-clients", "/admin/parcours-commercial", "/admin/talepler"],
  ["adm.navProspecting", "/admin/prospection", "/admin/prospection-pieces-detachees"],
  ["adm.navCatalog", "/admin/urunler", "/admin/categories", "/admin/prix"],
  ["adm.navContent", "/admin/pages", "/admin/contenu", "/admin/blog", "/admin/medias", "/admin/terminoloji"],
  ["adm.navAdministration", "/admin/reglages", "/admin/integrations", "/admin/kullanicilar", "/admin/analiz", "/admin/denetim", "/admin/historique"],
] as const;
const defaultOpen = new Set<string>();
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]);

test("the same compact menu uses logical navigation in every language; Prospection stays separate and visible", () => {
  mock.location = "/admin";
  for (const locale of LOCALES) {
    mock.locale = locale;
    const dictionary = DICTIONARIES[locale];
    const html = renderToStaticMarkup(<AdminNav />);
    expect(hrefs(html)).toEqual(["/admin", ...menuGroups.filter(([, ...routes]) => routes.length === 1).flatMap(([, ...routes]) => routes)]);
    expect(hrefs(html)).not.toContain("/admin/demandes-entrantes");
    expect(hrefs(html)).not.toContain("/admin/kkairis");
    const sections = html.match(/<section[\s\S]+?<\/section>/g) ?? [];
    expect(sections).toHaveLength(menuGroups.length);
    for (const [i, [label, ...routes]] of menuGroups.entries()) {
      const section = sections[i] ?? "";
      const headingId = section.match(/aria-labelledby="([^"]+)"/)?.[1];
      expect(headingId).toBeTruthy();
      expect(section).toContain('id="' + headingId + '"');
      expect(section).toContain(dictionary[label]);
      const alwaysVisible = routes.length === 1 || defaultOpen.has(label);
      expect(hrefs(section)).toEqual(alwaysVisible ? routes : []);
      if (routes.length > 1) {
        const controlled = section.match(/aria-controls="([^"]+)"/)?.[1];
        expect(controlled).toBeTruthy();
        expect(section).toContain('id="' + controlled + '"');
        expect(section).toContain('aria-expanded="' + defaultOpen.has(label) + '"');
        expect(section).toMatch(/<button type="button"/);
      }
      expect(section).toMatch(alwaysVisible ? /<ul id="[^"]+" class=/ : /<ul id="[^"]+" hidden=""/);
    }
    expect(html).toContain("focus-visible:outline-2");
  }
});

test("a deep active route expands its own section and is visible exactly once, even in compact mode", () => {
  const seen = new Set<string>();
  for (const [group, ...routes] of menuGroups) {
    mock.location = routes[0] + "?fixture=1";
    const html = renderToStaticMarkup(<AdminNav />);
    expect(hrefs(html)).toEqual(["/admin", ...menuGroups.filter(([key, ...routes]) => defaultOpen.has(key) || key === group || routes.length === 1).flatMap(([, ...groupRoutes]) => groupRoutes)]);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('href="' + routes[0] + '" aria-current="page"');
    routes.forEach((route) => seen.add(route));
  }
  expect(seen.size).toBe(menuGroups.flatMap(([, ...routes]) => routes).length);
});

test("highlights only the real current route and uses its label for the top bar", () => {
  mock.location = "/admin/urunler/archive?status=local#recent";
  const html = renderToStaticMarkup(<AdminShell>Dashboard fixture</AdminShell>);
  expect(html).toContain('href="/admin/urunler" aria-current="page"');
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1]).toBe(DICTIONARIES.fr["adm.products"]);
  expect(html).toContain('aria-haspopup="dialog" aria-expanded="false"');
  mock.location = "/admin/urunler-archive";
  expect(renderToStaticMarkup(<AdminNav />)).not.toContain('aria-current="page"');
});

test("the access-denied shell does not advertise admin destinations or drawer controls", () => {
  mock.role = "user";
  const html = renderToStaticMarkup(<AdminShell>Access denied fixture</AdminShell>);
  expect(html).toContain("Access denied fixture");
  expect(html).not.toContain('href="/admin/mailbox"');
  expect(html).not.toContain('aria-label="Notifications Mailbox"');
  expect(html).not.toContain('aria-haspopup="dialog"');
});

test("the mobile drawer closes only for a normal link activation", () => {
  const event = { button: 0, defaultPrevented: false, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
  expect(isAdminNavSelection(event)).toBe(true);
  expect(isAdminNavSelection({ ...event, button: 1 })).toBe(false);
  for (const key of ["defaultPrevented", "altKey", "ctrlKey", "metaKey", "shiftKey"] as const) {
    expect(isAdminNavSelection({ ...event, [key]: true })).toBe(false);
  }
});


test("only scoped persisted admin label overrides reach the sidebar or its matching page title", () => {
  mock.location = "/admin/pages";
  mock.labels = { "adm.pages": "Pages internes", "adm.navContent": "Éditorial interne", "adm.dashboard": "Never expose", "adm.roleAdmin": "Never expose permissions" };
  const applied = renderToStaticMarkup(<AdminShell>Existing page content</AdminShell>);
  expect(applied).toContain("Éditorial interne");
  expect(applied.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1]).toBe("Pages internes");
  expect(applied).not.toContain("Never expose");
  expect(mock.labelsQuery).toHaveBeenLastCalledWith({ locale:"fr" }, expect.objectContaining({ enabled:true }));
  mock.role = "user";
  const denied = renderToStaticMarkup(<AdminShell>Access denied fixture</AdminShell>);
  expect(denied).not.toContain("Pages internes");
  expect(mock.labelsQuery).toHaveBeenLastCalledWith({ locale:"fr" }, expect.objectContaining({ enabled:false }));
});

test("the desktop sidebar has a named, keyboard-native disclosure without changing the mobile dialog", () => {
  const labels = new Set<string>();
  for (const locale of LOCALES) {
    mock.locale = locale;
    const html = renderToStaticMarkup(<AdminShell>Fixture content</AdminShell>);
    const control = html.match(/<button type="button" aria-label="([^"]+)" aria-expanded="true" aria-controls="([^"]+)"[^>]+>([\s\S]*?)<\/button>/);
    expect(control?.[1]).toBeTruthy();
    expect(control?.[2]).toBeTruthy();
    expect(control?.[3]).toMatch(/^<svg[^>]+aria-hidden="true"[\s\S]*<\/svg>$/);
    expect(control?.[3]).not.toContain(control?.[1]);
    expect(html).toContain("peer-focus-visible:visible");
    expect(html).toContain(`>${control?.[1]}</span>`);
    expect(html).toContain('<aside id="' + control?.[2] + '"');
    expect(html).toContain("lg:ps-[264px]");
    expect(html).toContain('aria-haspopup="dialog" aria-expanded="false"');
    labels.add(control?.[1] ?? "");
  }
  expect(labels.size).toBe(LOCALES.length);
  mock.role = "user";
  const denied = renderToStaticMarkup(<AdminShell>Not an admin</AdminShell>);
  expect(denied).not.toMatch(/<button type="button" aria-label="[^"]+" aria-expanded="true" aria-controls="[^"]+"/);
});

test("les anciennes adresses admin retirées du menu redirigent vers leur page", () => {
  for (const [from, to] of Object.entries(ADMIN_LEGACY_REDIRECTS)) {
    expect(adminLegacyRedirect(from)).toBe(to);
    expect(adminLegacyRedirect(from + "?tab=unknown")).toBe(to);
    expect(adminLegacyRedirect(from + "/")).toBe(to);
    expect(hrefs(renderToStaticMarkup(<AdminNav />))).not.toContain(from);
  }
  expect(adminLegacyRedirect("/admin/urunler")).toBeNull();
  expect(adminLegacyRedirect("/admin/communication")).toBeNull();
  expect(adminLegacyRedirect("/admin/mailbox-archive")).toBeNull();
  expect(adminLegacyRedirect("/hesabim")).toBeNull();
  expect(adminLegacyRedirect("/admin/mailbox?tab=contacts")).toBe("/admin/communication?tab=contacts");
  for (const panel of ["reviews", "newsletter", "transfers"]) {
    expect(adminLegacyRedirect("/admin/messages?tab=" + panel)).toBe("/admin/communication?tab=channels&panel=" + panel);
  }
  expect(adminLegacyRedirect("/admin/connexions")).toBe("/admin/integrations?tab=login");
});
