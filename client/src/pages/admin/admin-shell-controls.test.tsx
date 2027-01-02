import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import type { AnchorHTMLAttributes } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { DICTIONARIES, LOCALES } from "@/i18n/dictionary";
import { cookieConsentPresentation, openCookiePreferences } from "@/components/CookieConsent";
import AdminAccountMenu, { copyOwnEmail, dismissAccountOnEscape } from "./AdminAccountMenu";
import { ADMIN_LEGACY_REDIRECTS, AdminNav, AdminShell, AdminTopNav, adminDrawerTabTarget, adminLegacyRedirect, isAdminNavSelection } from "./AdminDashboard";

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

test("le menu du compte porte Administration et Contenu du site pour un administrateur seulement", () => {
  for (const locale of LOCALES) {
    mock.locale = locale;
    const admin = renderToStaticMarkup(<AdminAccountMenu
      user={{ name: "Fixture office", email: "office@example.test", role: "admin" }}
      onLogout={mock.logout} onCookies={vi.fn()} onSecurity={vi.fn()} />);
    expect(admin).toContain('href="/admin/contenu?tab=hero"');
    expect(admin).toContain('href="/admin/reglages"');
    expect(admin).toContain(DICTIONARIES[locale]["adm.navContent"]);
    expect(admin).toContain(DICTIONARIES[locale]["adm.navAdministration"]);
    // Les deux accès sont des liens, jamais des boutons d'action.
    expect(admin).toContain('data-account-admin-links="true"');
  }
  // Rôle magasin : aucun accès d'administration dans le menu du compte.
  const store = renderToStaticMarkup(<AdminAccountMenu
    user={{ name: "Fixture magasin", email: "magasin@example.test", role: "user" }}
    onLogout={mock.logout} onCookies={vi.fn()} onSecurity={vi.fn()} />);
  expect(store).not.toContain('href="/admin/reglages"');
  expect(store).not.toContain('href="/admin/contenu?tab=hero"');
  expect(store).not.toContain('data-account-admin-links="true"');
  // Sans droit d'administration dans le shell : le menu les masque aussi.
  const hidden = renderToStaticMarkup(<AdminAccountMenu
    user={{ name: "Fixture office", role: "admin" }} showAdminLinks={false}
    onLogout={mock.logout} onCookies={vi.fn()} />);
  expect(hidden).not.toContain('href="/admin/reglages"');
});

test("le tiroir mobile laisse les onglets du catalogue accessibles", () => {
  mock.location = "/admin/urunler";
  const html = renderToStaticMarkup(<AdminShell>Fixture content</AdminShell>);
  // Au rendu initial, le tiroir est fermé : un seul bandeau horizontal est monté.
  expect(html.match(/data-admin-top-nav="true"/g)).toHaveLength(1);
  expect(html).not.toContain('role="dialog" aria-modal="true"');
  // Le tiroir ouvert porte la même barre horizontale et le menu latéral, dans cet ordre.
  const source = readFileSync(new URL("./AdminDashboard.tsx", import.meta.url), "utf8");
  const drawer = source.slice(source.indexOf('role="dialog" aria-modal="true"'));
  const top = drawer.indexOf("<AdminTopNav overrides={overrides} onNavigate={() => closeMobileNav(false)} />");
  const nav = drawer.indexOf("<AdminNav overrides={overrides} onNavigate={() => closeMobileNav(false)} />");
  expect(top).toBeGreaterThan(-1);
  expect(nav).toBeGreaterThan(top);
  expect(drawer.slice(top, nav)).not.toContain("href=");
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


// Cinq familles du menu latéral : une seule destination par famille (la
// première page du groupe). Les écrans suivants restent dans les onglets de
// cette page et dans le bandeau horizontal (Contenu du site, Administration).
const menuGroups = [
  ["adm.navCommunication", "/admin/communication"],
  ["adm.navMain", "/admin/siparisler"],
  ["adm.navProspecting", "/admin/prospection"],
  ["adm.navCatalog", "/admin/urunler"],
] as const;
// Groupes déplacés dans le bandeau de l'en-tête (hors menu latéral).
const topGroups = [
  ["adm.navContent", "/admin/pages", "/admin/contenu", "/admin/blog", "/admin/medias", "/admin/terminoloji"],
  ["adm.navAdministration", "/admin/reglages", "/admin/integrations", "/admin/kullanicilar", "/admin/analiz", "/admin/denetim", "/admin/historique"],
] as const;
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]);

test("les cinq familles du menu latéral ouvrent chacune leur destination unique, dans les six langues", () => {
  mock.location = "/admin";
  for (const locale of LOCALES) {
    mock.locale = locale;
    const dictionary = DICTIONARIES[locale];
    const html = renderToStaticMarkup(<AdminNav />);
    // Cinq familles : tableau de bord + une destination par famille.
    expect(hrefs(html)).toEqual(["/admin", ...menuGroups.map(([, route]) => route)]);
    expect(hrefs(html)).not.toContain("/admin/demandes-entrantes");
    expect(hrefs(html)).not.toContain("/admin/kkairis");
    const sections = html.match(/<section[\s\S]+?<\/section>/g) ?? [];
    expect(sections).toHaveLength(menuGroups.length);
    for (const [i, [label, route]] of menuGroups.entries()) {
      const section = sections[i] ?? "";
      expect(section).toContain('aria-label="' + dictionary[label] + '"');
      expect(section).toContain(dictionary[label]);
      // Une famille = un lien, jamais un dépliant ni un écran supplémentaire.
      expect(hrefs(section)).toEqual([route]);
      expect(section).not.toContain("<button");
      expect(section).not.toContain("aria-expanded");
    }
    // Les écrans de contenu et d'administration ne sont plus dans le menu latéral.
    for (const [, ...routes] of topGroups) {
      for (const route of routes) expect(hrefs(html)).not.toContain(route);
    }
    expect(html).toContain("focus-visible:outline-2");
  }
});

test("une route profonde allume la famille qui la porte, une seule fois", () => {
  const seen = new Set<string>();
  for (const [group, route] of menuGroups) {
    mock.location = route + "?fixture=1";
    const html = renderToStaticMarkup(<AdminNav />);
    expect(hrefs(html)).toEqual(["/admin", ...menuGroups.map(([, item]) => item)]);
    const selected = group === "adm.navCommunication" ? "page" : "location";
    expect(html.match(/aria-current=/g)).toHaveLength(1);
    expect(html).toContain('href="' + route + '" aria-current="' + selected + '"');
    expect(html).toContain('aria-label="' + DICTIONARIES.fr[group] + '"');
    seen.add(route);
  }
  expect(seen.size).toBe(menuGroups.length);
});

test("le bandeau rend les onglets du seul espace actif, y compris sur les liens directs", () => {
  const sections = [
    ["/admin/siparisler", "/admin/commandes-clients", "/admin/parcours-commercial", "/admin/talepler"],
    ["/admin/prospection", "/admin/prospection-pieces-detachees"],
    ["/admin/urunler", "/admin/categories", "/admin/prix"],
    ["/admin/pages", "/admin/contenu?tab=hero", "/admin/blog", "/admin/medias", "/admin/terminoloji"],
    ["/admin/reglages", "/admin/integrations", "/admin/kullanicilar", "/admin/analiz", "/admin/denetim", "/admin/historique"],
  ];
  for (const locale of LOCALES) {
    mock.locale = locale;
    for (const routes of sections) for (const href of routes) {
      mock.location = href;
      const nav = renderToStaticMarkup(<AdminTopNav />);
      expect(hrefs(nav)).toEqual(routes);
      expect(nav).toContain('href="' + href + '" aria-current="page"');
      const shell = renderToStaticMarkup(<AdminShell>Fixture</AdminShell>);
      expect(shell.match(/aria-current="page"/g)).toHaveLength(1);
    }
  }
  mock.location = "/admin/communication";
  const communication = renderToStaticMarkup(<AdminShell headerNav={<div>Mailbox tabs</div>}>Content</AdminShell>);
  expect(communication).toContain("Mailbox tabs");
  expect(communication).not.toContain("data-admin-top-nav");
});

test("le bandeau horizontal tient en 360 px (défilement) et en 1440 px (une ligne)", () => {
  mock.location = "/admin/reglages";
  const html = renderToStaticMarkup(<AdminTopNav />);
  // 360 px : la barre défile horizontalement au lieu de casser la mise en page.
  expect(html).toContain('overflow-x-auto');
  expect(html).toContain('min-w-max');
  // 1440 px : le bandeau porte ses onglets sur une seule ligne (flex items-center).
  const shell = renderToStaticMarkup(<AdminShell>Fixture content</AdminShell>);
  const band = shell.match(/<div data-admin-header-nav="true"[^>]*class="([^"]+)"/)?.[1] ?? "";
  expect(band).toContain('flex');
  expect(band).toContain('items-center');
  // Les cibles tactiles restent à 44 px sur mobile (min-h-11), 40 px sur desktop.
  expect(html).toContain('min-h-11');
  expect(html).toContain('lg:min-h-10');
  // Le lien courant reste unique et lisible quand le bandeau est enroulé.
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
});

test("l’accueil reste dégagé, avec deux raccourcis dans le profil", () => {
  mock.location = "/admin";
  const html = renderToStaticMarkup(<AdminShell>Fixture content</AdminShell>);
  expect(html).not.toContain('data-admin-top-nav="true"');
  expect(html).not.toContain('data-admin-header-nav="true"');
  const sidebar = html.match(/<aside id="[^"]+"[\s\S]*?<\/aside>/)?.[0] ?? "";
  const sidebarNav = sidebar.match(/<nav[\s\S]*?<\/nav>/)?.[0] ?? "";
  expect(sidebarNav).not.toContain('href="/admin/pages"');
  expect(sidebarNav).not.toContain('href="/admin/reglages"');
  expect(sidebarNav).toContain('href="/admin/communication"');
  expect(sidebarNav).toContain('href="/admin/siparisler"');
  // Le menu du compte (profil) garde les deux accès.
  expect(sidebar).toContain('href="/admin/contenu?tab=hero"');
  expect(sidebar).toContain('href="/admin/reglages"');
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

test("les liens profonds du bandeau et des onglets gardent leur adresse", () => {
  // /admin/contenu?tab=hero : le bandeau pointe l'onglet Hero, jamais l'adresse nue.
  mock.location = "/admin/pages";
  const top = renderToStaticMarkup(<AdminTopNav />);
  expect(top).toContain('href="/admin/contenu?tab=hero"');
  expect(top).not.toContain('href="/admin/contenu"');
  // Sur l'onglet Hero ouvert, c'est bien lui qui porte le lien courant.
  mock.location = "/admin/contenu?tab=hero";
  const hero = renderToStaticMarkup(<AdminTopNav />);
  expect(hero).toContain('href="/admin/contenu?tab=hero" aria-current="page"');
  expect(hero.match(/aria-current="page"/g)).toHaveLength(1);
  // Le groupe Administration garde toutes ses adresses, sans lien courant parasite.
  for (const [route] of [["/admin/reglages"], ["/admin/integrations"], ["/admin/kullanicilar"], ["/admin/analiz"], ["/admin/denetim"], ["/admin/historique"]]) {
    mock.location = route;
    const html = renderToStaticMarkup(<AdminTopNav />);
    expect(html).toContain('href="' + route + '" aria-current="page"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  }
  // Les anciennes adresses continuent de rediriger vers leur page.
  expect(adminLegacyRedirect("/admin/emails")).toBe("/admin/communication?tab=templates");
  expect(adminLegacyRedirect("/admin/connexions")).toBe("/admin/integrations?tab=login");
  mock.location = "/admin/communication";
});

test("un compte non administrateur ne voit ni bandeau horizontal ni accès Administration/Contenu", () => {
  mock.role = "user";
  const html = renderToStaticMarkup(<AdminShell>Access denied fixture</AdminShell>);
  expect(html).not.toContain('data-admin-top-nav="true"');
  expect(html).not.toContain('href="/admin/reglages"');
  expect(html).not.toContain('href="/admin/contenu?tab=hero"');
  expect(html).not.toContain('data-admin-header-nav="true"');
  mock.role = "admin";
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
  mock.labels = { "adm.pages": "Pages internes", "adm.content": "Contenu interne", "adm.dashboard": "Never expose", "adm.roleAdmin": "Never expose permissions" };
  const applied = renderToStaticMarkup(<AdminShell>Existing page content</AdminShell>);
  expect(applied).toContain("Pages internes");
  expect(applied).toContain("Contenu interne");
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

test("le bandeau porte le menu de section et un sélecteur compact sur écran étroit", () => {
  mock.location = "/admin/reglages";
  const nav = renderToStaticMarkup(<AdminTopNav />);
  // Sélecteur compact : bouton qui nomme la section et la page active, masqué au-delà de lg.
  expect(nav).toContain('data-admin-section-select="true"');
  expect(nav).toContain("relative min-w-0 lg:hidden");
  const trigger = nav.match(/<button[^>]*aria-haspopup="menu"[^>]*aria-expanded="false"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
  expect(trigger).toContain('aria-haspopup="menu"');
  expect(trigger).toContain(DICTIONARIES.fr["adm.navAdministration"]);
  expect(trigger).toContain(DICTIONARIES.fr["adm.settings"]);
  expect(trigger).toContain("min-h-11");
  expect(trigger).toContain("focus-visible:outline-brand");
  // Le menu déroulant reste fermé au rendu initial ; la rangée complète ne s'affiche qu'à partir de lg.
  expect(nav).not.toContain('data-admin-section-menu="true"');
  expect(nav).toContain('data-admin-top-nav="true"');
  expect(nav).toContain("hidden min-w-0 items-center overflow-x-auto lg:flex");
  // Menu fermé : seule la rangée complète marque la page courante.
  expect(nav.match(/aria-current="page"/g)).toHaveLength(1);
  // Le bandeau ne porte qu'une rangée : la rangée d'onglets OU la navigation d'espace.
  const shell = renderToStaticMarkup(<AdminShell>Fixture content</AdminShell>);
  expect(shell.match(/data-admin-header-nav="true"/g)).toHaveLength(1);
  expect(shell).toContain('data-admin-section-select="true"');
  // Sur la communication, la rangée de section cède la place à la navigation d'espace.
  mock.location = "/admin/communication";
  const communication = renderToStaticMarkup(<AdminShell headerNav={<div>Mailbox tabs</div>}>Content</AdminShell>);
  expect(communication).not.toContain('data-admin-section-select="true"');
  expect(communication).toContain("Mailbox tabs");
});
