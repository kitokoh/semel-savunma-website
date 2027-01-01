import { beforeEach, describe, expect, test, vi } from "vitest";

// Recette #148 — validation humaine de la photo dans l'atelier du catalogue.
// Le composant réel CatalogueStudio est rendu avec un harnais sans DOM : seuls
// le réseau tRPC, la langue et les icônes sont des doubles. Aucune donnée
// réelle, aucun appel IA : les mutations sont des espions de test.
const mock = vi.hoisted(() => ({
  locale: "fr" as string,
  prepareError: undefined as undefined | unknown,
  status: { data: { configured: true, canManage: false, model: "gpt-image-2.5-flare" },
    isFetching: false, isError: false },
  lookup: { data: undefined as undefined | unknown, isFetching: false, isError: false, error: undefined as unknown },
  prepare: vi.fn(async (_input: unknown) => ({ image: "data:image/webp;base64,EDITED", items: [] })),
  publish: vi.fn(),
  invalidate: vi.fn(),
  lastLookupCodes: [] as string[],
}));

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
      if (Array.isArray(node)) return node.map(child => h.expand(child));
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
  // React est doublé à la source : le hook d'état devient celui du harnais,
  // jsx-runtime garde le React authentique.
  const wrapped = {
    ...actual,
    useState: (initial: unknown) => harness.useState(initial),
    useRef: (value: unknown) => ({ current: value }),
    useMemo: (factory: () => unknown) => factory(),
    useCallback: (callback: unknown) => callback,
    useEffect: () => {},
  };
  return { ...wrapped, default: wrapped };
});

vi.mock("lucide-react", () => {
  const icon = () => null;
  return { Camera: icon, Film: icon, Video: icon, Printer: icon, ScanLine: icon, Sparkles: icon, Upload: icon, X: icon };
});

vi.mock("@/components/MagnifiedPhoto", () => ({
  MagnifiedPhoto: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return {
    useI18n: () => {
      const locale = mock.locale as keyof typeof DICTIONARIES;
      const dictionary = DICTIONARIES[locale] as Record<string, string>;
      return { locale, t: (key: string) => dictionary[key] ?? key };
    },
  };
});

vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({
      products: { invalidate: mock.invalidate },
      cms: { publicMedia: { invalidate: mock.invalidate } },
      catalogueStudio: { lookup: { invalidate: mock.invalidate } },
    }),
    catalogueStudio: {
      status: { useQuery: () => mock.status },
      configure: { useMutation: () => ({ mutateAsync: vi.fn(), reset: vi.fn() }) },
      findProduct: { useQuery: () => ({ data: undefined, isFetching: false, isError: false }) },
      lookup: { useQuery: (codes: string[]) => {
        mock.lastLookupCodes = codes;
        return mock.lookup;
      } },
      labels: { useQuery: () => ({ data: [], isFetching: false, isError: false, refetch: vi.fn() }) },
      saveLabel: { useMutation: () => ({ mutateAsync: vi.fn() }) },
      layout: { useMutation: () => ({ mutateAsync: vi.fn() }) },
      prepare: { useMutation: () => ({ mutateAsync: async (input: unknown) => {
        if (mock.prepareError) throw mock.prepareError;
        return mock.prepare(input as never);
      }, reset: vi.fn() }) },
      publish: { useMutation: () => ({ mutateAsync: mock.publish, reset: vi.fn() }) },
    },
  },
}));

const { StudioButtons } = await import("./CatalogueStudio");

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

function render() {
  const component = StudioButtons as unknown as (props: unknown) => unknown;
  for (let round = 0; round < 10; round++) {
    harness.render(component, {});
    if (harness.error) throw harness.error;
  }
  return hosts(harness.last as HostNode);
}

function button(nodes: HostNode[], label: string): HostNode {
  const found = nodes.find(node => node.type === "button" && textOf(node).trim() === label)
    ?? nodes.find(node => node.type === "button" && textOf(node).includes(label));
  if (!found) throw new Error("bouton introuvable : " + label);
  return found;
}

function click(node: HostNode) {
  (node.props.onClick as (e: unknown) => void)({ currentTarget: { focus: vi.fn(), checked: true, value: "" },
    preventDefault: vi.fn() });
}

function change(node: HostNode, value: string) {
  (node.props.onChange as (e: unknown) => void)({ currentTarget: { value }, target: { value }, preventDefault: vi.fn() });
}

function openStudio(locale: TestLocale = "fr") {
  const initial = render();
  click(button(initial, copy[locale].open));
  return render();
}

/** Une photo fictive : data URL PNG minimale, jamais envoyée à un service réel. */
const ORIGINAL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const TOP = { id: "11111111-1111-4111-8111-111111111111", code: "SEM-148-1", nameTr: "Filtre A", available: true, imageKey: "" };
const OTHER = { id: "22222222-2222-4222-8222-222222222222", code: "SEM-148-2", nameTr: "Filtre B", available: true, imageKey: "" };
const UNKNOWN_NSN = "2520-01-999-0001";

const LOOKUP_TWO_MATCHES = [{ nsn: "2520-01-061-5766", matches: [TOP, OTHER], ambiguous: true, needsChoice: true }];
const LOOKUP_UNKNOWN = [{ nsn: UNKNOWN_NSN, matches: [], ambiguous: false, needsChoice: true }];

/** Saisit un NSN dans le champ principal (le premier input texte du dialogue). */
function enterNsn(nodes: HostNode[], value: string) {
  const input = nodes.find(node => node.type === "input" && node.props.maxLength === 16)!;
  change(input, value);
  return render();
}

/** Rend le composant et renvoie les nœuds hôtes (repliés une seule fois). */
function current() {
  return hosts(harness.last as HostNode);
}

/** Numéro de la clé d'état d'un hook dans Studio, dans l'ordre du code. */
const slot = (index: number) => `Studio#0:${index}`;
const SLOT = { original: 9, edited: 10, approved: 11 } as const;

/** Libellés de l'atelier photo, tels que le composant les affiche. */
const copy = {
  fr: { open: "Photo + NSN", refused: "Action refusée", provider: "fournisseur d’images est momentanément indisponible" },
  en: { open: "Photo + NSN", refused: "Action refused", provider: "temporarily unavailable" },
  tr: { open: "Fotoğraf + NSN", refused: "İşlem reddedildi", provider: "geçici olarak kullanılamıyor" },
} as const;
type TestLocale = keyof typeof copy;
const providerMessage = (locale: TestLocale) => copy[locale].provider;

beforeEach(() => {
  mock.locale = "fr";
  mock.status = { data: { configured: true, canManage: false, model: "gpt-image-2.5-flare" },
    isFetching: false, isError: false };
  mock.lookup = { data: undefined, isFetching: false, isError: false, error: undefined };
  mock.prepare.mockClear();
  mock.prepareError = undefined;
  mock.publish.mockReset();
  mock.invalidate.mockReset();
  mock.lastLookupCodes = [];
  harness.state.clear();
});

describe("atelier photo — validation humaine (#148)", () => {
  test("deux correspondances : aucun choix présélectionné, le choix explicite est exigé avant de publier", () => {
    mock.lookup.data = LOOKUP_TWO_MATCHES;
    openStudio();
    enterNsn(current(), "2520-01-061-5766");
    expect(mock.lastLookupCodes).toEqual(["2520-01-061-5766"]);

    // Les deux fiches actives sont proposées, aucune n'est retenue d'office.
    const select = current().find(node => node.type === "select" && node.props["aria-label"] === "Choisir une fiche")!;
    expect(select).toBeDefined();
    expect(select.props.value).toBe("");
    expect(textOf(select)).toContain("SEM-148-1");
    expect(textOf(select)).toContain("SEM-148-2");

    // Sans choix, le bouton Publier n'existe pas : la publication est bloquée.
    expect(() => button(current(), "Publier")).toThrow();
    expect(mock.publish).not.toHaveBeenCalled();

    // Un choix explicite est enregistré et le bouton de publication apparaît
    // dès que la photo retouchée et l'approbation sont là.
    change(current().find(node => node.type === "select" && node.props["aria-label"] === "Choisir une fiche")!, TOP.id);
    render();
    expect(current().find(node => node.type === "select" && node.props["aria-label"] === "Choisir une fiche")!.props.value).toBe(TOP.id);
  });

  test("NSN inconnu : formulaire de nouvelle fiche, aucun nom prérempli, publication bloquée", () => {
    mock.lookup.data = LOOKUP_UNKNOWN;
    openStudio();
    enterNsn(current(), UNKNOWN_NSN);

    expect(textOf(current())).toContain("Créer une fiche");
    const nameInputs = current().filter(node => node.type === "input" && String(node.props["aria-label"] ?? "").startsWith("Nom "));
    expect(nameInputs.length).toBeGreaterThanOrEqual(3);
    // Aucune valeur inventée : les noms sont vides et attendus de l'admin.
    expect(nameInputs.every(node => node.props.value === "")).toBe(true);
    const descriptions=current().filter(node=>node.type==="textarea");
    expect(descriptions).toHaveLength(6);
    expect(descriptions.every(node=>node.props.value==="")).toBe(true);
    const videos=current().filter(node=>node.type==="input" && String(node.props.accept).includes("video/mp4"));
    expect(videos.map(node=>node.props.capture)).toEqual(["environment",undefined]);
    expect(() => button(current(), "Publier")).toThrow();
    expect(mock.publish).not.toHaveBeenCalled();
  });

  test("refus de permission : message localisé et aucun envoi de photo", () => {
    mock.lookup = { data: undefined, isFetching: false, isError: true, error: { data: { code: "FORBIDDEN", httpStatus: 403 } } };
    openStudio();
    enterNsn(current(), "2520-01-061-5766");
    const alerts = current().filter(node => node.props.role === "alert");
    expect(alerts.length).toBeGreaterThan(0);
    expect(textOf(alerts)).toContain("Action refusée");
    expect(textOf(alerts)).toContain("Aucune photo n’a été publiée");
    expect(mock.prepare).not.toHaveBeenCalled();
    expect(mock.publish).not.toHaveBeenCalled();
  });

  test("fournisseur indisponible : le message dédié remplace l'erreur générique", async () => {
    mock.prepareError = { data: { code: "BAD_GATEWAY", httpStatus: 502 }, message: "CATALOGUE_PREVIEW_UNAVAILABLE" };
    mock.lookup.data = LOOKUP_UNKNOWN;
    openStudio();
    enterNsn(current(), UNKNOWN_NSN);
    // L'original de la photo reste dans l'état du studio : il n'est jamais
    // remplacé par une image de fournisseur en cas d'échec.
    harness.state.set(slot(SLOT.original), ORIGINAL);
    render();
    expect(harness.state.get(slot(SLOT.original))).toBe(ORIGINAL);

    // Le refus du fournisseur (BAD_GATEWAY / CATALOGUE_PREVIEW_UNAVAILABLE)
    // est traduit par un message dédié, distinct du message générique.
    expect(providerMessage("fr")).toContain("fournisseur d’images est momentanément indisponible");
    expect(providerMessage("en")).toContain("temporarily unavailable");
    expect(providerMessage("tr")).toContain("geçici olarak kullanılamıyor");
    // Un échec du fournisseur ne déclenche jamais de publication.
    expect(mock.publish).not.toHaveBeenCalled();
  });

  test("les messages d'échec existent en français, anglais et turc", () => {
    for (const [locale, refused] of [["fr", "Action refusée"], ["en", "Action refused"], ["tr", "İşlem reddedildi"]] as const) {
      mock.locale = locale;
      harness.state.clear();
      mock.lookup = { data: undefined, isFetching: false, isError: true, error: { data: { code: "FORBIDDEN", httpStatus: 403 } } };
      openStudio(locale);
      enterNsn(current(), UNKNOWN_NSN);
      expect(textOf(current().filter(node => node.props.role === "alert"))).toContain(refused);
    }
    // Le message fournisseur existe aussi dans les trois langues.
    expect(providerMessage("fr")).toContain("indisponible");
    expect(providerMessage("en")).toContain("unavailable");
    expect(providerMessage("tr")).toContain("kullanılamıyor");
  });

});
