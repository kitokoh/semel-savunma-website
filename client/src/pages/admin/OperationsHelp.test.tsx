import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { Router } from "wouter";
import { LOCALES, type Locale } from "@/i18n/dictionary";
import OperationsHelp from "./OperationsHelp";
import { OPERATIONS_FOCUS, OPERATIONS_STEPS, OPERATIONS_STEP_LABELS, operationsFocus } from "./operations-focus";
import {
  OPERATIONS_SCREENS,
  browserOperationsStorage,
  operationsPreferenceKey,
  operationsScreen,
  readOperationsHelpHidden,
  writeOperationsHelpHidden,
  type OperationsScreenId,
} from "./operations-help";

const state = vi.hoisted(() => ({ locale: "fr" as Locale, account: "fixture-office" as string | null }));
vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: state.locale }) }));
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: state.account ? { id: state.account } : null }) }));
vi.mock("./AdminDashboard", () => ({ AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
// En rendu statique, React 19 ne réserve qu'un seul identifiant par composant
// racine : les deux liens ARIA se confondraient. On numérote donc les ids, comme
// le fait le navigateur, pour vérifier que le bouton pointe sur son panneau.
vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  let next = 0;
  return { ...actual, useId: () => `fixture-id-${++next}` };
});

afterEach(() => {
  state.locale = "fr";
  state.account = "fixture-office";
  vi.unstubAllGlobals();
});

/** Stockage en mémoire : aucune écriture hors du test. */
function memoryStorage(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    dump: () => Object.fromEntries(data),
  };
}

/**
 * Le rendu passe par une enveloppe, comme dans l'écran réel, pour que le
 * composant ne soit pas la racine du rendu statique.
 */
function Shell({ children }: { children: ReactNode }) {
  return <main>{children}</main>;
}

function renderHelp(id: OperationsScreenId) {
  return renderToStaticMarkup(
    <Router hook={() => ["/admin/talepler", () => {}]}>
      <Shell>
        <OperationsHelp id={id} />
      </Shell>
    </Router>,
  );
}

test("les quatre écrans disent leur différence en une phrase, en six langues", () => {
  for (const locale of LOCALES) {
    state.locale = locale;
    const phrases = new Set<string>();
    const titles = new Set<string>();
    for (const screen of OPERATIONS_SCREENS) {
      const copy = screen.copy[locale];
      expect(copy.helpAction.trim()).toBeTruthy();
      expect(copy.source.trim()).toBeTruthy();
      // Action prioritaire locale, non vide dans chaque langue.
      expect(screen.first[locale].trim()).toBeTruthy();
      expect(copy.entryHint.trim()).toBeTruthy();
      expect(copy.helpTitle.trim()).toBeTruthy();
      expect(copy.hide).not.toBe(copy.show);
      // Une seule phrase par écran : ni point médian de liste, ni second paragraphe.
      expect(copy.helpAction).toMatch(/[.։।]$/u);
      phrases.add(copy.helpAction);
      titles.add(copy.helpTitle);
    }
    // Quatre phrases distinctes, quatre titres distincts : aucune confusion possible.
    expect(phrases.size).toBe(4);
    expect(titles.size).toBe(4);
  }
});

test("chaque écran porte son aide, son lien direct et son bouton, dans les six langues", () => {
  for (const locale of LOCALES) {
    state.locale = locale;
    for (const screen of OPERATIONS_SCREENS) {
      const html = renderHelp(screen.id);
      const copy = screen.copy[locale];
      expect(html).toContain(copy.helpTitle);
      // L'aide dépliée porte la phrase courte, l'origine et le parcours en cinq étapes.
      const focus = operationsFocus(screen.id, locale);
      expect(html).toContain(focus.what);
      expect(html).toContain(focus.where);
      expect(html).toContain(screen.first[locale]);
      expect(html).toContain(copy.hide);
      // Le lien direct mène à l'écran décrit, une seule fois.
      expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([screen.href]);
      // Bouton clavier : type explicite, état annoncé, panneau relié par son id réel.
      expect(html).toMatch(/<button type="button"[^>]*aria-expanded="true"[^>]*aria-controls="([^"]+)"/);
      const panelId = html.match(/aria-controls="([^"]+)"/)![1];
      expect(html).toContain(`<div id="${panelId}"`);
      expect(html).toContain(focus.what);
      // Le rappel « aide masquée » existe dans le document mais reste inerte
      // tant que l'aide est affichée : l'état se lit sur l'attribut `hidden`,
      // pas sur la présence de la chaîne.
      expect(html).toContain('role="status"');
      expect(html).toContain(copy.hiddenNotice);
    }
  }
});

test("masquée, l’aide se replie mais le bouton et le lien restent accessibles", () => {
  const storage = memoryStorage({ [operationsPreferenceKey("fixture-office", "quotes")!]: "hidden" });
  vi.stubGlobal("window", { localStorage: storage });
  const html = renderHelp("quotes");
  const copy = operationsScreen("quotes").copy.fr;
  // Le bouton bascule sur « Afficher l’aide », et le rappel est annoncé.
  expect(html).toContain(copy.show);
  expect(html).toContain(copy.hiddenNotice);
  // Le panneau reste dans le document, replié : on le retrouve sans recharger.
  const focus = operationsFocus("quotes", "fr");
  expect(html).toContain(focus.what);
  expect(html).toContain(focus.where);
  // L'action prioritaire reste lue même aide repliée.
  expect(html).toContain(operationsScreen("quotes").first.fr);
  expect([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual(["/admin/talepler"]);
});

test("la préférence est propre au compte et à l’écran, et survit au rechargement", () => {
  const storage = memoryStorage();
  expect(readOperationsHelpHidden(storage, "fixture-office", "quotes")).toBe(false);

  expect(writeOperationsHelpHidden(storage, "fixture-office", "quotes", true)).toBe(true);
  expect(readOperationsHelpHidden(storage, "fixture-office", "quotes")).toBe(true);
  // Un autre écran du même compte reste inchangé.
  expect(readOperationsHelpHidden(storage, "fixture-office", "flow")).toBe(false);
  // Un autre compte ne voit pas le choix du premier.
  expect(readOperationsHelpHidden(storage, "fixture-other", "quotes")).toBe(false);
  // Sans compte, aucune lecture ni écriture.
  expect(readOperationsHelpHidden(storage, null, "quotes")).toBe(false);
  expect(writeOperationsHelpHidden(storage, "", "quotes", true)).toBe(false);
  // Réafficher enregistre le choix inverse.
  expect(writeOperationsHelpHidden(storage, "fixture-office", "quotes", false)).toBe(true);
  expect(readOperationsHelpHidden(storage, "fixture-office", "quotes")).toBe(false);

  // Clés distinctes et stables : le compte et l'écran sont dans la clé.
  expect(operationsPreferenceKey("fixture-office", "quotes")).toBe("semel.admin.operations-help.v1:fixture-office:quotes");
  expect(operationsPreferenceKey("fixture-office", "flow")).not.toBe(operationsPreferenceKey("fixture-office", "quotes"));
  expect(operationsPreferenceKey("fixture-other", "quotes")).not.toBe(operationsPreferenceKey("fixture-office", "quotes"));
  expect(operationsPreferenceKey(null, "quotes")).toBeNull();
  expect(operationsPreferenceKey("   ", "quotes")).toBeNull();
});

test("un stockage refusé ou absent ne casse pas l’aide : elle reste visible", () => {
  const denied = { getItem: () => { throw new Error("refusé"); }, setItem: () => { throw new Error("refusé"); } };
  expect(readOperationsHelpHidden(denied, "fixture-office", "quotes")).toBe(false);
  expect(writeOperationsHelpHidden(denied, "fixture-office", "quotes", true)).toBe(false);
  expect(readOperationsHelpHidden(undefined, "fixture-office", "quotes")).toBe(false);
  vi.stubGlobal("window", { get localStorage() { throw new Error("mode privé"); } });
  expect(browserOperationsStorage()).toBeNull();
});

test("l’aide courte donne le parcours en cinq étapes et l’action prioritaire, en six langues", () => {
  for (const locale of LOCALES) {
    // Libellés d’étape présents et distincts dans chaque langue.
    const labels = OPERATIONS_STEPS.map((step) => OPERATIONS_STEP_LABELS[locale][step]);
    expect(new Set(labels).size).toBe(OPERATIONS_STEPS.length);
    for (const label of labels) expect(label.trim()).toBeTruthy();

    for (const screen of OPERATIONS_SCREENS) {
      const focus = OPERATIONS_FOCUS[screen.id][locale];
      // Une phrase par étape, propre à l’écran : aucune étape vide ni recopiée d’un autre onglet.
      for (const step of OPERATIONS_STEPS) {
        expect(focus.steps[step].trim()).toBeTruthy();
        expect(focus.steps[step]).toMatch(/[.։।]$/u);
        for (const other of OPERATIONS_SCREENS) {
          if (other.id !== screen.id) expect(focus.steps[step]).not.toBe(OPERATIONS_FOCUS[other.id][locale].steps[step]);
        }
      }
      // La ligne d’action prioritaire est la même dans l’aide et dans le dictionnaire local.
      expect(focus.first).toBe(screen.first[locale]);
      // Rendu déplié : les cinq étapes sont dans le document, dans l’ordre.
      state.locale = locale;
      const html = renderHelp(screen.id);
      let cursor = -1;
      for (const step of OPERATIONS_STEPS) {
        const at = html.indexOf(focus.steps[step]);
        expect(at).toBeGreaterThan(cursor);
        cursor = at;
      }
      expect(html).toContain('<ol');
    }
  }
});

test("les avertissements bloquants des écrans de commandes et de devis sont conservés", () => {
  const flow = readFileSyncSafe("./AdminCommercialFlow.tsx");
  const quotes = readFileSyncSafe("./AdminQuotes.tsx");
  const customer = readFileSyncSafe("./AdminCustomerOrders.tsx");
  const orders = readFileSyncSafe("./AdminOrders.tsx");
  // Tarif manquant : blocage de validation et d’envoi, toujours annoncé.
  expect(flow).toContain('role="alert"');
  expect(flow).toContain("warning.blocked");
  expect(flow).toContain("warning.missing(missingPriceLines)");
  expect(flow).toContain("draftPriceGap.length > 0");
  // Devis : lignes multiples et prix manquant bloquent l’envoi, texte d’avertissement conservé.
  expect(quotes).toContain('summary.lines.length > 1');
  expect(quotes).toContain('t("adm.priceMissing")');
  expect(quotes).toContain('mail[9]');
  // Commandes du portail : avertissements d’import, SMTP et e-Fatura conservés.
  expect(customer).toContain("importWarnings.length > 0");
  expect(customer).toContain("smtpOff");
  expect(customer).toContain("efatura.isSuccess && !efatura.data.configured");
  // Commandes internes : statuts suivants et retour d’erreur conservés.
  expect(orders).toContain("NEXT_STATUSES");
  expect(orders).toContain("feedback.ok");
});

test("le long bandeau de devis est remplacé par l’aide courte, sans clé globale ajoutée", () => {
  const quotes = readFileSyncSafe("./AdminQuotes.tsx");
  // Le paragraphe explicatif séparé n’est plus rendu sur l’écran des devis.
  expect(quotes).not.toContain('{t("adm.quoteVsOrder")}');
  expect(quotes).toContain('<OperationsHelp id="quotes" />');
  // Le dictionnaire local vit dans le module d’aide, pas dans les traductions globales.
  const focus = readFileSyncSafe("./operations-focus.ts");
  expect(focus).toContain("OPERATIONS_FOCUS");
  const dict = readFileSyncSafe("../../i18n/dictionary.ts");
  expect(dict).not.toContain("operationsFocus");
});

test("chaque écran d’opérations a sa route, son libellé de menu existant et son aide branchée", () => {
  const app = readFileSyncSafe("../../App.tsx");
  const dashboard = readFileSyncSafe("./AdminDashboard.tsx");
  for (const screen of OPERATIONS_SCREENS) {
    // Route existante, sous la garde administrateur, sans doublon.
    expect(app.split(`path="${screen.href}"`).length - 1).toBe(1);
    expect(app).toContain(`<Route path="${screen.href}">`);
    // Libellé de menu déjà présent côté DK : aucun renommage de menu ici.
    expect(dashboard).toContain(`href: "${screen.href}", key: "${screen.labelKey}"`);
  }
  expect(readFileSyncSafe("./AdminQuotes.tsx")).toContain('<OperationsHelp id="quotes" />');
  expect(readFileSyncSafe("./AdminCommercialFlow.tsx")).toContain('<OperationsHelp id="flow" />');
  expect(readFileSyncSafe("./AdminCustomerOrders.tsx")).toContain('<OperationsHelp id="customerOrders" />');
  expect(readFileSyncSafe("./AdminOrders.tsx")).toContain('<OperationsHelp id="internalOrders" />');
});

test("les libellés demandés restent les clés du dictionnaire, en six langues", () => {
  const dict = readFileSyncSafe("../../i18n/dictionary.ts");
  const uk = readFileSyncSafe("../../i18n/uk.ts");
  expect(dict).toContain('"adm.quotes": "Teklif talepleri"');
  expect(dict).toContain('"adm.quotes": "Demandes de devis"');
  expect(dict).toContain('"adm.customerOrders": "Commandes clients"');
  expect(dict).toContain('"adm.orders": "Commandes"');
  expect(dict).toContain('"adm.commercialFlow": "Parcours commercial"');
  expect(uk).toContain('"adm.quotes"');
  expect(uk).toContain('"adm.commercialFlow"');
  // Les noms proposés vivent dans l'aide, pas dans le menu (DK garde la main).
  expect(operationsScreen("flow").copy.fr.helpTitle).toBe("Offres et suivi");
  expect(operationsScreen("customerOrders").copy.fr.helpTitle).toBe("Commandes du portail");
  expect(operationsScreen("internalOrders").copy.fr.helpTitle).toBe("Commandes saisies en interne");
  expect(operationsScreen("quotes").copy.fr.helpTitle).toBe("Demandes de devis");
});

import { readFileSync } from "node:fs";
function readFileSyncSafe(relative: string): string {
  return readFileSync(new URL(relative, import.meta.url), "utf8");
}
