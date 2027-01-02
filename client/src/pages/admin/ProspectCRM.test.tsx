/**
 * Lot #83 — CRM de prospection : qualification visible (client, en cours,
 * prospect, ne pas contacter), changement de qualification, erreur serveur,
 * remise à zéro au changement de fiche, et mention qu'une qualification ne
 * vaut pas accord pour recevoir les vœux.
 *
 * Le dépôt n'a pas de DOM de test : le composant réel est déplié par un
 * harnais d'état minimal (même approche que prospection-walkthrough.test.tsx).
 * Toutes les données sont FICTIVES (adresses en `.invalid`), aucun appel
 * réseau, aucun envoi réel, aucun identifiant ni contenu client.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import type { Locale } from "@/i18n/dictionary";
import ProspectCRM from "./ProspectCRM";
import { prospectCrmCopy, qualificationLabels } from "./prospect-crm-qualification";

const LOCALES: Locale[] = ["fr", "en", "tr", "ar", "ru", "uk"];

type Contact = { id: string; email: string; qualification: string | null };
type Record_ = {
  id: string; owner: boolean; colleague: string | null; linked: boolean;
  candidate: string | null; stage: "new" | "reviewed" | "follow_up" | "closed"; revision: number;
};
type Detail = {
  viewerId: string; contactId: string; record: Record_ | null;
  admins: { id: string; label: string }[]; history: { revision: number; action: string; actor: string; at: string }[];
};

let harness: Harness | null = null;

const fixture = vi.hoisted(() => ({
  locale: "fr" as Locale,
  contacts: [] as Contact[],
  details: new Map<string, Detail>(),
  // Réponses simulées du serveur : `null` = succès, sinon message d'erreur.
  fail: new Map<string, string | null>(),
  mutations: [] as { name: string; input: unknown }[],
  refetch: 0,
}));

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

vi.mock("@/i18n/I18nProvider", () => ({ useI18n: () => ({ locale: fixture.locale }) }));
vi.mock("@/_core/useAuth", () => ({
  useAuth: () => ({ user: { id: "fixture-admin-1", role: "admin" }, adminSessionUnavailable: false, adminSessionChecking: false }),
}));

function mutation(name: string) {
  return (opts: { onSuccess?: () => unknown; onError?: () => void } = {}) => ({
    isPending: false,
    mutate: (input: unknown) => {
      fixture.mutations.push({ name, input: clone(input) });
      const failure = fixture.fail.get(name);
      if (failure) { opts.onError?.(); return; }
      if (name === "editQualification") {
        const { id, qualification } = input as { id: string; qualification: string };
        fixture.contacts = fixture.contacts.map((c) => (c.id === id ? { ...c, qualification } : c));
      }
      opts.onSuccess?.();
    },
  });
}

vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils:()=>({prospection:{listContacts:{invalidate:vi.fn()}}}),
    prospectCrm: {
      detail: {
        useQuery: (identity: { viewerId: string; contactId: string }) => {
          const detail = fixture.details.get(identity.contactId);
          return {
            data: detail, isError: false, isPaused: false, isPlaceholderData: false,
            isFetchedAfterMount: true, refetch: () => { fixture.refetch += 1; },
          };
        },
      },
      claim: { useMutation: mutation("claim") },
      change: { useMutation: mutation("change") },
    },
    prospection: { editQualification: { useMutation: mutation("editQualification") } },
  },
}));

// ── Harnais : état conservé par position, composants réels dépliés ─────────
type Harness = {
  state: Map<string, unknown>; cursor: number; path: string[]; last: unknown; error: Error | undefined;
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  expand: (node: unknown) => unknown;
  render: (component: (props: unknown) => unknown, props: unknown) => unknown;
};

function makeHarness(): Harness {
  const state = new Map<string, unknown>();
  const ranks = new Map<string, number>();
  const h: Harness = {
    cursor: 0, path: [], last: undefined, error: undefined,
    state,
    useState(initial: unknown) {
      const key = h.path.join("/") + ":" + h.cursor++;
      if (!state.has(key)) state.set(key, typeof initial === "function" ? (initial as () => unknown)() : initial);
      return [state.get(key), (next: unknown) => {
        state.set(key, typeof next === "function" ? (next as (old: unknown) => unknown)(state.get(key)) : next);
      }];
    },
    expand(node: unknown): unknown {
      if (node === null || node === undefined || typeof node !== "object") return node;
      if (Array.isArray(node)) return node.map((child) => h.expand(child));
      const element = node as { type?: unknown; props?: Record<string, unknown> };
      if (typeof element.type === "function") {
        const name = (element.type as { name?: string }).name || "anon";
        const rank = ranks.get(name) ?? 0;
        ranks.set(name, rank + 1);
        const previous = { cursor: h.cursor, path: h.path };
        h.path = [...h.path, name + "#" + rank];
        h.cursor = 0;
        try { return h.expand((element.type as (p: unknown) => unknown)(element.props ?? {})); }
        finally { h.cursor = previous.cursor; h.path = previous.path; }
      }
      if (element.props && typeof element.props === "object" && "children" in element.props) {
        return { ...element, props: { ...element.props, children: h.expand(element.props.children) } };
      }
      return element;
    },
    render(component: (props: unknown) => unknown, props: unknown) {
      ranks.clear(); h.error = undefined; h.cursor = 0; h.path = [];
      try { h.last = h.expand(component(props)); } catch (error) { h.error = error as Error; }
      return h.last;
    },
  };
  return h;
}
harness = makeHarness();

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useState: (initial: unknown) => harness!.useState(initial),
    useEffect: (effect: () => void) => { const [mounted, setMounted] = harness!.useState(false); if (!mounted) { (setMounted as (value: boolean) => void)(true); effect(); } },
    useRef: (value: unknown) => ({ current: value }),
    useMemo: (factory: () => unknown) => factory(),
    useCallback: (callback: unknown) => callback,
    useId: () => "id",
  };
});

// ── Lecture de l'arbre rendu ────────────────────────────────────────────────
type HostNode = { type: unknown; props: Record<string, unknown> & { children?: unknown } };

function textOf(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "object" && "props" in (node as HostNode)) return textOf((node as HostNode).props.children);
  return "";
}

const FRAGMENT = Symbol.for("react.fragment");
function hosts(node: unknown, out: HostNode[] = []): HostNode[] {
  if (node === null || node === undefined || typeof node !== "object") return out;
  if (Array.isArray(node)) { for (const child of node) hosts(child, out); return out; }
  if (!("props" in (node as HostNode))) return out;
  const host = node as HostNode;
  const type = host.type as { $$typeof?: unknown } | symbol | string;
  if (type === FRAGMENT || (typeof type === "object" && type !== null && type.$$typeof === Symbol.for("react.element"))) {
    hosts(host.props.children, out);
    return out;
  }
  if (typeof type !== "string") return out;
  out.push(host);
  hosts(host.props.children, out);
  return out;
}

function render(props: { contacts: Contact[] }) {
  const h: Harness = harness ?? makeHarness();
  harness = h;
  for (let round = 0; round < 6; round++) {
    h.render(ProspectCRM as unknown as (p: unknown) => unknown, props);
    if (h.error) throw h.error;
  }
  return hosts(h.last as HostNode[]);
}

const pageText = (nodes: HostNode[]) => textOf(nodes);
const byLabel = (nodes: HostNode[], type: string, label: string) =>
  nodes.find((node) => node.type === type && node.props["aria-label"] === label);
function change(node: HostNode | undefined, value: string) {
  if (!node) throw new Error("champ introuvable");
  (node.props.onChange as (e: unknown) => void)({ currentTarget: { value }, target: { value } });
}
function click(node: HostNode | undefined) {
  if (!node) throw new Error("élément cliquable introuvable");
  (node.props.onClick as (e: unknown) => void)({ preventDefault: vi.fn(), currentTarget: { value: "" } });
}
const button = (nodes: HostNode[], label: string) =>
  nodes.find((node) => node.type === "button" && textOf(node).trim() === label);

const DETAILS: Detail[] = [
  {
    viewerId: "fixture-admin-1", contactId: "fixture-contact-1",
    record: { id: "fixture-case-1", owner: true, colleague: null, linked: false, candidate: null, stage: "new", revision: 3 },
    admins: [{ id: "fixture-admin-2", label: "Collegue Fictif" }],
    history: [{ revision: 1, action: "crm.claim", actor: "Admin Fictif", at: "2027-01-02T09:00:00.000Z" }],
  },
  {
    viewerId: "fixture-admin-1", contactId: "fixture-contact-2",
    record: { id: "fixture-case-2", owner: true, colleague: null, linked: false, candidate: null, stage: "reviewed", revision: 7 },
    admins: [{ id: "fixture-admin-2", label: "Collegue Fictif" }],
    history: [],
  },
];

const CONTACTS: Contact[] = [
  { id: "fixture-contact-1", email: "alpha@example.invalid", qualification: "prospect" },
  { id: "fixture-contact-2", email: "beta@example.invalid", qualification: "client" },
];

function openCase(id = "fixture-contact-1", fresh = false) {
  if (fresh) { harness = makeHarness(); }
  const nodes = render({ contacts: fixture.contacts });
  const select = byLabel(nodes, "select", prospectCrmCopy[fixture.locale].contact);
  change(select, id);
  return render({ contacts: fixture.contacts });
}

afterEach(() => {
  fixture.locale = "fr";
  fixture.contacts = clone(CONTACTS);
  fixture.details = new Map(DETAILS.map((d) => [d.contactId, d]));
  fixture.fail.clear();
  fixture.mutations = [];
  fixture.refetch = 0;
  harness = makeHarness();
});
fixture.contacts = clone(CONTACTS);
fixture.details = new Map(DETAILS.map((d) => [d.contactId, d]));

test("les quatre qualifications sont proposées et affichées dans les six langues", () => {
  for (const locale of LOCALES) {
    fixture.locale = locale;
    harness = makeHarness();
    const copy = prospectCrmCopy[locale];
    const nodes = openCase("fixture-contact-1");
    const select = byLabel(nodes, "select", copy.qualification);
    expect(select).toBeTruthy();
    const options = hosts(select).filter((node) => node.type === "option").map((node) => textOf(node));
    for (const value of qualificationLabels) expect(options).toContain(copy.values[value]);
    // La fiche affiche la qualification courante (prospect) et la mention de non-consentement.
    expect(pageText(nodes)).toContain(copy.values.prospect);
    expect(pageText(nodes)).toContain(copy.notConsent);
  }
});

test("une qualification ne vaut pas accord pour recevoir les vœux", () => {
  const copy = prospectCrmCopy.fr;
  const nodes = openCase();
  const text = pageText(nodes);
  expect(text).toContain("Une qualification ne vaut pas accord pour recevoir les vœux.");
  expect(text).toContain(copy.qualificationHelp);
  expect(text).toMatch(/accord explicite/i);
  // Le texte arabe est bien présent en arabe, sans repli latin.
  fixture.locale = "ar";
  harness = makeHarness();
  expect(pageText(openCase())).toContain(prospectCrmCopy.ar.notConsent);
});

test("le changement de qualification envoie la mutation ciblée et confirme", () => {
  const nodes = openCase();
  const copy = prospectCrmCopy.fr;
  change(byLabel(nodes, "select", copy.qualification), "do_not_contact");
  const next = render({ contacts: fixture.contacts });
  click(button(next, copy.save));
  const sent = fixture.mutations.filter((m) => m.name === "editQualification");
  expect(sent).toHaveLength(1);
  expect(sent[0]!.input).toEqual({ id: "fixture-contact-1", viewerId:"fixture-admin-1", revision:3, qualification: "do_not_contact" });
  expect(fixture.refetch).toBeGreaterThan(0);
  expect(fixture.contacts[0]!.qualification).toBe("do_not_contact");
  const after = render({ contacts: fixture.contacts });
  expect(pageText(after)).toContain(copy.saved);
  expect(pageText(after)).toContain(copy.values.do_not_contact);
});

test("choisir la qualification déjà en place n'appelle pas le serveur", () => {
  const nodes = openCase();
  const copy = prospectCrmCopy.fr;
  click(button(nodes, copy.save));
  expect(fixture.mutations.filter((m) => m.name === "editQualification")).toHaveLength(0);
  expect(pageText(render({ contacts: fixture.contacts }))).toContain(copy.same);
});

test("une erreur serveur est visible et ne montre aucun succès", () => {
  const copy = prospectCrmCopy.fr;
  fixture.fail.set("editQualification", "PROSPECTION_UNAVAILABLE");
  const nodes = openCase();
  change(byLabel(nodes, "select", copy.qualification), "client");
  click(button(render({ contacts: fixture.contacts }), copy.save));
  expect(fixture.mutations.filter((m) => m.name === "editQualification")).toHaveLength(1);
  const after = render({ contacts: fixture.contacts });
  expect(pageText(after)).toContain(copy.error);
  expect(pageText(after)).not.toContain(copy.saved);
  // La qualification du contact n'a pas changé côté données.
  expect(fixture.contacts[0]!.qualification).toBe("prospect");
});

test("changer de fiche remet à zéro le choix, la confirmation et l'erreur", () => {
  const copy = prospectCrmCopy.fr;
  const nodes = openCase("fixture-contact-1");
  change(byLabel(nodes, "select", copy.qualification), "client");
  click(button(render({ contacts: fixture.contacts }), copy.save));
  expect(pageText(render({ contacts: fixture.contacts }))).toContain(copy.saved);
  // Bascule vers la deuxième fiche : nouveau composant (clé = utilisateur +
  // contact), donc état neuf.
  const second = openCase("fixture-contact-2", true);
  const select = byLabel(second, "select", copy.qualification) as HostNode | undefined;
  expect(select?.props.value).toBe("client");
  expect(pageText(second)).not.toContain(copy.saved);
  expect(pageText(second)).toContain(copy.qualification + " : " + copy.values.client);
  expect(pageText(second)).toContain("beta@example.invalid");

  // Une erreur de la fiche précédente ne suit pas non plus la nouvelle fiche.
  fixture.fail.set("editQualification", "PROSPECTION_UNAVAILABLE");
  change(byLabel(second, "select", copy.qualification), "prospect");
  click(button(render({ contacts: fixture.contacts }), copy.save));
  expect(pageText(render({ contacts: fixture.contacts }))).toContain(copy.error);
  // La fiche précédente garde sa qualification (client) et ne porte plus l'erreur.
  const third = openCase("fixture-contact-1", true);
  expect(pageText(third)).not.toContain(copy.error);
  expect((byLabel(third, "select", copy.qualification) as HostNode | undefined)?.props.value).toBe("client");
});

test("un collaborateur voit la qualification sans pouvoir la modifier", () => {
  const copy = prospectCrmCopy.fr;
  fixture.details.set("fixture-contact-1", {
    ...DETAILS[0]!, record: { ...DETAILS[0]!.record!, owner: false, colleague: "fixture-admin-1" },
  });
  const nodes = openCase();
  expect((byLabel(nodes, "select", copy.qualification) as HostNode | undefined)?.props.disabled).toBe(true);
  expect((button(nodes, copy.save)?.props.disabled)).toBe(true);
  expect(pageText(nodes)).toContain(copy.notOwner);
  expect(pageText(nodes)).toContain(copy.values.prospect);
});

test("la fiche rendue en HTML statique ne laisse fuir aucune donnée de test", () => {
  const html = renderToStaticMarkup(<ProspectCRM contacts={CONTACTS} />);
  expect(html).toContain("Dossiers partagés");
  // Aucune fiche n'est ouverte : aucun détail, aucune note, aucun historique.
  expect(html).not.toContain("Qualification du contact");
  expect(html).not.toContain("Activité récente");
});
