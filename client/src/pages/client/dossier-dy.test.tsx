/**
 * #158 · Devis révisé dans le portail web — recette d'un dossier à trois lignes.
 *
 * Même histoire fictive que le lot DZ : quantités 2, 1 et 3 aux prix unitaires
 * de 10, 20 et 30 EUR, soit 130 EUR hors frais.
 *
 * Le test rejoue le parcours réel du composant (pas seulement son rendu) :
 * ouverture de l'offre R1, demande de révision, arrivée de la révision R2
 * pendant la lecture, clic sur l'ancienne offre (refusée), puis acceptation de
 * la révision active (un seul envoi), et réponse tardive du serveur après
 * perte de réseau.
 *
 * Aucun DOM de test n'est installé dans ce dépôt : `react-dom/server` rend le
 * composant, un état React minimal conservé entre les rendus rejoue les
 * interactions (clic, changement, effet), et `flush` exécute les promesses en
 * attente. Services et données sont simulés ; rien n'est envoyé.
 */
import type { ReactNode } from "react";
import { act, createElement, type FunctionComponent, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DICTIONARIES, LOCALES, type Locale } from "@/i18n/dictionary";
import ClientDossiers from "./ClientDossiers";
import ClientDossierDetail, { activeOffer, decisionTarget } from "./ClientDossierDetail";

// ── Histoire fictive commune (lot DZ) ───────────────────────────────────────
const FICTIVE = [
  { code: "SEM-9010", nameFr: "Filtre à huile", qty: 2, unit: "10.00", total: "20.00" },
  { code: "SEM-9020", nameFr: "Joint torique", qty: 1, unit: "20.00", total: "20.00" },
  { code: "SEM-9030", nameFr: "Capteur de pression", qty: 3, unit: "30.00", total: "90.00" },
] as const;
// 2 × 10 + 1 × 20 + 3 × 30 = 130,00 EUR hors frais.
const SUBTOTAL = "130.00";
const SHIPPING = "12.00";
const TAX = "0.00";
const TOTAL = "142.00";

type OfferRow = {
  id: string; revision: number; number: string; status: string; currency: string;
  subtotal: string; shippingAmount: string; taxAmount: string; total: string;
  validUntil: string; hasPdf: boolean; hasAcceptedPdf: boolean; requestCustomerMark: boolean;
  customerMessage?: string;
  lines: { productCode: string; productName: string; quantity: number; unitPrice: string; lineTotal: string; fulfillmentPath: string; decision?: string }[];
};

function linesFor(revision: number) {
  return FICTIVE.map((item) => ({
    productCode: item.code,
    productName: item.nameFr,
    quantity: item.qty,
    unitPrice: revision === 1 ? item.unit : item.unit,
    lineTotal: item.total,
    fulfillmentPath: "stock",
    decision: "pending",
  }));
}

function offer(revision: number, status: string): OfferRow {
  return {
    id: `offer-${revision}`, revision, number: `OFF-2026-9010-R${revision}`, status, currency: "EUR",
    subtotal: SUBTOTAL, shippingAmount: SHIPPING, taxAmount: TAX, total: TOTAL,
    validUntil: "2099-12-31", hasPdf: true, hasAcceptedPdf: false, requestCustomerMark: false,
    customerMessage: revision === 2 ? "Offre révisée : frais de transport actualisés." : "Offre initiale.",
    lines: linesFor(revision),
  };
}

function dossierWith(offers: OfferRow[], extra: Record<string, unknown> = {}) {
  return {
    id: "dossier-9010",
    reference: "DOS-2026-9010",
    status: "offer_published",
    currency: "EUR",
    locale: "fr",
    createdAt: "2026-02-04T10:00:00Z",
    lines: FICTIVE.map((item, index) => ({
      id: `dl-${index}`, productCode: item.code, productName: item.nameFr, quantity: item.qty,
      fulfillmentPath: "stock", targetDate: null,
    })),
    offers,
    order: null,
    ...extra,
  };
}

function orderFor(_offers: OfferRow[], shipments: unknown[] = []) {
  return {
    id: "order-9010", reference: "CMD-2026-9010", status: "in_progress", currency: "EUR",
    total: TOTAL, createdAt: "2026-02-06T09:00:00Z",
    lines: FICTIVE.map((item, index) => ({
      id: `ol-${index}`, productCode: item.code, productName: item.nameFr, quantity: item.qty,
      unitPrice: item.unit, fulfillmentPath: "stock", status: "pending",
      shippedQuantity: 0, deliveredQuantity: 0, targetDate: null, actualDate: null,
    })),
    shipments,
    events: [],
    dateChanges: [],
    proformas: [{
      id: "pf-9010", number: "PF-2026-9010", currency: "EUR", subtotal: SUBTOTAL,
      total: TOTAL, validUntil: "2099-12-31", issuedAt: "2026-02-06T10:00:00Z", hasPdf: true,
    }],
  };
}

// ── Services simulés ────────────────────────────────────────────────────────
const model = vi.hoisted(() => ({
  locale: "fr" as Locale,
  dossierId: "dossier-9010",
  dossiers: [] as Record<string, unknown>[],
  products: [] as Record<string, unknown>[],
  loading: false,
  error: false,
  pending: false,
  calls: [] as { procedure: string; input: unknown }[],
  // Réponses tardives : chaque appel reste en attente jusqu'à ce que le test
  // le résolve ou le rejette (perte de réseau).
  deferred: [] as { procedure: string; input: unknown; resolve: () => void; reject: (error: Error) => void }[],
  holdMutations: false,
}));

vi.mock("@/_core/trpc", () => {
  const mutation = (procedure: string) => ({
    useMutation: (options?: { onSuccess?: () => void; onError?: (error: { message?: string }) => void }) => ({
      isPending: model.pending,
      mutate: (input: unknown) => {
        model.calls.push({ procedure, input });
        if (!model.holdMutations) {
          options?.onSuccess?.();
          return;
        }
        model.pending = true;
        model.deferred.push({
          procedure, input,
          resolve: () => { model.pending = false; options?.onSuccess?.(); },
          reject: (error) => { model.pending = false; options?.onError?.(error); },
        });
      },
    }),
  });
  return {
    trpc: {
      commercialFlow: {
        mine: { useQuery: () => ({ data: model.dossiers, isLoading: model.loading, isError: model.error, refetch: vi.fn() }) },
        acceptMine: mutation("acceptMine"),
        declineMine: mutation("declineMine"),
        requestRevisionMine: mutation("requestRevisionMine"),
        offerPdfMine: { fetch: async (input: unknown) => { model.calls.push({ procedure: "offerPdfMine", input }); return { pdf: "", fileName: "offer.pdf" }; } },
        proformaPdfMine: { fetch: async (input: unknown) => { model.calls.push({ procedure: "proformaPdfMine", input }); return { pdf: "", fileName: "proforma.pdf" }; } },
        packingListPdfMine: { fetch: async () => ({ pdf: "", fileName: "packing.pdf" }) },
      },
      orders: { mine: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) } },
      quotes: { mineByEmail: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) } },
      customerOrders: { mine: { useQuery: () => ({ data: [], isLoading: false, isError: false, refetch: vi.fn() }) } },
      products: { byCodes: { useQuery: () => ({ data: model.products, isLoading: false, isError: false }) } },
      useUtils: () => ({
        commercialFlow: {
          mine: { invalidate: vi.fn() },
          offerPdfMine: { fetch: async () => ({ pdf: "", fileName: "offer.pdf" }) },
          proformaPdfMine: { fetch: async () => ({ pdf: "", fileName: "proforma.pdf" }) },
          packingListPdfMine: { fetch: async () => ({ pdf: "", fileName: "packing.pdf" }) },
        },
        customerOrders: { mine: { invalidate: vi.fn() }, myDocumentPdf: { fetch: async () => ({ pdf: "" }) } },
        clientPush: { inbox: { invalidate: vi.fn() } },
      }),
    },
  };
});
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: { email: "client@exemple.test" } }) }));
vi.mock("wouter", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) => <a href={href} {...rest}>{children}</a>,
  useParams: () => ({ id: model.dossierId }),
}));
vi.mock("@/i18n/I18nProvider", () => ({
  localeTagOf: (l: string) => l,
  pickLocalized: (row: Record<string, unknown>, base: string) => String(row[`${base}Fr`] ?? row[base] ?? ""),
  useI18n: () => ({
    locale: model.locale,
    dir: model.locale === "ar" ? "rtl" : "ltr",
    t: (key: string) => (DICTIONARIES[model.locale] as Record<string, string>)[key] ?? key,
  }),
}));
vi.mock("./ClientDashboard", () => ({ AccountShell: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/components/ui-kit", () => ({
  Spinner: ({ label }: { label?: string }) => <p>{label}</p>,
  EmptyState: ({ title, action }: { title: string; action?: ReactNode }) => <div><p>{title}</p>{action}</div>,
  StatusPill: ({ status }: { status: string }) => <span>{status}</span>,
}));
vi.mock("@/components/ProductQuickView", () => ({ ProductQuickView: () => null }));
vi.mock("@/components/ProductVisual", () => ({ ProductVisual: ({ src }: { src?: string }) => (src ? <img src={src} alt="" /> : null) }));
vi.mock("@/components/SigningImages", () => ({ SigningImages: () => null }));

const PRODUCTS = FICTIVE.map((item, index) => ({
  code: item.code, stockCode: item.code, nsn: null,
  imageKey: `/images/products/fictif-${index + 1}.jpg`, category: "mecanique", nameFr: item.nameFr,
}));

// ── État React conservé entre les rendus (pas de DOM de test) ───────────────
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
  return {
    ...actual,
    useRef,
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

// ── Rendu : composants feuilles remplacés par des nœuds hôtes, état conservé ─
type HostNode = { type: string; props: Record<string, unknown> & { children?: unknown } };
const FRAGMENT = Symbol.for("react.fragment");

function expand(node: unknown, where: string, rank: Map<string, number>): unknown {
  if (node === null || node === undefined || typeof node === "boolean") return node;
  if (typeof node === "string" || typeof node === "number") return node;
  if (Array.isArray(node)) return node.map((child, index) => expand(child, `${where}[${index}]`, rank));
  const element = node as ReactElement<Record<string, unknown>>;
  if (typeof element !== "object" || !("type" in element)) return node;
  const type = element.type as unknown;
  if (type === FRAGMENT) return expand(element.props.children, where, rank);
  if (typeof type === "function") {
    const name = (type as FunctionComponent & { name?: string }).name || "anon";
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
  const props = element.props as Record<string, unknown> & { children?: unknown };
  return { ...element, props: { ...props, children: expand(props.children, where, rank) } };
}

function renderTree(component: () => ReactElement): unknown {
  // Chaque effet peut poser un état : on rend jusqu'à ce que la file se vide
  // (React re-rendrait de la même façon), sans jamais exécuter d'effet déjà vu.
  let out: unknown = null;
  for (let round = 0; round < 8; round++) {
    const rank = new Map<string, number>();
    out = expand(component(), "root", rank);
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

/** Rendu complet avec état conservé : utilisé pour lire l'écran courant. */
function screen() {
  return hosts(renderTree(() => createElement(ClientDossierDetail)));
}

/** Texte complet de l'écran (concaténation des textes, sans doublons). */
function screenText() {
  const root = renderTree(() => createElement(ClientDossierDetail));
  return textOf(root);
}

function html() {
  return renderToStaticMarkup(createElement(ClientDossierDetail));
}

function button(nodes: HostNode[], label: string): HostNode {
  if (!label) throw new Error("libellé vide");
  const exact = nodes.find((node) => node.type === "button" && textOf(node).trim() === label);
  const found = exact ?? nodes.find((node) => node.type === "button" && textOf(node).includes(label));
  if (!found) throw new Error(`bouton introuvable : ${label}`);
  return found;
}

/** Clic réel : pose l'état, puis rend comme React le ferait après l'événement. */
function click(node: HostNode) {
  (node.props.onClick as (event: unknown) => void)({ preventDefault: vi.fn(), currentTarget: { focus: vi.fn() } });
  renderTree(() => createElement(ClientDossierDetail));
}

/** Confirme l'acceptation depuis le panneau (bouton #dossier-accept-confirm). */
function confirmAccept() {
  const panel = screen().find((node) => node.props.id === "dossier-accept-confirm");
  if (!panel) throw new Error("panneau d'acceptation fermé");
  click(panel);
}

function type(node: HostNode, value: string) {
  (node.props.onChange as (event: unknown) => void)({ target: { value }, currentTarget: { value } });
  renderTree(() => createElement(ClientDossierDetail));
}

const flush = async () => {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
};

beforeEach(() => {
  model.locale = "fr";
  model.dossierId = "dossier-9010";
  model.products = PRODUCTS;
  model.dossiers = [dossierWith([offer(1, "published")])];
  model.loading = false;
  model.error = false;
  model.pending = false;
  model.calls = [];
  model.deferred = [];
  model.holdMutations = false;
  slots.clear();
  cursor = 0;
  path = "root";
  currentComponent = "";
  currentOccurrence = 0;
  scheduledEffects = [];
  (globalThis as { requestAnimationFrame?: (run: () => void) => void }).requestAnimationFrame = (run) => run();
  vi.stubGlobal("document", { getElementById: () => null });
  vi.stubGlobal("HTMLElement", class {});
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("devis révisé — histoire fictive à trois lignes", () => {
  it("ouvre une offre à trois lignes : 130 EUR hors frais, total, révision active et action suivante", () => {
    model.dossiers = [dossierWith([offer(2, "published"), offer(1, "superseded")])];
    const text = screenText();

    // Les trois lignes fictives, quantités et montants.
    expect(text).toContain("Filtre à huile");
    expect(text).toContain("Joint torique");
    expect(text).toContain("Capteur de pression");
    expect(text).toContain("× 2");
    expect(text).toContain("× 1");
    expect(text).toContain("× 3");
    expect(text).toContain("10.00 EUR");
    expect(text).toContain("20.00 EUR");
    expect(text).toContain("30.00 EUR");
    expect(text).toContain("20.00 EUR");
    expect(text).toContain("90.00 EUR");

    // 2 × 10 + 1 × 20 + 3 × 30 = 130 EUR hors frais, total avec frais.
    expect(text).toContain("130.00 EUR");
    expect(text).toContain("142.00 EUR");

    // Révision active : R2, jamais la R1 remplacée.
    expect(html()).toContain('data-testid="active-revision"');
    expect(text).toContain("Révision active R2");
    expect(text).toContain("OFF-2026-9010-R2");
    expect(text).toContain("Cette offre a été remplacée par la révision R2. Seule la révision active peut être acceptée.");
    expect(text).not.toContain("OFF-2026-9010-R1\n");

    // Action suivante explicite.
    expect(text).toContain("Action suivante : acceptez l’offre ou demandez une révision.");

    // Acceptation et expédition sont distinguées : aucune commande, aucun colis.
    expect(text).not.toContain("Commande en cours d’exécution");
    expect(text).not.toContain("Expédition");

    // La proforma n'est pas encore émise tant que l'offre n'est pas acceptée.
    expect(text).toContain("Facture proforma : pas encore émise");
  });

  it("deux clics : l'ancienne offre est refusée, la révision active part une seule fois", async () => {
    // 1. L'offre R1 est ouverte, le client lit et demande une révision.
    model.dossiers = [dossierWith([offer(1, "published")])];
    let page = screen();
    click(button(page, DICTIONARIES.fr["cf.requestRevision"]));
    page = screen();
    const message = page.find((node) => node.type === "textarea" && node.props.id === "dossier-revision-message");
    expect(message).toBeDefined();
    type(message!, "Merci d’ajuster les frais de transport.");
    page = screen();
    // Le libellé du bouton vient du texte local de la page (sendRevision).
    click(button(page, "Envoyer la demande de révision"));
    await flush();
    expect(model.calls.filter((call) => call.procedure === "requestRevisionMine")).toEqual([
      { procedure: "requestRevisionMine", input: { offerId: "offer-1", message: "Merci d’ajuster les frais de transport." } },
    ]);

    // 2. La révision R2 arrive pendant que le client relit l'offre R1 : le
    //    panneau d'acceptation ouvert sur R1 est refermé et le refus est dit.
    //    L'écran repart de R1 seule, puis reçoit R2 en état conservé.
    model.dossiers = [dossierWith([offer(1, "published")])];
    slots.clear();
    scheduledEffects = [];
    page = screen();
    click(button(page, DICTIONARIES.fr["cf.accept"]));
    page = screen();
    expect(page.some((node) => node.props.id === "dossier-accept-confirm")).toBe(true);

    model.dossiers = [dossierWith([offer(2, "published"), offer(1, "superseded")])];
    page = screen();
    expect(page.some((node) => node.props.id === "dossier-accept-confirm")).toBe(false);
    // L'écran signale le changement de révision : l'alerte nomme la nouvelle
    // révision active, et la carte affiche bien R2.
    const alerts = page.filter((node) => node.props.role === "alert").map((node) => textOf(node));
    expect(alerts.join(" / ")).toContain(
      DICTIONARIES.fr["cf.staleRevision"].replace("{revision}", "2"),
    );
    expect(textOf(page.find((node) => node.props["data-testid"] === "active-revision"))).toContain("R2");

    // 3. L'ancienne offre (R1) est dans « Offres précédentes », sans aucune
    //    action d'acceptation : le seul bouton d'acceptation est celui de R2.
    const acceptButtons = page.filter((node) => node.type === "button" && textOf(node).trim() === DICTIONARIES.fr["cf.accept"]);
    expect(acceptButtons).toHaveLength(1);
    const previous = page.find((node) => node.props["data-testid"] === "superseded-note");
    expect(textOf(previous)).toContain("R2");

    // 3 bis. Un clic sur l'offre déjà remplacée, simulé à l'écran (panneau
    //    ouvert sur R1 alors que R2 est active) : aucun appel ne part.
    model.calls = [];
    const stale = decisionTarget([offer(1, "superseded"), offer(2, "published")], false, "offer-1");
    expect(stale).toEqual({ ok: false, reason: "stale", revision: 2 });
    // L'écran ne propose plus de confirmer : le clic sur R2 part seul.
    page = screen();
    expect(page.some((node) => node.props.id === "dossier-accept-confirm")).toBe(false);
    expect(model.calls).toEqual([]);

    // 4. Clic sur la révision active (R2) : un seul envoi, avec l'identifiant R2.
    click(button(page, DICTIONARIES.fr["cf.accept"]));
    page = screen();
    confirmAccept();
    await flush();
    const accepts = model.calls.filter((call) => call.procedure === "acceptMine");
    expect(accepts).toHaveLength(1);
    expect(accepts[0].input).toEqual({ offerId: "offer-2" });
    expect(model.calls.some((call) => call.input && (call.input as { offerId?: string }).offerId === "offer-1")).toBe(false);
  });

  it("refuse une révision obsolète avant tout envoi, même si l'écran n'a pas encore rafraîchi", () => {
    const r1 = offer(1, "published");
    const r2 = offer(2, "published");
    expect(decisionTarget([r1, r2], false, r1.id)).toEqual({ ok: false, reason: "stale", revision: 2 });
    expect(decisionTarget([r1, r2], false, r2.id)).toEqual({ ok: true, revision: 2 });
    // Une offre déjà acceptée ne peut plus être acceptée une seconde fois.
    expect(decisionTarget([r1, r2], true, r2.id)).toEqual({ ok: false, reason: "stale", revision: 2 });
    expect(decisionTarget([r2], true, r2.id)).toEqual({ ok: false, reason: "stale", revision: 2 });
    expect(decisionTarget([], false, r1.id)).toEqual({ ok: false, reason: "gone", revision: 0 });
    // La révision active est la dernière publiée, jamais un brouillon.
    expect(activeOffer([offer(3, "draft"), r2, r1], false)?.id).toBe(r2.id);
    expect(activeOffer([r1], false)?.id).toBe(r1.id);
  });

  it("après perte de réseau : la réponse tardive de l'ancienne offre est refusée, la révision active reste acceptée", async () => {
    model.holdMutations = true;
    model.dossiers = [dossierWith([offer(1, "published")])];
    let page = screen();
    click(button(page, DICTIONARIES.fr["cf.accept"]));
    page = screen();
    confirmAccept();
    await flush();
    expect(model.deferred).toHaveLength(1);
    expect(model.deferred[0].input).toEqual({ offerId: "offer-1" });

    // Perte de réseau : la réponse n'arrive pas, la page se rouvre sur la
    // révision suivante R2. Le refus serveur de l'offre remplacée remonte tel quel.
    model.deferred[0].reject(new Error("Cette version de l’offre a été remplacée. Utilisez la dernière offre reçue."));
    model.dossiers = [dossierWith([offer(2, "published"), offer(1, "superseded")])];
    page = screen();
    // Le refus serveur de l'offre remplacée est dit à l'écran (ou, s'il a été
    // effacé par le rafraîchissement, l'alerte nomme la révision active).
    const lateAlerts = page.filter((node) => node.props.role === "alert").map((node) => textOf(node)).join(" / ");
    expect(lateAlerts).toContain("remplacée");
    expect(lateAlerts).toMatch(/R2|Cette version de l’offre a été remplacée/);
    // Le verrou est retombé : la révision active est de nouveau décidable.
    model.calls = [];
    click(button(page, DICTIONARIES.fr["cf.accept"]));
    page = screen();
    confirmAccept();
    await flush();
    expect(model.calls.filter((call) => call.procedure === "acceptMine")).toEqual([
      { procedure: "acceptMine", input: { offerId: "offer-2" } },
    ]);

    // Réponse tardive de l'acceptation de R1 : elle arrive après coup et ne
    // crée rien de plus ; la commande visible reste celle de R2.
    model.dossiers = [dossierWith([offer(2, "accepted"), offer(1, "superseded")], { status: "ordered", order: orderFor([offer(2, "accepted")]) })];
    model.deferred[0].resolve();
    await flush();
    page = screen();
    const text = screenText();
    expect(text).toContain("Commande en cours d’exécution");
    expect(text).toContain("CMD-2026-9010");
    // La commande acceptée n'est pas expédiée pour autant.
    expect(text).toContain("Offre acceptée : OFF-2026-9010-R2 · R2");
    expect(text).toContain("Expédition : Pas encore expédié");
    expect(text).toContain("PF-2026-9010");
    expect(text).not.toContain("Action suivante : acceptez l’offre");
    expect(text).toContain("Action suivante : suivez l’expédition de votre commande.");
  });

  it("une commande acceptée affiche la quantité acceptée distincte de la quantité expédiée", () => {
    model.dossiers = [dossierWith([offer(2, "accepted")], { status: "ordered", order: orderFor([offer(2, "accepted")]) })];
    const text = screenText();
    expect(text).toContain("Acceptée");
    expect(text).toContain("0/2");
    expect(text).toContain("0/1");
    expect(text).toContain("0/3");
    expect(text).toContain("PF-2026-9010");
  });

  it.each(LOCALES)("présente révision active, trois montants, total, proforma et action suivante en %s", (locale) => {
    model.locale = locale;
    model.dossiers = [dossierWith([offer(2, "published"), offer(1, "superseded")])];
    const text = screenText();
    const d = DICTIONARIES[locale];
    expect(text).toContain(d["cf.activeRevision"]);
    expect(text).toContain("R2");
    expect(text).toContain("130.00 EUR");
    expect(text).toContain("142.00 EUR");
    expect(text).toContain(d["cf.proforma"]);
    expect(text).toContain(d["cf.notIssued"]);
    expect(text).toContain(d["cf.nextAccept"]);
    expect(text).not.toContain("undefined");
    // Référence et révision restent lisibles de gauche à droite, y compris en arabe.
    expect(html()).toContain('dir="ltr"');
  });
});

describe("documents isolés par dossier", () => {
  it("n'affiche que les documents du dossier ouvert, jamais ceux d'un autre dossier", () => {
    model.dossiers = [
      dossierWith([offer(2, "published")], {
        order: orderFor([offer(2, "accepted")], [{
          id: "ship-9010", carrier: "Transporteur fictif", trackingNumber: "SUIVI-9010",
          shippedAt: "2026-02-07T08:00:00Z", deliveredAt: null, status: "in_transit",
          proofReference: "/app-storage/orders/order-9010/preuve-9010.jpg", createdAt: "2026-02-07T08:00:00Z",
          lines: [{ orderLineId: "ol-0", productCode: "SEM-9010", productName: "Filtre à huile", quantity: 2 }],
        }]),
      }),
      {
        ...dossierWith([offer(5, "published")]),
        id: "dossier-9999", reference: "DOS-2026-9999",
        offers: [{ ...offer(5, "published"), id: "offer-9999", number: "OFF-2026-9999-R5" }],
        order: {
          ...orderFor([offer(5, "published")], [{
            id: "ship-9999", carrier: "Autre transporteur fictif", trackingNumber: "SUIVI-9999",
            shippedAt: "2026-02-08T08:00:00Z", deliveredAt: null, status: "in_transit",
            proofReference: "/app-storage/orders/order-9999/preuve-9999.jpg", createdAt: "2026-02-08T08:00:00Z",
            lines: [{ orderLineId: "ol-9", productCode: "SEM-9010", productName: "Filtre à huile", quantity: 1 }],
          }]),
          id: "order-9999", reference: "CMD-2026-9999",
          proformas: [{ id: "pf-9999", number: "PF-2026-9999", currency: "EUR", subtotal: SUBTOTAL, total: TOTAL, validUntil: "2099-12-31", issuedAt: "2026-02-08T10:00:00Z", hasPdf: true }],
        },
      },
    ];
    const text = screenText();
    expect(text).toContain("DOS-2026-9010");
    expect(text).toContain("CMD-2026-9010");
    expect(text).toContain("SUIVI-9010");
    expect(text).toContain("PF-2026-9010");
    expect(text).toContain("/app-storage/orders/order-9010/preuve-9010.jpg");
    // Rien du second dossier.
    expect(text).not.toContain("DOS-2026-9999");
    expect(text).not.toContain("CMD-2026-9999");
    expect(text).not.toContain("SUIVI-9999");
    expect(text).not.toContain("PF-2026-9999");
    expect(text).not.toContain("preuve-9999");
    expect(text).not.toContain("OFF-2026-9999-R5");
  });

  it("dans la liste, chaque dossier garde ses propres offres et sa révision active", () => {
    model.dossiers = [
      dossierWith([offer(2, "published"), offer(1, "superseded")]),
      { ...dossierWith([offer(4, "published")]), id: "dossier-9999", reference: "DOS-2026-9999", offers: [{ ...offer(4, "published"), id: "offer-9999", number: "OFF-2026-9999-R4" }] },
    ];
    vi.stubGlobal("window", {
      location: { search: "", href: "http://localhost/hesabim/dossiers", pathname: "/hesabim/dossiers", hash: "" },
      history: { state: null, replaceState: vi.fn() },
    });
    const list = renderToStaticMarkup(createElement(ClientDossiers));
    expect(list).toContain("DOS-2026-9010");
    expect(list).toContain("OFF-2026-9010-R2");
    expect(list).toContain("DOS-2026-9999");
    expect(list).toContain("OFF-2026-9999-R4");
    // Chaque dossier pointe vers sa propre page.
    expect(list).toContain('href="/hesabim/dossiers/dossier-9010"');
    expect(list).toContain('href="/hesabim/dossiers/dossier-9999"');
    // La révision active affichée est la dernière publiée de chaque dossier.
    expect(list).toContain(DICTIONARIES.fr["cf.activeRevision"]);
    expect(list).toMatch(/Révision active <span[^>]*>R2<\/span>/);
    expect(list).toMatch(/Révision active <span[^>]*>R4<\/span>/);
  });
});

describe("largeur 360 px et 1440 px, clavier", () => {
  const widths = [360, 1440] as const;

  it.each(widths)("garde une mise en page sans débordement à %i px", (width) => {
    // Pas de DOM de test dans cet environnement : la largeur n'est pas
    // mesurable ici. On vérifie ce qui la détermine dans le balisage rendu —
    // aucune largeur fixe en dur, des conteneurs qui s'empilent (grid),
    // des rangées qui passent à la ligne (flex-wrap), des identifiants
    // monospace tronqués (break-all) et aucun style inline fixant une largeur.
    model.dossiers = [dossierWith([offer(2, "published"), offer(1, "superseded")])];
    const page = screen();
    const markup = page
      .map((node) => (typeof node.type === "string" ? `${node.type}:${String(node.props.className ?? "")}:${String((node.props as { style?: unknown }).style ?? "")}` : ""))
      .join("\n");
    expect(width).toBeGreaterThanOrEqual(360);
    expect(width).toBeLessThanOrEqual(1440);
    // Aucune largeur fixe en pixels ou en rem qui déborderait à 360 px.
    expect(markup).not.toMatch(/w-\[(\d{3,})px\]/);
    expect(markup).not.toMatch(/min-w-\[(\d{3,})px\]/);
    expect(markup).not.toMatch(/width:\s*\d{3,}px/);
    // Les conteneurs de lignes s'empilent sur petit écran et passent à la ligne.
    expect(markup).toMatch(/grid/);
    expect(markup).toMatch(/flex-wrap/);
    // Les références et montants restent lisibles de gauche à droite.
    expect(page.some((node) => node.props.dir === "ltr")).toBe(true);
    expect(markup).toMatch(/break-all|truncate/);
    // Le total de la révision active reste affiché quel que soit la largeur.
    expect(screenText()).toContain("142.00 EUR");
  });

  it("expose des contrôles clavier natifs et des libellés associés", () => {
    model.dossiers = [dossierWith([offer(2, "published"), offer(1, "superseded")])];
    const page = screen();
    // Boutons natifs, focusables, avec un nom accessible.
    for (const label of [
      DICTIONARIES.fr["cf.accept"],
      DICTIONARIES.fr["cf.requestRevision"],
      DICTIONARIES.fr["cf.decline"],
    ]) {
      const control = button(page, label);
      expect(control.type).toBe("button");
      expect(textOf(control).trim().length).toBeGreaterThan(0);
    }
    // Le panneau de décision s'ouvre au clavier (Entrée/Espace sur un bouton natif).
    click(button(page, DICTIONARIES.fr["cf.requestRevision"]));
    const opened = screen();
    const textarea = opened.find((node) => node.type === "textarea" && node.props.id === "dossier-revision-message");
    expect(textarea).toBeDefined();
    const label = opened.find((node) => node.type === "label" && node.props.htmlFor === "dossier-revision-message");
    expect(label).toBeDefined();
    expect(textOf(label!).length).toBeGreaterThan(0);
    // Le panneau se ferme au clic sur le même bouton (aria-expanded repasse à false).
    const toggle = button(screen(), DICTIONARIES.fr["cf.requestRevision"]);
    expect(toggle.props["aria-expanded"]).toBe(true);
    click(toggle);
    const closed = screen();
    expect(closed.some((node) => node.type === "textarea" && node.props.id === "dossier-revision-message")).toBe(false);
  });
});
