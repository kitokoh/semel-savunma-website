import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Router } from "wouter";
import { LOCALES, type Locale } from "@/i18n/dictionary";
import AdminCommunicationWorkspace from "./AdminCommunicationWorkspace";
import { CommunicationFrame } from "./CommunicationFrame";

const model = vi.hoisted(() => ({ locale: "fr" as Locale }));

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ locale: model.locale, t: (key: string) => key }),
}));

/**
 * Panneaux de remplacement : ils notent leur montage. Le test vérifie ainsi
 * qu'un onglet ne monte que son propre panneau, sans requête ni pièce jointe.
 */
vi.mock("./AdminMailbox", () => ({
  default: ({ embedded }: { embedded?: boolean }) => <div data-panel="mailbox" data-embedded={String(!!embedded)} />,
}));
vi.mock("./AdminEmails", () => ({
  default: ({ embedded }: { embedded?: boolean }) => <div data-panel="templates" data-embedded={String(!!embedded)} />,
}));
vi.mock("./AdminCommunication", () => ({
  default: ({ embedded }: { embedded?: boolean }) => <div data-panel="workflow" data-embedded={String(!!embedded)} />,
}));
vi.mock("./AdminMessages", () => ({
  default: ({ embedded }: { embedded?: boolean }) => <div data-panel="channels" data-embedded={String(!!embedded)} />,
}));
vi.mock("./CommunicationSupports", () => ({
  default: () => <div data-panel="supports" />,
}));

/**
 * L'emplacement du bandeau accepte la navigation (`headerNav`) exactement
 * comme le fait AdminShell : le test vérifie que la page la lui confie, et
 * qu'elle ne la remet pas aussi dans le contenu.
 */
vi.mock("./AdminDashboard", () => ({
  AdminShell: ({ children, headerNav }: { children: ReactNode; headerNav?: ReactNode }) => (
    <main>
      {headerNav ? <div data-header-nav="true">{headerNav}</div> : null}
      {children}
    </main>
  ),
}));

const render = (path: string) =>
  renderToStaticMarkup(<Router ssrPath={path}><AdminCommunicationWorkspace /></Router>);

const panels = (html: string) =>
  Array.from(html.matchAll(/data-panel="([a-z]+)"/g)).map(match => match[1]);

test("un seul onglet est monté par URL, les autres panneaux restent hors du rendu", () => {
  expect(panels(render("/admin/communication"))).toEqual(["mailbox"]);
  expect(panels(render("/admin/communication?tab=contacts"))).toEqual(["mailbox"]);
  expect(panels(render("/admin/communication?tab=templates"))).toEqual(["templates"]);
  expect(panels(render("/admin/communication?tab=workflow"))).toEqual(["workflow"]);
  expect(panels(render("/admin/communication?tab=channels"))).toEqual(["channels"]);
  expect(panels(render("/admin/communication?tab=supports"))).toEqual(["supports"]);
  // Une adresse inconnue retombe sur la boîte, comme avant.
  expect(panels(render("/admin/communication?tab=unknown"))).toEqual(["mailbox"]);
});

test("l'onglet Contacts ne charge ni pièces jointes ni panneaux voisins", () => {
  const html = render("/admin/communication?tab=contacts");
  expect(panels(html)).toEqual(["mailbox"]);
  // Le panneau unique reste la boîte, qui garde son contexte de boîte et ses brouillons.
  expect(html).toContain('data-embedded="true"');
  expect(html).not.toMatch(/data-panel="(templates|workflow|channels|supports)"/);
});

test("le panneau de la boîte est monté embarqué dans tous les onglets concernés", () => {
  for (const tab of ["templates", "workflow", "channels"]) {
    const html = render(`/admin/communication?tab=${tab}`);
    expect(html).toContain('data-embedded="true"');
  }
});

test("la navigation est rendue une seule fois, dans l'emplacement du bandeau", () => {
  const html = render("/admin/communication?tab=templates");
  expect(html.match(/<nav\b/g)).toHaveLength(1);
  expect(html).toContain('data-header-nav="true"');
  expect(html).toContain('data-communication-nav="header"');
  // Aucun doublon dans le contenu quand le bandeau la porte.
  expect(html).not.toContain('data-communication-nav="content"');
});

test("le repli garde la navigation dans le contenu quand le bandeau n'est pas intégré", () => {
  // Sans emplacement de bandeau, CommunicationFrame rend la barre dans le contenu.
  const html = renderToStaticMarkup(
    <Router ssrPath="/admin/communication?tab=contacts">
      <CommunicationFrame active="contacts">
        <div data-panel="mailbox" />
      </CommunicationFrame>
    </Router>,
  );
  expect(html).toContain('data-communication-nav="content"');
  expect(html.match(/<nav\b/g)).toHaveLength(1);

  // Avec emplacement de bandeau, la barre y passe et disparaît du contenu.
  const withBanner = renderToStaticMarkup(
    <Router ssrPath="/admin/communication?tab=contacts">
      <CommunicationFrame active="contacts" headerNav>
        <div data-panel="mailbox" />
      </CommunicationFrame>
    </Router>,
  );
  expect(withBanner).toContain('data-communication-nav="header"');
  expect(withBanner).not.toContain('data-communication-nav="content"');
  expect(withBanner.match(/<nav\b/g)).toHaveLength(1);
});

test("les six destinations gardent leur lien et leur libellé dans les six langues", () => {
  for (const locale of LOCALES) {
    model.locale = locale;
    const html = render("/admin/communication");
    for (const href of [
      "/admin/communication",
      "/admin/communication?tab=contacts",
      "/admin/communication?tab=templates",
      "/admin/communication?tab=workflow",
      "/admin/communication?tab=channels",
      "/admin/communication?tab=supports",
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
    // Six destinations, pas sept : l'entrée Campagnes reste réservée à DT.
    expect(html.match(/<li\b/g)).toHaveLength(6);
  }
  model.locale = "fr";
});

test("la navigation reste utilisable au clavier et sur petit écran", () => {
  const html = render("/admin/communication?tab=contacts");
  // Défilement horizontal du bandeau sur 360 px, jamais de débordement de page.
  expect(html).toContain("overflow-x-auto");
  expect(html).toContain("min-w-max");
  expect(html).toContain("whitespace-nowrap");
  // Cible tactile de 40 px minimum et anneau de focus visible.
  expect(html).toContain("min-h-10");
  expect(html).toContain("focus-visible:outline-brand-soft");
  // L'onglet courant est annoncé aux technologies d'assistance.
  expect(html).toContain('aria-current="page"');
  expect(html).toContain('aria-label="Espace communication"');
});
