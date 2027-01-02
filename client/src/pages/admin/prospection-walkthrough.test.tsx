import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import type { Locale } from "@/i18n/dictionary";
import AdminProspectionModule from "./AdminProspectionModule";
import AdminDefensePartsProspecting from "./AdminDefensePartsProspecting";
import { DEMO_EMAILS } from "./prospection-demo";
import { DEFENSE_PARTS_DEMO } from "./defense-parts-prospecting";
import { buildVoeuxSampleCsv, voeuxSampleFileName } from "./prospection-import-voeux";

// Recette du lot DQ : parcours découverte de la prospection et de la
// vérification des références. Le dépôt n'a pas de DOM de test : les écrans
// réels sont dépliés par un harnais d'état minimal, sans jsdom, et tous les
// services (tRPC, auth, i18n) sont simulés. Aucun appel réseau, aucune clé,
// aucune donnée client, aucun envoi.

const mock = vi.hoisted(() => ({
  locale: "fr" as Locale,
  user: { id: "fixture-admin", role: "admin" } as { id: string; role: string } | null,
  campaigns: [] as { id: string; name: string; brief: string | null; dailyLimit: number; sentToday: number; autoApprove: boolean }[],
  contacts: [] as Record<string, unknown>[],
  mutations: [] as string[],
}));

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return {
    useI18n: () => {
      const locale = mock.locale;
      const dictionary = DICTIONARIES[locale] as Record<string, string>;
      return { locale, dir: locale === "ar" ? "rtl" : "ltr", t: (key: string) => dictionary[key] ?? key };
    },
  };
});

vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: mock.user }) }));

vi.mock("./AdminDashboard", () => ({
  AdminShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

vi.mock("./ProspectionVeilleTab", () => ({ default: () => <div data-testid="veille" /> }));
vi.mock("./ProspectCRM", () => ({ default: () => <div data-testid="crm" /> }));

vi.mock("@/_core/trpc", () => {
  const query = (name: string) => () => {
    if (name === "listCampaigns") return { data: mock.campaigns, isLoading: false };
    if (name === "listContacts") return { data: mock.contacts, isLoading: false };
    return { data: undefined, isLoading: false };
  };
  const mutation = (name: string) => () => ({
    mutate: (input?: unknown) => { mock.mutations.push(name); void input; },
    isPending: false,
  });
  const names = [
    "createCampaign", "importContacts", "discover", "acceptCandidates", "generateDrafts", "editDraft",
    "approve", "reject", "schedule", "markReply", "unsubscribe", "updateCampaign", "discoverFromStock", "sendApproved",
  ];
  const prospection: Record<string, unknown> = {};
  for (const name of names) prospection[name] = { useMutation: mutation(name) };
  prospection.listCampaigns = { useQuery: query("listCampaigns") };
  prospection.listContacts = { useQuery: query("listContacts") };
  prospection.learning = { useQuery: query("learning") };
  return {
    trpc: {
      useUtils: () => ({ prospection: { listCampaigns: { invalidate: () => {} }, listContacts: { invalidate: () => {} } } }),
      prospection,
    },
  };
});

// ── Harnais : état conservé par position, composants réels dépliés ─────────
const harness = vi.hoisted(() => {
  const state = new Map<string, unknown>();
  const ranks = new Map<string, number>();
  const h = {
    cursor: 0,
    path: [] as string[],
    last: undefined as unknown,
    error: undefined as undefined | Error,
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
      ranks.clear();
      h.error = undefined;
      h.cursor = 0;
      h.path = [];
      try { h.last = h.expand(component(props)); } catch (error) { h.error = error as Error; }
      return h.last;
    },
  };
  return h;
});

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useState: (initial: unknown) => harness.useState(initial),
    useEffect: (effect: () => void) => { const [mounted, setMounted] = harness.useState(false); if (!mounted) { (setMounted as (value: boolean) => void)(true); effect(); } },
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

function render(component: (props: unknown) => unknown) {
  for (let round = 0; round < 6; round++) {
    harness.render(component, {});
    if (harness.error) throw harness.error;
  }
  return hosts(harness.last as HostNode);
}

function buttons(nodes: HostNode[], label: string) {
  return nodes.filter((node) => node.type === "button" && textOf(node).trim() === label);
}
function click(node: HostNode | undefined) {
  if (!node) throw new Error("élément cliquable introuvable");
  (node.props.onClick as (e: unknown) => void)({ preventDefault: vi.fn(), currentTarget: { value: "" } });
}
function type(node: HostNode | undefined, value: string) {
  if (!node) throw new Error("champ introuvable");
  (node.props.onChange as (e: unknown) => void)({ currentTarget: { value }, target: { value } });
}
function field(nodes: HostNode[], label: string) {
  return nodes.find((node) => node.type === "input" && node.props["aria-label"] === label)
    ?? nodes.find((node) => node.type === "input" && node.props.placeholder === label);
}
const pageText = (nodes: HostNode[]) => textOf(nodes);
const htmlOf = (Component: (props: unknown) => unknown) => renderToStaticMarkup(<>{Component({}) as ReactNode}</>);

afterEach(() => {
  vi.unstubAllGlobals();
  mock.locale = "fr";
  mock.user = { id: "fixture-admin", role: "admin" };
  mock.campaigns = [];
  mock.contacts = [];
  mock.mutations = [];
  harness.state.clear();
});

const prospectionPage = AdminProspectionModule as unknown as (props: unknown) => unknown;
const defensePage = AdminDefensePartsProspecting as unknown as (props: unknown) => unknown;

test("la page de prospection reste un écran protégé qui demande une campagne", () => {
  const nodes = render(prospectionPage);
  expect(pageText(nodes)).toContain("Prospection");
  expect(pageText(nodes)).toContain("Choisissez une campagne pour commencer.");
  expect(nodes.some((node) => node.type === "form")).toBe(false);
});

test("guide masquable : fermé par défaut, ouvert au clic, masqué au second clic", () => {
  let nodes = render(prospectionPage);
  expect(pageText(nodes)).not.toContain("Guide de la prospection");
  click(buttons(nodes, "Afficher le guide")[0]);
  nodes = render(prospectionPage);
  expect(pageText(nodes)).toContain("Guide de la prospection");
  expect(pageText(nodes)).toContain("Campagne");
  expect(pageText(nodes)).toContain("Plafond");
  click(buttons(nodes, "Masquer le guide")[0]);
  nodes = render(prospectionPage);
  expect(pageText(nodes)).not.toContain("Guide de la prospection");
  expect(mock.mutations).toEqual([]);
});

test("parcours découverte : deux adresses dont un doublon, sans envoi", () => {
  let nodes = render(prospectionPage);
  click(buttons(nodes, "Afficher le guide")[0]);
  nodes = render(prospectionPage);
  click(buttons(nodes, "Essayer avec un exemple fictif")[0]);
  nodes = render(prospectionPage);
  const text = pageText(nodes);
  expect(text).toContain(DEMO_EMAILS.kept);
  expect(text).toContain("Adresse retenue");
  expect(text).toContain("Doublon écarté");
  expect(text).toContain("Démonstration locale");
  // Plafond : rien ne part, le compteur suit la saisie.
  type(field(nodes, "Envois déjà comptés aujourd’hui"), "50");
  nodes = render(prospectionPage);
  expect(pageText(nodes)).toContain("Rien ne partirait");
  // La démonstration n’a déclenché aucune mutation et n’écrit rien.
  expect(mock.mutations).toEqual([]);
  expect(harness.state.get("root")).toBeUndefined();
});

test("la démonstration est traduite dans les six langues", () => {
  for (const [locale, label] of [["fr", "Essayer avec un exemple fictif"], ["en", "Try with a fictional example"], ["tr", "Kurgusal bir örnekle dene"], ["ar", "جرّب بمثال خيالي"], ["ru", "Попробовать на вымышленном примере"], ["uk", "Спробувати на вигаданому прикладі"]] as const) {
    mock.locale = locale;
    harness.state.clear();
    let nodes = render(prospectionPage);
    click(buttons(nodes, locale === "fr" ? "Afficher le guide" : locale === "en" ? "Show the guide" : locale === "tr" ? "Rehberi göster" : locale === "ar" ? "إظهار الدليل" : locale === "ru" ? "Показать руководство" : "Показати довідник")[0]);
    nodes = render(prospectionPage);
    click(buttons(nodes, label)[0]);
    nodes = render(prospectionPage);
    expect(pageText(nodes)).toContain(DEMO_EMAILS.kept);
  }
});

test("pièces : guide du choix de la source, masquable et traduit", () => {
  let nodes = render(defensePage);
  expect(pageText(nodes)).not.toContain("Guide du choix de la source");
  click(buttons(nodes, "Afficher le guide")[0]);
  nodes = render(defensePage);
  expect(pageText(nodes)).toContain("Guide du choix de la source");
  expect(pageText(nodes)).toContain("1. Choisir la source");
  expect(pageText(nodes)).toContain("3. Décider localement");
  click(buttons(nodes, "Masquer le guide")[0]);
  nodes = render(defensePage);
  expect(pageText(nodes)).not.toContain("Guide du choix de la source");
});

test("pièces : deux NSN égaux puis différents, mise en attente retrouvée", () => {
  let nodes = render(defensePage);
  const storage = new Map<string, string>();
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k,v) } });
  const inputs = () => render(defensePage).filter((node) => node.type === "input");
  type(inputs()[0], "2530-01-412-7788");
  type(inputs()[1], "2530014127788");
  nodes = render(defensePage);
  expect(pageText(nodes)).toContain("Les numéros concordent");
  expect(buttons(nodes, "Valider")[0]?.props.disabled).toBe(false);
  click(buttons(nodes, "Mettre en attente")[0]);
  nodes = render(defensePage);
  expect(pageText(nodes)).toContain("Décision enregistrée.");
  expect(pageText(nodes)).toContain("Historique des décisions");
  // Numéros différents : la validation est interdite.
  type(inputs()[0], "2530-01-412-7788");
  type(inputs()[1], "2530-01-412-7789");
  nodes = render(defensePage);
  expect(pageText(nodes)).toContain("Numéros différents");
  expect(buttons(nodes, "Valider")[0]?.props.disabled).toBe(true);
  expect(buttons(nodes, "Mettre en attente")[0]?.props.disabled).toBe(false);
});

test("pièces : la démonstration locale remplit deux NSN fictifs sans décision ni écriture", () => {
  const storage = new Map<string, string>();
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) } });
  let nodes = render(defensePage);
  click(buttons(nodes, "Afficher le guide")[0]);
  nodes = render(defensePage);
  click(buttons(nodes, "Essayer avec un exemple fictif")[0]);
  nodes = render(defensePage);
  const inputs = nodes.filter((node) => node.type === "input");
  expect(inputs[0]?.props.value).toBe(DEFENSE_PARTS_DEMO.requested);
  expect(inputs[1]?.props.value).toBe(DEFENSE_PARTS_DEMO.found);
  expect(pageText(nodes)).toContain("Exemple chargé");
  expect(pageText(nodes)).toContain("Aucune décision enregistrée");
  // Aucune écriture locale, aucune décision, aucune mutation.
  expect(storage.size).toBe(0);
  expect(pageText(nodes)).not.toContain("Décision enregistrée.");
  expect(mock.mutations).toEqual([]);
});

test("prospects et veille sur les pièces sont distingués dans les six langues", () => {
  for (const [locale, prospectsTitle, watchTitle] of [
    ["fr", "Prospection · prospects", "Veille · pièces détachées de défense"],
    ["en", "Prospecting · prospects", "Watch · defense spare parts"],
    ["tr", "Prospeksiyon · adaylar", "Takip · savunma yedek parçaları"],
    ["ar", "استكشاف الفرص · المرشحون", "المتابعة · قطع غيار الدفاع"],
    ["ru", "Поиск возможностей · кандидаты", "Мониторинг · запчасти для обороны"],
    ["uk", "Пошук можливостей · кандидати", "Моніторинг · запчастини для оборони"],
  ] as const) {
    mock.locale = locale;
    harness.state.clear();
    const prospects = render(prospectionPage);
    expect(pageText(prospects)).toContain(prospectsTitle);
    expect(pageText(prospects)).not.toContain("pièces détachées de défense");
    harness.state.clear();
    const watch = render(defensePage);
    expect(pageText(watch)).toContain(watchTitle);
    expect(pageText(watch)).toContain(locale === "fr" ? "Aucun prospect n’est créé ici." : locale === "en" ? "No prospects are created here." : locale === "tr" ? "Burada hiçbir aday oluşturulmaz." : locale === "ar" ? "لا يُنشأ أي مرشح هنا." : locale === "ru" ? "Кандидаты здесь не создаются." : "Кандидати тут не створюються.");
  }
});

test("pièces : la page ne publie rien et n’ajoute aucun client", () => {
  const html = htmlOf(defensePage);
  expect(html).not.toContain("<form");
  expect(html).toContain("Le suivi concerne les sources, pas leurs membres.");
  expect(html).toContain("La publication d’une fiche exige une confirmation distincte dans le catalogue.");
});

// ── Lot #180 · bilan des vœux avec un fichier chargé ────────────────────────
// Le fichier est l'exemple fictif du module vœux (adresses en .invalid),
// chargé dans l'aperçu puis relu par le bilan. Aucune mutation, aucun envoi.
const waitFor = async (check: () => boolean, rounds = 40) => {
  for (let i = 0; i < rounds; i++) {
    if (check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  return check();
};

const voeuxFile = () => new File(
  [new TextEncoder().encode(buildVoeuxSampleCsv())],
  voeuxSampleFileName(),
  { type: "text/csv" },
);

/** Charge l'exemple des vœux par le bouton de l'écran, puis attend le bilan. */
async function loadVoeuxSample(nodes: HostNode[], label = "Fichier exemple pour les vœux") {
  const button = buttons(nodes, label)[0];
  if (!button) throw new Error("bouton de l'exemple introuvable");
  (button.props.onClick as (e: unknown) => void)({ preventDefault: vi.fn(), currentTarget: { value: "" } });
  const ready = await waitFor(() => pageText(render(prospectionPage)).includes("data-voeux-bilan") || pageText(render(prospectionPage)).includes("lignes retenues") || pageText(render(prospectionPage)).includes("أسطر محفوظة"));
  expect(ready).toBe(true);
  return render(prospectionPage);
}

/** Sélectionne la campagne fictive dans le sélecteur, comme l'opérateur. */
function pickCampaign(nodes: HostNode[]) {
  const select = nodes.find((node) => node.type === "select");
  if (!select) throw new Error("sélecteur de campagne introuvable");
  (select.props.onChange as (e: unknown) => void)({ currentTarget: { value: "fixture-campagne" } });
}

test("#180 — le bilan des vœux s'affiche dès que l'exemple est chargé, sans envoi", async () => {
  mock.campaigns = [{ id: "fixture-campagne", name: "Campagne fictive", brief: null, dailyLimit: 50, sentToday: 0, autoApprove: false }];
  let nodes = render(prospectionPage);
  pickCampaign(nodes);
  nodes = render(prospectionPage);
  // Avant chargement : aucun bilan.
  expect(nodes.some((node) => node.props["data-voeux-bilan"] !== undefined)).toBe(false);

  nodes = await loadVoeuxSample(nodes);
  const text = pageText(nodes);
  // Bilan avant import : 4 retenues, 2 « ne pas contacter », 2 à vérifier,
  // 2 doublons, 1 adresse invalide, et jamais de consentement déduit.
  expect(text).toContain("Fichier exemple pour les vœux");
  expect(text).toContain("4 lignes retenues");
  expect(text).toContain("2 ne pas contacter");
  expect(text).toContain("2 consentement à vérifier");
  expect(text).toContain("2 doublons");
  expect(text).toContain("1 adresses invalides");
  expect(text).toContain("Aucune adresse n’est validée par la qualification.");
  expect(text).toContain("Données fictives uniquement");
  expect(nodes.some((node) => node.props["data-voeux-bilan"] !== undefined)).toBe(true);
  // L'aperçu montre les lignes écartées avec leur motif.
  expect(text).toContain("Lignes écartées (3)");
  // Aucune mutation d'import n'a été déclenchée par la lecture du fichier.
  expect(mock.mutations).toEqual([]);
});

test("#180 — le bilan chargé suit la langue de l'écran, arabe compris", async () => {
  mock.campaigns = [{ id: "fixture-campagne", name: "Campagne fictive", brief: null, dailyLimit: 50, sentToday: 0, autoApprove: false }];
  mock.locale = "ar";
  let nodes = render(prospectionPage);
  pickCampaign(nodes);
  nodes = render(prospectionPage);
  nodes = await loadVoeuxSample(nodes, "ملف مثال للتهاني");
  const text = pageText(nodes);
  expect(text).toContain("ملف مثال للتهاني");
  expect(text).toContain("لا تتواصل");
  expect(text).toContain("موافقة تحتاج تحققًا");
  expect(text).toContain("أسطر محفوظة");
  expect(mock.mutations).toEqual([]);
});

test("#180 — annuler l'import retire le bilan et ne déclenche aucune mutation", async () => {
  mock.campaigns = [{ id: "fixture-campagne", name: "Campagne fictive", brief: null, dailyLimit: 50, sentToday: 0, autoApprove: false }];
  let nodes = render(prospectionPage);
  pickCampaign(nodes);
  nodes = render(prospectionPage);
  nodes = await loadVoeuxSample(nodes);
  expect(pageText(nodes)).toContain("4 lignes retenues");

  click(buttons(nodes, "Annuler l’import")[0]);
  nodes = render(prospectionPage);
  // Le bilan et l'aperçu disparaissent de l'onglet Import.
  expect(pageText(nodes)).not.toContain("4 lignes retenues");
  expect(nodes.some((node) => node.props["data-voeux-bilan"] !== undefined)).toBe(false);
  expect(mock.mutations).toEqual([]);
});
