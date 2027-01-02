import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ProformaSign from "./ProformaSign";

// Recette du lot FL · signature client de la proforma (#200).
//
// Uniquement des données fictives : jeton factice, société fictive, une ligne
// et un JPEG 20×20 généré en mémoire. Aucun identifiant, aucun contenu client,
// aucun appel réseau : le routeur tRPC, wouter et l'en-tête sont simulés.
//
// Le dépôt n'a pas de DOM de test (jsdom n'est pas une dépendance) : le
// composant réel ProformaSign est rendu par un harnais d'état minimal, comme
// dans client/src/pages/admin/cms/DocumentSettings.test.tsx.

const TOKEN_A = "a".repeat(64);
const TOKEN_B = "b".repeat(64);
const JPEG =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAQDAwMDAgQDAwMEBAQFBgoGBgUFBgwICQcKDgwPDg4MDQ0PERYTDxAVEQ0NExoTFRcYGRkZDxIbHRsYHRYYGRgBBAQEBgUGCwYGCxgQDRAYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGP/AABEIABQAFAMBEQACEQEDEQH/xAGiAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgsQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+gEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoLEQACAQIEBAMEBwUEBAABAncAAQIDEQQFITEGEkFRB2FxEyIygQgUQpGhscEJIzNS8BVictEKFiQ04SXxFxgZGiYnKCkqNTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqCg4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2dri4+Tl5ufo6ery8/T19vf4+fr/2gAMAwEAAhEDEQA/APF6/KT+/goAKACgAoAKACgAoAKAP//Z";

const mock = vi.hoisted(() => ({
  token: "a".repeat(64),
  locale: "fr" as string,
  // Résultat de la lecture publique byToken, par jeton.
  query: {
    data: undefined as Record<string, unknown> | undefined,
    isLoading: false,
    isError: false,
    isFetching: false,
    isPlaceholderData: false,
    error: undefined as { data?: { code?: string } } | undefined,
    refetched: 0,
    refetchResult: undefined as { isSuccess: boolean; data?: Record<string, unknown> } | undefined,
  },
  // Résultat de la mutation signProforma.
  mutation: {
    calls: [] as Record<string, unknown>[],
    isPending: false,
    result: undefined as { ok: boolean; already?: boolean } | undefined,
    failure: undefined as Error | undefined,
    gate: undefined as Promise<{ ok: boolean }> | undefined,
  },
}));

vi.mock("wouter", () => ({ useParams: () => ({ token: mock.token }) }));

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ locale: mock.locale, dir: mock.locale === "ar" ? "rtl" : "ltr", t: (key: string) => key }),
}));

// L'en-tête du site tire le panier, la recherche et l'authentification : la
// page publique n'en a pas besoin pour cette recette.
vi.mock("@/components/SiteHeader", () => ({ Brand: () => <span data-testid="brand">Semel</span> }));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    customerOrders: {
      byToken: {
        useQuery: (_input: { token: string }, options: { enabled: boolean }) => ({
          data: options.enabled ? mock.query.data : undefined,
          isLoading: mock.query.isLoading,
          isError: mock.query.isError,
          isFetching: mock.query.isFetching,
          isPlaceholderData: mock.query.isPlaceholderData,
          error: mock.query.error,
          refetch: async () => {
            mock.query.refetched++;
            return mock.query.refetchResult ?? { isSuccess: true, data: mock.query.data };
          },
        }),
      },
      signProforma: {
        useMutation: () => ({
          mutateAsync: async (input: Record<string, unknown>) => {
            mock.mutation.calls.push(input);
            if (mock.mutation.gate) return mock.mutation.gate;
            if (mock.mutation.failure) throw mock.mutation.failure;
            return mock.mutation.result ?? { ok: true, already: false };
          },
          isPending: mock.mutation.isPending,
        }),
      },
    },
  },
}));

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
    namespace: "",
    useState(initial: unknown) {
      const key = h.namespace + "@" + h.path.join("/") + ":" + h.cursor++;
      if (!state.has(key)) state.set(key, typeof initial === "function" ? (initial as () => unknown)() : initial);
      return [state.get(key), (next: unknown) => {
        state.set(key, typeof next === "function" ? (next as (old: unknown) => unknown)(state.get(key)) : next);
      }];
    },
    expand(node: unknown): unknown {
      if (node === null || node === undefined || typeof node !== "object") return node;
      if (Array.isArray(node)) return node.map((child) => h.expand(child));
      const element = node as { type?: unknown; key?: unknown; props?: Record<string, unknown> };
      if (typeof element.type === "function") {
        const name = (element.type as { name?: string }).name || "anon";
        const rank = ranks.get(name) ?? 0;
        ranks.set(name, rank + 1);
        const previous = { cursor: h.cursor, path: h.path, namespace: h.namespace };
        h.path = [...h.path, name + "#" + rank];
        // Une clé React différente = un sous-arbre remonté : état neuf.
        if (typeof element.key === "string" && element.key) h.namespace = h.namespace + "|" + element.key;
        h.cursor = 0;
        try { return h.expand((element.type as (p: unknown) => unknown)(element.props ?? {})); }
        finally { h.cursor = previous.cursor; h.path = previous.path; h.namespace = previous.namespace; }
      }
      if (element.props && typeof element.props === "object" && "children" in element.props) {
        return { ...element, props: { ...element.props, children: h.expand(element.props.children) } };
      }
      return element;
    },
    // Équivalent du remontage React par `key` : une clé différente repart
    // d'un état neuf, la même clé conserve l'état entre deux rendus.
    render(component: (props: unknown) => unknown, props: unknown) {
      ranks.clear();
      h.error = undefined;
      h.cursor = 0;
      h.path = [];
      h.namespace = "";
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
    useEffect: () => {},
    useRef: (value: unknown) => ({ current: value }),
    useMemo: (factory: () => unknown) => factory(),
    useCallback: (callback: unknown) => callback,
    useId: () => "id",
  };
});

// ── Lecture de l'arbre rendu ───────────────────────────────────────────────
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

// État du harnais par sous-arbre : chaque composant déplié porte une clé React
// (celle du `<ProformaLink key=…>` / `<ProformaForm key=…>` de la page). React
// remonte un sous-arbre dont la clé change, ce qui efface son état ; le harnais
// applique la même règle, rendu après rendu.
function render() {
  const component = ProformaSign as unknown as (props: unknown) => unknown;
  for (let round = 0; round < 8; round++) {
    harness.render(component, {});
    if (harness.error) throw harness.error;
  }
  return hosts(harness.last as HostNode);
}

function alerts(nodes: HostNode[]) {
  return nodes.filter((node) => node.props.role === "alert");
}
function submitButton(nodes: HostNode[]) {
  return nodes.find((node) => node.type === "button" && node.props.type === "submit");
}
function nameInput(nodes: HostNode[]) {
  return nodes.find((node) => node.type === "input" && node.props.type !== "file");
}
function typeName(nodes: HostNode[], value: string) {
  (nameInput(nodes)!.props.onChange as (e: unknown) => void)({ target: { value } });
}
function submit(nodes: HostNode[]) {
  const form = nodes.find((node) => node.type === "form")!;
  (form.props.onSubmit as (e: unknown) => void)({ preventDefault: vi.fn() });
}
function fileInput(nodes: HostNode[], index = 0) {
  return nodes.filter((node) => node.type === "input" && node.props.type === "file")[index];
}
async function pick(nodes: HostNode[], file: File, index = 0) {
  await (fileInput(nodes, index)!.props.onChange as (e: unknown) => Promise<void>)({
    target: { files: [file], value: "x" },
  });
}
function imageSrcs(nodes: HostNode[]) {
  return nodes.filter((node) => node.type === "img").map((node) => node.props.src);
}
function wait() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// ── Données fictives ───────────────────────────────────────────────────────
const documentFake = (over: Record<string, unknown> = {}) => ({
  kind: "proforma",
  number: "PF-TEST-001",
  amount: "12.50",
  currency: "EUR",
  validUntil: "2099-08-12",
  acceptedAt: null,
  signedAt: null,
  documentId: "doc-fictif-1",
  order: {
    reference: "TEST-REFERENCE",
    locale: "fr",
    currency: "EUR",
    items: [{ productCode: "DEMO-1", productName: "Produit fictif", quantity: 2, unitPrice: "6.25" }],
  },
  ...over,
});

beforeEach(() => {
  mock.token = TOKEN_A;
  mock.locale = "fr";
  mock.query.data = documentFake();
  mock.query.isLoading = false;
  mock.query.isError = false;
  mock.query.isFetching = false;
  mock.query.isPlaceholderData = false;
  mock.query.error = undefined;
  mock.query.refetched = 0;
  mock.query.refetchResult = undefined;
  mock.mutation.calls.length = 0;
  mock.mutation.isPending = false;
  mock.mutation.result = undefined;
  mock.mutation.failure = undefined;
  mock.mutation.gate = undefined;
  harness.state.clear();
});
afterEach(() => { vi.unstubAllGlobals(); });

// ── 1. Nom du signataire ───────────────────────────────────────────────────
test("nom du signataire : le bouton reste désactivé tant que le nom est vide ou trop court, puis envoie le nom épuré", async () => {
  const first = render();
  expect(submitButton(first)!.props.disabled).toBe(true);
  typeName(first, " ");
  const blank = render();
  expect(submitButton(blank)!.props.disabled).toBe(true);
  typeName(blank, "A");
  const short = render();
  expect(submitButton(short)!.props.disabled).toBe(true);
  // Un nom valide active l'envoi ; seules les données de saisie sont transmises.
  typeName(short, "  Aline Fictive  ");
  const ready = render();
  expect(submitButton(ready)!.props.disabled).toBe(false);
  submit(ready);
  await wait();
  expect(mock.mutation.calls).toEqual([{ token: TOKEN_A, name: "Aline Fictive" }]);
  const done = render();
  expect(textOf(done.find((node) => node.props.role === "status"))).toContain("Proforma signée");
  expect(done.some((node) => node.type === "form")).toBe(false);
});

test("nom du signataire : la longueur maximale du champ est celle acceptée par le serveur", () => {
  const nodes = render();
  expect(nameInput(nodes)!.props.minLength).toBe(2);
  expect(nameInput(nodes)!.props.maxLength).toBe(160);
});

// ── 2. Signature et cachet optionnels ──────────────────────────────────────
test("signature et cachet optionnels : sans image, la signature part avec le seul nom", async () => {
  const first = render();
  typeName(first, "Aline Fictive");
  const ready = render();
  submit(ready);
  await wait();
  expect(mock.mutation.calls).toEqual([{ token: TOKEN_A, name: "Aline Fictive" }]);
  expect(mock.mutation.calls[0]).not.toHaveProperty("images");
});

test("signature et cachet optionnels : un cachet seul ou une signature seule est transmis tel quel", async () => {
  const first = render();
  // Deux champs image : signature puis cachet.
  expect(first.filter((node) => node.type === "input" && node.props.type === "file")).toHaveLength(2);
  // Un JPEG fictif décodable est accepté et réduit en data URL par le composant réel.
  const bitmap = { width: 20, height: 20, close: vi.fn() };
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({ fillStyle: "", fillRect: () => {}, drawImage: () => {} }),
      toDataURL: () => JPEG,
    }),
  });
  await pick(first, new File(["fictif"], "cachet.png", { type: "image/png" }), 1);
  expect(bitmap.close).toHaveBeenCalled();
  const withStamp = render();
  expect(imageSrcs(withStamp)).toContain(JPEG);
  typeName(withStamp, "Aline Fictive");
  const ready = render();
  submit(ready);
  await wait();
  // Le cachet déposé est joint ; aucune signature n'est inventée.
  expect(mock.mutation.calls).toEqual([{ token: TOKEN_A, name: "Aline Fictive", images: { stamp: JPEG } }]);
});

test("signature et cachet optionnels : le retrait d'une marque la retire du formulaire et de l'envoi", async () => {
  const bitmap = { width: 20, height: 20, close: vi.fn() };
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({ fillStyle: "", fillRect: () => {}, drawImage: () => {} }),
      toDataURL: () => JPEG,
    }),
  });
  const first = render();
  await pick(first, new File(["fictif"], "signature.jpg", { type: "image/jpeg" }), 0);
  const withSignature = render();
  expect(imageSrcs(withSignature)).toContain(JPEG);
  const remove = withSignature.find((node) => node.type === "button" && textOf(node).trim() === "Retirer")!;
  (remove.props.onClick as () => void)();
  const removed = render();
  expect(imageSrcs(removed)).not.toContain(JPEG);
  typeName(removed, "Aline Fictive");
  const ready = render();
  submit(ready);
  await wait();
  expect(mock.mutation.calls[0]).not.toHaveProperty("images");
});

test("signature et cachet optionnels : un fichier refusé affiche l'erreur dédiée sans image ni envoi", async () => {
  const decode = vi.fn().mockRejectedValue(new Error("Not a valid image"));
  vi.stubGlobal("createImageBitmap", decode);
  const first = render();
  await pick(first, new File(["ceci n'est pas une image"], "signature.png", { type: "image/png" }), 0);
  expect(decode).toHaveBeenCalledTimes(1);
  const after = render();
  const messages = alerts(after).map((node) => textOf(node));
  expect(messages).toContain("Choisissez un JPG ou PNG de 4 Mo maximum.");
  expect(imageSrcs(after)).not.toContain(JPEG);
  // Le bouton d'envoi reste utilisable : la signature est optionnelle.
  typeName(after, "Aline Fictive");
  const ready = render();
  expect(submitButton(ready)!.props.disabled).toBe(false);
  submit(ready);
  await wait();
  expect(mock.mutation.calls[0]).not.toHaveProperty("images");
});

// ── 3. Erreurs explicites ──────────────────────────────────────────────────
test("erreurs explicites : lien invalide ou expiré, sans tableau, sans champ ni bouton", () => {
  mock.query.data = undefined;
  mock.query.isError = true;
  mock.query.error = { data: { code: "NOT_FOUND" } };
  const nodes = render();
  expect(alerts(nodes).map((node) => textOf(node))).toEqual(["Lien invalide ou expiré."]);
  expect(nodes.some((node) => node.type === "table" || node.type === "form" || node.type === "button")).toBe(false);
  // Un document qui n'est pas une proforma ne livre rien sur cette page.
  mock.query.isError = false;
  mock.query.error = undefined;
  mock.query.data = documentFake({ kind: "offer" });
  const wrong = render();
  expect(alerts(wrong).map((node) => textOf(node))).toEqual(["Lien invalide ou expiré."]);
  expect(wrong.some((node) => node.type === "table" || node.type === "form")).toBe(false);
});

test("erreurs explicites : un jeton mal formé n'interroge pas le serveur", () => {
  mock.token = "fictif";
  mock.query.data = undefined;
  const nodes = render();
  expect(alerts(nodes).map((node) => textOf(node))).toEqual(["Lien invalide ou expiré."]);
  expect(nodes.some((node) => node.type === "form")).toBe(false);
});

test("erreurs explicites : une panne temporaire propose de réessayer, sans divulguer de détail serveur", () => {
  mock.query.data = undefined;
  mock.query.isError = true;
  mock.query.error = { data: { code: "INTERNAL_SERVER_ERROR" } };
  const nodes = render();
  const message = alerts(nodes).map((node) => textOf(node)).join(" ");
  expect(message).toContain("connexion");
  const retry = nodes.find((node) => node.type === "button" && textOf(node).trim() === "Réessayer");
  expect(retry).toBeDefined();
  expect(message).not.toContain("INTERNAL_SERVER_ERROR");
  expect(nodes.some((node) => node.type === "form")).toBe(false);
});

test("erreurs explicites : une proforma expirée ou déjà signée n'affiche pas de formulaire", () => {
  mock.query.data = documentFake({ validUntil: "2020-01-01" });
  const expired = render();
  expect(alerts(expired).map((node) => textOf(node)).join(" ")).toContain("expiré");
  expect(expired.some((node) => node.type === "form")).toBe(false);

  mock.query.data = documentFake({ signedAt: "2026-12-28T10:00:00Z" });
  const signed = render();
  expect(textOf(signed.find((node) => node.props.role === "status"))).toContain("déjà été signée");
  expect(signed.some((node) => node.type === "form")).toBe(false);
});

test("erreurs explicites : un refus ou une coupure à l'envoi ne confirme rien et n'envoie qu'une fois", async () => {
  mock.mutation.result = { ok: false };
  const first = render();
  typeName(first, "Aline Fictive");
  const ready = render();
  submit(ready);
  await wait();
  const refused = render();
  expect(mock.mutation.calls).toHaveLength(1);
  expect(alerts(refused).map((node) => textOf(node)).join(" ")).toContain("Vérifiez la dernière version reçue");
  expect(refused.some((node) => node.type === "form")).toBe(true);

  // Coupure réseau : le serveur a pu enregistrer la signature. On relit le
  // même lien ; si la signature y figure, l'écran le confirme sans renvoi.
  mock.mutation.calls.length = 0;
  mock.mutation.failure = new Error("coupure fictive");
  mock.query.refetchResult = { isSuccess: true, data: documentFake({ signedAt: "2026-12-28T10:00:00Z" }) };
  submit(refused);
  await wait();
  await wait();
  expect(mock.mutation.calls).toHaveLength(1);
  expect(mock.query.refetched).toBe(1);
  const confirmed = render();
  expect(textOf(confirmed.find((node) => node.props.role === "status"))).toContain("Proforma signée");
  expect(confirmed.some((node) => node.type === "form")).toBe(false);
});

test("erreurs explicites : une coupure non confirmée affiche l'erreur réseau et laisse réessayer", async () => {
  mock.mutation.failure = new Error("coupure fictive");
  mock.query.refetchResult = { isSuccess: true, data: documentFake() };
  const first = render();
  typeName(first, "Aline Fictive");
  const ready = render();
  submit(ready);
  await wait();
  await wait();
  const after = render();
  expect(alerts(after).map((node) => textOf(node)).join(" ")).toContain("connexion");
  expect(after.some((node) => node.type === "form")).toBe(true);
  expect(submitButton(after)!.props.disabled).toBe(false);
});

// ── 4. Liens expirés et changement de lien ─────────────────────────────────
test("changement de lien : une signature déposée sur un lien ne reste jamais affichée sur le suivant", async () => {
  const bitmap = { width: 20, height: 20, close: vi.fn() };
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue(bitmap));
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => ({ fillStyle: "", fillRect: () => {}, drawImage: () => {} }),
      toDataURL: () => JPEG,
    }),
  });
  const first = render();
  await pick(first, new File(["fictif"], "signature.jpg", { type: "image/jpeg" }), 0);
  typeName(first, "Aline Fictive");
  const signed = render();
  expect(imageSrcs(signed)).toContain(JPEG);
  expect(nameInput(signed)!.props.value).toBe("Aline Fictive");

  // Même formulaire réutilisé : le second jeton est une autre proforma.
  mock.token = TOKEN_B;
  mock.query.data = documentFake({ documentId: "doc-fictif-2", number: "PF-TEST-002" });
  const second = render();
  expect(imageSrcs(second)).not.toContain(JPEG);
  expect(nameInput(second)!.props.value).toBe("");
  expect(submitButton(second)!.props.disabled).toBe(true);
  expect(textOf(second.find((node) => node.type === "main"))).toContain("PF-TEST-002");
  expect(textOf(second.find((node) => node.type === "main"))).not.toContain("PF-TEST-001");
});

test("changement de lien : une erreur de l'ancien lien ne s'affiche pas sur le nouveau", async () => {
  mock.mutation.result = { ok: false };
  const first = render();
  typeName(first, "Aline Fictive");
  const ready = render();
  submit(ready);
  await wait();
  expect(alerts(render()).length).toBe(1);

  mock.mutation.result = undefined;
  mock.token = TOKEN_B;
  mock.query.data = documentFake({ documentId: "doc-fictif-2", number: "PF-TEST-002" });
  const second = render();
  expect(alerts(second)).toHaveLength(0);
});

test("changement de lien : une réponse tardive de l'ancien lien ne confirme pas le nouveau", async () => {
  let release!: (value: { ok: boolean }) => void;
  mock.mutation.gate = new Promise<{ ok: boolean }>((resolve) => { release = resolve; });
  const first = render();
  typeName(first, "Aline Fictive");
  const ready = render();
  submit(ready);
  await wait();
  expect(mock.mutation.calls).toHaveLength(1);

  // Le lien change pendant que la réponse du premier envoi est en vol.
  mock.token = TOKEN_B;
  mock.query.data = documentFake({ documentId: "doc-fictif-2", number: "PF-TEST-002" });
  const second = render();
  expect(second.some((node) => node.type === "form")).toBe(true);
  release({ ok: true });
  await wait();
  await wait();
  const after = render();
  // Le nouveau lien reste vierge : ni signature confirmée ni nom hérité.
  expect(after.some((node) => node.type === "form")).toBe(true);
  expect(after.some((node) => node.props.role === "status")).toBe(false);
  expect(nameInput(after)!.props.value).toBe("");
  expect(textOf(after.find((node) => node.type === "main"))).toContain("PF-TEST-002");
  expect(textOf(after.find((node) => node.type === "main"))).not.toContain("PF-TEST-001");
});

// ── 5. Six langues, dont l'arabe ──────────────────────────────────────────
test.each([
  ["fr", "Signer la proforma", "Nom du signataire"],
  ["en", "Sign the proforma", "Signatory name"],
  ["tr", "Proformayı imzala", "İmzalayanın adı"],
  ["ar", "توقيع الفاتورة المبدئية", "اسم الموقّع"],
  ["ru", "Подписать проформу", "Имя подписанта"],
  ["uk", "Підписати проформу", "Ім'я підписанта"],
])("langue %s : titre, nom du signataire et sens de lecture", (locale, title, nameLabel) => {
  mock.query.data = documentFake({ order: { ...documentFake().order, locale } });
  const nodes = render();
  const main = nodes.find((node) => node.type === "main")!;
  expect(main.props.lang).toBe(locale);
  expect(main.props.dir).toBe(locale === "ar" ? "rtl" : "ltr");
  expect(textOf(main)).toContain(title);
  expect(textOf(main)).toContain(nameLabel);
  // Le formulaire reste complet dans chaque langue.
  expect(submitButton(nodes)!.props.disabled).toBe(true);
  expect(nodes.filter((node) => node.type === "input" && node.props.type === "file")).toHaveLength(2);
});

test("langue : la copie de repli reste l'anglais pour une langue inconnue", () => {
  mock.query.data = documentFake({ order: { ...documentFake().order, locale: "xx" } });
  const nodes = render();
  expect(textOf(nodes.find((node) => node.type === "main")!)).toContain("Sign the proforma");
});

test("langue : le rendu statique de l'écran de lien invalide reste traduit en arabe", () => {
  mock.query.data = undefined;
  mock.query.isError = true;
  mock.query.error = { data: { code: "NOT_FOUND" } };
  mock.locale = "ar";
  const nodes = render();
  expect(alerts(nodes).map((node) => textOf(node))).toEqual(["رابط غير صالح أو منتهي."]);
});

test("aucun contenu client réel : la page n'affiche que le document lu par le jeton", () => {
  const nodes = render();
  const text = textOf(nodes.find((node) => node.type === "main"));
  expect(text).toContain("PF-TEST-001");
  expect(text).toContain("TEST-REFERENCE");
  expect(text).toContain("DEMO-1");
  // Ni courriel, ni identifiant de commande interne dans le formulaire.
  expect(text).not.toContain("@");
});
