/**
 * FI · #158 — récapitulatif mobile de la demande de devis.
 *
 * Histoire fictive uniquement : références SEM-9xxx, aucun compte réel, aucun
 * envoi. Le dépôt n'a ni jsdom ni @testing-library (cf. vitest.config.ts) :
 * les règles pures sont vérifiées directement, et le rendu du composant est
 * contrôlé par `renderToStaticMarkup` sur un état React minimal.
 */
import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import {
  MAX_LINE_QUANTITY,
  MAX_ORDER_LINES,
  MIN_LINE_QUANTITY,
  MIN_ORDER_LINES,
  QUOTE_DECISION_COPY,
  SUMMARY_LOCALES,
  basketTotal,
  clampQuantity,
  createSubmitGuard,
  publicSummaryFields,
  quoteDecisionCopy,
  summarizeBasket,
  summaryLines,
  type BasketEntry,
} from "./quoteSummary";
import NewOrder from "./NewOrder";

// ── Règles pures ────────────────────────────────────────────────────────────
describe("bornes du récapitulatif", () => {
  const productIds = Array.from({ length: 60 }, (_, index) => `fictif-${index + 1}`);
  const line = (index: number, quantity = 2): BasketEntry => ({ productId: productIds[index], quantity });

  it("refuse un panier vide et une seule ligne, accepte exactement 2 lignes", () => {
    expect(summarizeBasket({ lines: [], knownIds: productIds }).state).toBe("empty");
    const one = summarizeBasket({ lines: [line(0)], knownIds: productIds });
    expect(one.state).toBe("tooFew");
    expect(one.canDecide).toBe(false);
    expect(one.messageKey).toBe("quote.summaryMinLines");

    const two = summarizeBasket({ lines: [line(0), line(1)], knownIds: productIds });
    expect(two.state).toBe("ready");
    expect(two.canDecide).toBe(true);
    expect(two.lineCount).toBe(MIN_ORDER_LINES);
    expect(two.messageKey).toBeNull();
  });

  it("accepte 50 lignes et refuse 51", () => {
    const fifty = summarizeBasket({
      lines: Array.from({ length: MAX_ORDER_LINES }, (_, index) => line(index)),
      knownIds: productIds,
    });
    expect(fifty.state).toBe("ready");
    expect(fifty.canDecide).toBe(true);
    expect(fifty.lineCount).toBe(50);

    const fiftyOne = summarizeBasket({
      lines: Array.from({ length: MAX_ORDER_LINES + 1 }, (_, index) => line(index)),
      knownIds: productIds,
    });
    expect(fiftyOne.state).toBe("tooMany");
    expect(fiftyOne.canDecide).toBe(false);
    expect(fiftyOne.messageKey).toBe("acc.orderLimit");
  });

  it("bloque tant qu'une fiche n'est pas chargée ou que le chargement court", () => {
    const missing = summarizeBasket({ lines: [line(0), line(1), { productId: "inconnu", quantity: 3 }], knownIds: productIds });
    expect(missing.state).toBe("missing");
    expect(missing.missingCount).toBe(1);
    expect(missing.canDecide).toBe(false);

    const loading = summarizeBasket({ lines: [line(0), line(1)], knownIds: productIds, loading: true });
    expect(loading.state).toBe("loading");
    expect(loading.canDecide).toBe(false);
  });

  it("borne chaque quantité à [1, 9999] et cumule le total", () => {
    expect(clampQuantity(0)).toBe(MIN_LINE_QUANTITY);
    expect(clampQuantity(-8)).toBe(1);
    expect(clampQuantity(12.9)).toBe(12);
    expect(clampQuantity(99999)).toBe(MAX_LINE_QUANTITY);
    expect(clampQuantity(Number.NaN)).toBe(1);
    expect(basketTotal([{ productId: "a", quantity: 2 }, { productId: "b", quantity: 3 }])).toBe(5);
  });
});

describe("garde anti-double-clic", () => {
  it("n'autorise qu'un seul envoi en vol, puis se relâche", () => {
    const guard = createSubmitGuard();
    expect(guard.acquire()).toBe(true);
    expect(guard.busy).toBe(true);
    expect(guard.acquire()).toBe(false); // second clic ignoré
    guard.release();
    expect(guard.busy).toBe(false);
    expect(guard.acquire()).toBe(true); // nouvelle tentative possible
  });
});

describe("récapitulatif sans prix privé", () => {
  it("ne conserve que référence, nom et quantité — tout prix est écarté", () => {
    const row = {
      productId: "fictif-1",
      code: "SEM-9001",
      name: "Filtre à huile",
      quantity: 4,
      // Champs de prix qui ne doivent jamais atteindre l'écran ni une preuve.
      quotationUnitPrice: "999.00",
      publicPrice: { amount: "10.00", currency: "EUR" },
      costPrice: "3.00",
    };
    const fields = publicSummaryFields(row);
    expect(fields).toEqual({ productId: "fictif-1", code: "SEM-9001", name: "Filtre à huile", quantity: 4 });
    expect(JSON.stringify(fields)).not.toContain("999.00");
    expect(Object.keys(fields).sort()).toEqual(["code", "name", "productId", "quantity"]);

    const lines = summaryLines(
      [{ productId: "fictif-1", quantity: 4 }],
      new Map([["fictif-1", row]]),
      (product) => String(product.name),
    );
    expect(lines).toEqual([{ productId: "fictif-1", code: "SEM-9001", name: "Filtre à huile", quantity: 4 }]);
  });
});

// ── Libellés des six langues ────────────────────────────────────────────────
describe("décision « Demande de devis » dans les six langues", () => {
  it("couvre tr, fr, en, ar, ru et uk, sans mélange d'alphabets", () => {
    expect([...SUMMARY_LOCALES]).toEqual([...LOCALES]);
    const fr = QUOTE_DECISION_COPY.fr;
    for (const locale of SUMMARY_LOCALES) {
      const copy = quoteDecisionCopy(locale);
      for (const key of Object.keys(fr) as (keyof typeof fr)[]) {
        expect(copy[key].trim().length, `${locale}.${key}`).toBeGreaterThan(3);
      }
      expect(copy.decisionQuote).toBe(QUOTE_DECISION_COPY[locale].decisionQuote);
    }
    // Arabe : écriture arabe et RTL, comme les autres libellés arabes du site.
    expect(QUOTE_DECISION_COPY.ar.decisionQuote).toMatch(/[\u0600-\u06FF]/);
    expect(QUOTE_DECISION_COPY.ar.privatePriceNotice).toMatch(/[\u0600-\u06FF]/);
    // Russe et ukrainien : cyrillique.
    expect(QUOTE_DECISION_COPY.ru.decisionQuote).toMatch(/[\u0400-\u04FF]/);
    expect(QUOTE_DECISION_COPY.uk.decisionQuote).toMatch(/[\u0400-\u04FF]/);
    // Aucun montant, aucune devise dans la décision.
    for (const locale of SUMMARY_LOCALES) {
      expect(JSON.stringify(QUOTE_DECISION_COPY[locale])).not.toMatch(/\d+[.,]\d{2}|EUR|USD|TRY|TL\b/);
    }
  });

  it("retombe sur le français pour une langue non publiée", () => {
    expect(quoteDecisionCopy("es").decisionQuote).toBe(QUOTE_DECISION_COPY.fr.decisionQuote);
  });
});

// ── Rendu du composant (état React minimal, pas de DOM de test) ─────────────
const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  search: "",
  basket: [] as BasketEntry[],
  products: [] as Record<string, unknown>[],
  byIds: [] as Record<string, unknown>[],
  productsError: false,
  loading: false,
  pending: false,
  calls: [] as { procedure: string; input: unknown }[],
  hold: false,
  deferred: [] as { resolve: () => void; reject: (error: { message?: string }) => void }[],
  callbacks: {} as Record<string, { onSuccess?: (data: { reference: string }) => void; onError?: (error: { message?: string }) => void } | undefined>,
}));

const store = vi.hoisted(() => ({
  lines: [] as BasketEntry[],
  read: () => store.lines,
  write: (lines: BasketEntry[]) => { store.lines = lines; },
}));

vi.mock("@/lib/basket", () => ({
  getBasket: () => store.read(),
  addToBasket: (productId: string, quantity = 1) => {
    const lines = store.read();
    const existing = lines.find((line) => line.productId === productId);
    if (existing) existing.quantity = Math.min(9999, existing.quantity + quantity);
    else lines.push({ productId, quantity });
    store.write(lines);
  },
  setQuantity: (productId: string, quantity: number) => {
    const line = store.read().find((entry) => entry.productId === productId);
    if (line) line.quantity = Math.max(1, Math.min(9999, Math.trunc(quantity) || 1));
  },
  removeFromBasket: (productId: string) => store.write(store.read().filter((line) => line.productId !== productId)),
  clearBasket: () => store.write([]),
}));

vi.mock("@/_core/trpc", () => {
  // Le hook est appelé à chaque rendu : le scénario pose donc ses options ici,
  // comme le ferait React Query (le dernier `useMutation` gagne).
  const mutation = (procedure: string) => ({
    // Le composant appelle `useMutation()` sans argument puis passe ses
    // callbacks au `mutate(input, { onSuccess, onError })`, comme tRPC React.
    useMutation: (options?: { onSuccess?: (data: { reference: string }) => void; onError?: (error: { message?: string }) => void }) => {
      model.callbacks[procedure] = options;
      return ({
      isPending: model.pending,
      isError: false,
      error: null,
      mutate: (input: unknown, callbacks?: { onSuccess?: (data: { reference: string }) => void; onError?: (error: { message?: string }) => void }) => {
        const latest = callbacks ?? options;
        model.callbacks[procedure] = latest;
        model.calls.push({ procedure, input });

        if (!model.hold) {
          model.pending = false;
          options?.onSuccess?.({ reference: "DEV-2026-FICTIF" });
          return;
        }
        model.pending = true;
        model.deferred.push({
          resolve: () => {
            model.pending = false;
            (model.callbacks[procedure] ?? options)?.onSuccess?.({ reference: "DEV-2026-FICTIF" });
          },
          reject: (error) => {
            model.pending = false;
            (model.callbacks[procedure] ?? options)?.onError?.(error);
          },
        });
      },
    });
    },
  });
  return {
    trpc: {
      products: {
        paged: { useQuery: () => ({ data: { items: model.products, total: model.products.length, page: 1, pageSize: 24 }, isLoading: model.loading, isError: model.productsError, isSuccess: !model.productsError, refetch: vi.fn() }) },
        byIds: { useQuery: () => ({ data: model.byIds, isLoading: false, isError: false, refetch: vi.fn() }) },
      },
      quotes: { mineByEmail: { useQuery: () => ({ data: [], isLoading: false, isError: false }) } },
      commercialFlow: { request: mutation("request"), requestPublic: mutation("requestPublic") },
      storefrontActivity: { record: { useMutation: () => ({ mutate: vi.fn() }) } },
      useUtils: () => ({ commercialFlow: { mine: { invalidate: vi.fn() } } }),
    },
  };
});
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: { id: "u-fictif", email: "client@exemple.test", name: "Client Fictif" }, isLoading: false }) }));
vi.mock("wouter", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) => <a href={href} {...rest}>{children}</a>,
  useSearch: () => model.search,
}));
vi.mock("@/i18n/I18nProvider", () => ({
  pickLocalized: (row: Record<string, unknown>, base: string) => String(row[`${base}Fr`] ?? row[base] ?? ""),
  useI18n: () => ({
    locale: model.locale,
    dir: model.locale === "ar" ? "rtl" : "ltr",
    t: (key: string) => (DICTIONARIES[model.locale] as Record<string, string>)[key] ?? key,
  }),
}));
vi.mock("./ClientDashboard", () => ({ AccountShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/ui-kit", () => ({ Spinner: ({ label }: { label?: string }) => <p>{label}</p> }));
vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));
vi.mock("@/components/ProductVisual", () => ({ ProductVisual: () => null }));

// État React conservé entre les rendus.
type Slot = { value: unknown; initial: unknown; deps?: unknown[] };
const slots = new Map<string, Slot>();
let cursor = 0;
let path = "root";
let currentComponent = "";
let currentOccurrence = 0;
let scheduledEffects: (() => void)[] = [];
const keyOf = () => `${path}/${currentComponent}#${currentOccurrence}:${cursor++}`;

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  const useRef = (initial: unknown) => {
    const key = keyOf();
    let slot = slots.get(key);
    if (!slot) { slot = { value: { current: initial }, initial }; slots.set(key, slot); }
    return slot.value;
  };
  // `useState` hors arbre : une clé par emplacement de hook dans le rendu courant.
  const useMemo = (factory: () => unknown) => factory();
  return {
    ...actual,
    useRef,
    useMemo,
    useCallback: (callback: unknown) => callback,
    useState: (initial: unknown) => {
      const key = keyOf();
      let slot = slots.get(key);
      if (!slot) {
        slot = { value: typeof initial === "function" ? (initial as () => unknown)() : initial, initial };
        slots.set(key, slot);
      }
      const set = (next: unknown) => {
        slot!.value = typeof next === "function" ? (next as (old: unknown) => unknown)(slot!.value) : next;
      };
      return [slot.value, set];
    },
    useEffect: (effect: () => void, deps?: unknown[]) => {
      const key = keyOf();
      const slot = slots.get(key);
      const changed = !slot || !deps || !slot.deps
        || deps.length !== slot.deps.length
        || deps.some((value, index) => !Object.is(value, slot.deps![index]));
      if (!changed) return;
      slots.set(key, { value: slot?.value, initial: slot?.initial, deps: deps ? [...deps] : undefined });
      scheduledEffects.push(effect);
    },
  };
});

type HostNode = { type: string; props: Record<string, unknown> & { children?: unknown } };
const FRAGMENT = Symbol.for("react.fragment");

function expand(node: unknown, where: string, rank: Map<string, number>): unknown {
  if (node === null || node === undefined || typeof node === "boolean") return node;
  if (typeof node === "string" || typeof node === "number") return node;
  if (Array.isArray(node)) return node.map((child, index) => expand(child, `${where}[${index}]`, rank));
  const element = node as { type?: unknown; props?: Record<string, unknown> };
  if (typeof element !== "object" || !("type" in element)) return node;
  const type = element.type;
  if (type === FRAGMENT) return expand(element.props?.children, where, rank);
  if (typeof type === "function") {
    const name = (type as { name?: string }).name || "anon";
    const occurrence = rank.get(name) ?? 0;
    rank.set(name, occurrence + 1);
    const childPath = `${where}/${name}#${occurrence}`;
    const saved = { cursor, path, currentComponent, currentOccurrence };
    cursor = 0;
    path = childPath;
    currentComponent = name;
    currentOccurrence = occurrence;
    try {
      return expand((type as (props: unknown) => unknown)(element.props ?? {}), childPath, rank);
    } finally {
      cursor = saved.cursor;
      path = saved.path;
      currentComponent = saved.currentComponent;
      currentOccurrence = saved.currentOccurrence;
    }
  }
  const props = element.props ?? {};
  return { ...element, props: { ...props, children: expand(props.children, where, rank) } };
}

function renderTree(): unknown {
  let out: unknown = null;
  for (let round = 0; round < 8; round++) {
    const rank = new Map<string, number>();
    out = expand(createElement(NewOrder), "root", rank);
    const effects = scheduledEffects;
    scheduledEffects = [];
    if (!effects.length) break;
    for (const effect of effects) effect();
  }
  return out;
}

function hosts(node: unknown, out: HostNode[] = []): HostNode[] {
  if (node === null || node === undefined || typeof node !== "object") return out;
  if (Array.isArray(node)) { for (const child of node) hosts(child, out); return out; }
  if (!("props" in (node as HostNode))) return out;
  const host = node as HostNode;
  if (typeof host.type !== "string") return out;
  out.push(host);
  hosts(host.props.children, out);
  return out;
}

function textOf(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "object" && "props" in (node as HostNode)) return textOf((node as HostNode).props.children);
  return "";
}

const screen = () => hosts(renderTree());
const screenText = () => textOf(renderTree());

function button(nodes: HostNode[], label: string): HostNode {
  const exact = nodes.find((node) => node.type === "button" && textOf(node).trim() === label);
  const found = exact ?? nodes.find((node) => node.type === "button" && textOf(node).includes(label));
  if (!found) throw new Error(`bouton introuvable : ${label}`);
  return found;
}

const flush = async () => { await Promise.resolve(); await Promise.resolve(); };

const FICTIVE_PRODUCTS = [1, 2, 3].map((n) => ({
  id: `fictif-0000-4000-8000-00000000000${n}`,
  code: `SEM-900${n}`,
  stockCode: `SEM-900${n}`,
  nsn: null,
  imageKey: `/images/products/fictif-${n}.jpg`,
  category: "mecanique",
  nameFr: `Pièce fictive ${n}`,
  nameAr: `قطعة ${n}`,
  // Prix public et minimum de commande : le récapitulatif ne doit afficher ni
  // l'un ni l'autre — seule la quantité minimale est une contrainte de saisie.
  publicPrice: { amount: "10.00", currency: "EUR", sampleAmount: "7.50", minQty: 3 },
  minOrderQty: 3,
}));

beforeEach(() => {
  model.locale = "fr";
  model.search = "?quote=1";
  model.basket = [{ productId: "fictif-0000-4000-8000-000000000001", quantity: 2 }, { productId: "fictif-0000-4000-8000-000000000002", quantity: 3 }];
  store.lines = model.basket.map((line) => ({ ...line }));
  model.products = FICTIVE_PRODUCTS;
  model.byIds = FICTIVE_PRODUCTS;
  model.productsError = false;
  model.loading = false;
  model.pending = false;
  model.calls = [];
  model.hold = false;
  model.deferred = [];
  model.callbacks = {};
  slots.clear();
  cursor = 0;
  path = "root";
  currentComponent = "";
  currentOccurrence = 0;
  scheduledEffects = [];
  vi.stubGlobal("window", { addEventListener: vi.fn(), removeEventListener: vi.fn(), setTimeout: vi.fn(), clearTimeout: vi.fn(), location: { pathname: "/hesabim/yeni-siparis", search: model.search, hash: "" }, localStorage: { getItem: () => null } });
  vi.stubGlobal("document", { cookie: "", visibilityState: "visible", getElementById: () => null, querySelector: () => null, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("récapitulatif mobile du composant", () => {
  it("affiche les deux lignes, leurs quantités et le total, sans aucun prix", () => {
    const text = screenText();
    expect(text).toContain("Pièce fictive 1");
    expect(text).toContain("Pièce fictive 2");
    expect(text).toContain(QUOTE_DECISION_COPY.fr.summaryTitle);
    expect(text).toContain(QUOTE_DECISION_COPY.fr.decisionQuote);
    expect(text).toContain(QUOTE_DECISION_COPY.fr.privatePriceNotice);
    // Aucun prix public ni privé dans le récapitulatif.
    expect(text).not.toContain("10.00");
    expect(text).not.toContain("7.50");
    expect(text).not.toContain("EUR");
    // La quantité minimale reste une contrainte de saisie, sans montant.
    expect(text).toContain("Commande minimum : 3");
  });

  it("bloque la décision avec une seule ligne et l'ouvre avec deux", () => {
    store.lines = [{ productId: "fictif-0000-4000-8000-000000000001", quantity: 2 }];
    renderTree();
    expect(button(screen(), QUOTE_DECISION_COPY.fr.decisionConfirm).props.disabled).toBe(true);
    expect(screenText()).toContain(QUOTE_DECISION_COPY.fr.summaryMinLines);

    // Deuxième ligne : la garde se relâche après un rendu complet (effets compris).
    store.lines = [{ productId: "fictif-0000-4000-8000-000000000001", quantity: 2 }, { productId: "fictif-0000-4000-8000-000000000002", quantity: 3 }];
    slots.clear();
    cursor = 0;
    scheduledEffects = [];
    renderTree();
    const two = screen();
    expect(button(two, QUOTE_DECISION_COPY.fr.decisionConfirm).props.disabled).toBe(false);
  });

  it("un double clic ne produit qu'un seul envoi et le panier est vidé au succès", async () => {
    model.hold = true;
    const nodes = screen();
    const form = nodes.find((node) => node.type === "form")!;
    const onSubmit = form.props.onSubmit as (event: unknown) => void;

    onSubmit({ preventDefault: vi.fn() });
    onSubmit({ preventDefault: vi.fn() }); // second clic pendant le vol
    expect(model.calls.filter((call) => call.procedure === "request")).toHaveLength(1);

    // Le serveur accepte : une seule référence créée, le panier est vidé.
    model.deferred[0].resolve();
    await flush();
    renderTree();
    expect(store.lines).toEqual([]);
    expect(screenText()).toContain("DEV-2026-FICTIF");
  });

  it("un refus serveur conserve le panier et permet de réessayer", async () => {
    model.hold = true;
    const nodes = screen();
    const form = nodes.find((node) => node.type === "form")!;
    (form.props.onSubmit as (event: unknown) => void)({ preventDefault: vi.fn() });

    model.deferred[0].reject({ message: "Un produit demandé n’est plus disponible dans le catalogue." });
    await flush();
    screen();
    // Panier intact : les deux lignes sont toujours là.
    expect(store.lines.map((line) => line.productId)).toEqual(["fictif-0000-4000-8000-000000000001", "fictif-0000-4000-8000-000000000002"]);
    expect(screenText()).toContain("Pièce fictive 1");

    // Nouvelle tentative possible : un seul envoi de plus.
    model.hold = false;
    const retryNodes = screen();
    const formAgain = retryNodes.find((node) => node.type === "form")!;
    (formAgain.props.onSubmit as (event: unknown) => void)({ preventDefault: vi.fn() });
    expect(model.calls.filter((call) => call.procedure === "request")).toHaveLength(2);
  });

  it("les six langues rendent la décision, y compris l'arabe en RTL", () => {
    for (const locale of SUMMARY_LOCALES) {
      model.locale = locale;
      const text = screenText();
      expect(text).toContain(quoteDecisionCopy(locale).decisionQuote);
      expect(text).toContain(quoteDecisionCopy(locale).summaryTitle);
    }
    model.locale = "ar";
    const html = renderToStaticMarkup(createElement(NewOrder));
    expect(html).toContain(QUOTE_DECISION_COPY.ar.decisionQuote);
    expect(html).toContain(QUOTE_DECISION_COPY.ar.summaryTitle);
  });
});
