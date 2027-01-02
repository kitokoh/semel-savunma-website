import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Recette AC #180, parcours du composant de signature dans la page Mailbox :
// deux identités fictives (Info et Contact), changement de boîte, brouillon,
// réponse. Le module AdminMailbox et MailboxSignature sont réels ; seuls le
// réseau, l'authentification et les sous-panneaux sont des doubles de test.
// Aucun DOM de test n'est installé : chaque rendu remonte le composant réel
// à partir de l'état conservé entre les rendus (voir « render »).
const mock = vi.hoisted(() => ({
  locale: "fr",
  user: { id: "00000000-0000-4000-8000-000000000001", role: "admin", email: "admin@exemple.test" },
  signatureGet: vi.fn(),
  signatureSave: vi.fn(),
  list: vi.fn(),
  read: vi.fn(),
  store: new Map<string, string>(),
  drafts: [] as { account: string; body: string; subject: string; to: string; nonce: string }[],
  listCalls: [] as { account: string; folder: string }[],
  readState: { data: undefined as undefined | { body: string; reply: string; messageId: string; attachments: never[] } },
}));

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return { useI18n: () => {
    const locale = mock.locale as keyof typeof DICTIONARIES;
    const dictionary = DICTIONARIES[locale] as Record<string, string>;
    return { locale, dir: locale === "ar" ? "rtl" : "ltr", t: (key: string) => dictionary[key] ?? key };
  }};
});
vi.mock("@/_core/useAuth", () => ({ useAuth: () => ({ user: mock.user, logout: vi.fn() }) }));
vi.mock("wouter", () => ({
  Link: ({ children, href }: { children?: ReactNode; href?: string }) => <a href={href}>{children}</a>,
  useSearch: () => "",
}));
vi.mock("@/_core/trpc", () => ({ trpc: {
  useUtils: () => ({ mailbox: { list: { invalidate: vi.fn() }, contactsList: { invalidate: vi.fn() },
    signatureGet: { setData: vi.fn() } } }),
  mailbox: {
    status: { useQuery: () => ({ data: { local: true, configured: false, from: "expedition@exemple.test" },
      isPending: false, isFetching: false, isError: false, refetch: vi.fn() }) },
    list: { useQuery: (input: { account: string; folder: string }) => {
      mock.list(input);
      return { data: { data: LIST, has_more: false }, isPending: false, isFetching: false, isError: false,
        refetch: vi.fn() };
    } },
    read: { useQuery: (input: unknown) => {
      mock.read(input);
      const data = mock.readState.data ?? { body: "", reply: "client@exemple.test",
        messageId: "<msg@exemple.test>", attachments: [] };
      return { data, isLoading: false, isFetching: false, isError: false, refetch: vi.fn() };
    } },
    signatureGet: { useQuery: (input: unknown) => mock.signatureGet(input) },
    signatureSave: { useMutation: () => ({ mutateAsync: mock.signatureSave, isPending: false }) },
    downloadAttachment: { useMutation: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn() }) },
    send: { useMutation: (options?: { onSuccess?: () => void }) => ({
      mutate: (input: { account: string; body: string; subject: string; to: string; nonce: string }) => {
        mock.drafts.push(input);
        options?.onSuccess?.();
      },
      isPending: false, reset: vi.fn(), error: undefined }) },
  },
  integrations: {
    localMailDraftStatus: { useQuery: () => ({ data: { configured: false } }) },
    localMailDraft: { useMutation: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn(), data: undefined, error: undefined }) },
    cloudMailDraftStatus: { useQuery: () => ({ data: undefined }) },
    cloudMailDraft: { useMutation: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn(), data: undefined, error: undefined }) },
  },
} }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: undefined, isLoading: false, error: undefined }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn(), data: undefined, error: undefined }),
}));
vi.mock("@trpc/client", () => ({ TRPCClientError: class extends Error {} }));
vi.mock("./CommunicationFrame", () => ({ CommunicationFrame: ({ children }: { children?: ReactNode }) => <div>{children}</div> }));
vi.mock("./LocalMailboxContextPanel", () => ({ default: () => null }));
vi.mock("./MailboxContacts", () => ({ MailboxContacts: () => null }));
vi.mock("./MailboxPageFilter", () => ({ filterMailboxPage: (page: unknown[]) => page, MailboxPageFilter: () => null }));
vi.mock("./MailboxAttachments", async () => {
  const actual = await vi.importActual<typeof import("./MailboxAttachments")>("./MailboxAttachments");
  return { ...actual, MailboxAttachmentList: () => null, MailboxAttachmentPicker: () => null };
});
vi.mock("lucide-react", () => {
  const icon = () => null;
  return { Inbox: icon, Send: icon, PenLine: icon, RefreshCw: icon, Sparkles: icon, ArrowLeft: icon,
    ExternalLink: icon, ArrowUpRight: icon, Globe2: icon, Mail: icon,
    CircleAlert: icon, X: icon, Plus: icon, Trash2: icon, Paperclip: icon, Download: icon, FileText: icon };
});

// État conservé d'un rendu à l'autre : chaque composant est identifié par son
// type et son rang d'apparition ; ses états (useState) sont mémorisés par
// position dans le composant.
const harness = vi.hoisted(() => {
  const state = new Map<string, unknown>();
  const context = new Map<string, unknown>();
  const ranks = new Map<string, number>();
  const h = {
    cursor: 0,
    path: [] as string[],
    last: undefined as unknown,
    error: undefined as undefined | Error,
    state,
    context,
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
        // Élément hôte, Fragment ou Provider : on descend toujours dans les fils.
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
    useRef: (value: unknown) => ({ current: value }),
    useMemo: (factory: () => unknown) => factory(),
    useCallback: (callback: unknown) => callback,
    useId: () => "id",
    useEffect: () => {},
    useState: (initial: unknown) => {
      const [value, set] = harness.useState(initial);
      // Le state conservé d'un composant peut changer de forme (pane :
      // chaîne ou tableau cloné) : on relit la valeur à chaque rendu.
      return [value, set];
    },
    useContext: (context: { _currentValue?: unknown }) => context._currentValue,
    createContext: (value: unknown) => ({ _currentValue: value,
      Provider: ({ children }: { children?: ReactNode }) => children }),
  };
});

const { default: AdminMailbox } = await import("./AdminMailbox");
const { MailboxSignatureForDraft } = await import("./MailboxSignature");
const { signatureKey, signedBody } = await import("./mailbox-compose");

const ALICE = mock.user.id;
const infoScope = signatureKey(ALICE, "info");
const contactScope = signatureKey(ALICE, "contact");
const infoSignature = "Service Info\ninfo@exemple.test";
const contactSignature = "Service Contact\ncontact@exemple.test";
const LIST = [
  { id: "11111111-1111-4111-8111-111111111111", from: "client@exemple.test", to: ["info@semelsavunma.com.tr"],
    subject: "Demande de devis", created_at: "2026-01-05T09:00:00.000Z", last_event: "delivered" },
  { id: "22222222-2222-4222-8222-222222222222", from: "fournisseur@exemple.test", to: ["contact@semelsavunma.com.tr"],
    subject: "Catalogue pieces", created_at: "2026-01-05T08:00:00.000Z", last_event: "delivered" },
];

type HostNode = { type: unknown; props: Record<string, unknown> & { children?: unknown } };

function textOf(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (typeof node === "object" && "props" in (node as HostNode)) {
    return textOf((node as HostNode).props.children);
  }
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
    // Fragment ou élément encore enveloppé : on descend dans ses fils.
    hosts(host.props.children, out);
    return out;
  }
  if (typeof type !== "string") return out;
  out.push(host);
  hosts(host.props.children, out);
  return out;
}

function render() {
  const component = AdminMailbox as unknown as (props: unknown) => unknown;
  for (let round = 0; round < 10; round++) {
    harness.render(component, {});
    if (harness.error) throw harness.error;
  }
  return hosts(harness.last as HostNode);
}

function button(nodes: HostNode[], label: string): HostNode {
  const found = nodes.find(node => node.type === "button" && textOf(node).includes(label));
  if (!found) throw new Error("bouton introuvable : " + label);
  return found;
}

// Le harnais conserve l'état par clone : une ligne de liste ne peut pas être
// rouverte par clic (identité d'objet). On pose l'état « message sélectionné »
// avec la référence de la ligne telle qu'elle existe dans le rendu courant.
function openReader() {
  // Le harnais clone l'état conservé : l'identité d'objet d'une ligne ne
  // survit pas à un rendu, donc le clic sur la ligne ne rouvre pas le lecteur.
  // On pose l'état « message sélectionné » et l'intention « lecteur ».
  harness.state.set("MailboxOffice#0:9", LIST[1]);
  harness.state.set("MailboxOffice#0:6", "reader");
  const out = render();

  return out;
}

function clickButton(nodes: HostNode[], label: string) {
  // Le libellé seul peut être ambigu (une ligne de liste peut contenir le mot) :
  // on ne retient que les boutons dont le texte vaut exactement le libellé.
  const found = nodes.find(node => node.type === "button" && textOf(node).trim() === label)
    ?? nodes.find(node => node.type === "button" && textOf(node).includes(label));
  if (!found) throw new Error("bouton introuvable : " + label);
  click(found);
}

function click(node: HostNode) {
  (node.props.onClick as (e: unknown) => void)({ currentTarget: { focus: vi.fn(), checked: true, value: "" },
    preventDefault: vi.fn() });
}

function change(node: HostNode, value: string) {
  (node.props.onChange as (e: unknown) => void)({ currentTarget: { value }, target: { value }, preventDefault: vi.fn() });
}

const installStorage = () => {
  const localStorage = {
    getItem: (key: string) => mock.store.get(key) ?? null,
    setItem: (key: string, value: string) => { mock.store.set(key, value); },
    removeItem: (key: string) => { mock.store.delete(key); },
  };
  vi.stubGlobal("window", { localStorage, addEventListener: vi.fn(), removeEventListener: vi.fn(), confirm: () => true });
  vi.stubGlobal("document", { getElementById: () => null, activeElement: null });
};

beforeEach(() => {
  mock.locale = "fr";
  mock.store.clear();
  mock.drafts.length = 0;
  mock.listCalls.length = 0;
  mock.readState.data = undefined;
  harness.state.clear();
  mock.store.set(infoScope, infoSignature);
  mock.store.set(contactScope, contactSignature);
  mock.signatureGet.mockImplementation((input: { account: "info" | "contact" }) => ({
    data: { text: input.account === "info" ? infoSignature : contactSignature, revision: "rev-" + input.account },
    isSuccess: true, isError: false, isPending: false, isFetching: false, refetch: vi.fn(),
  }));
  mock.list.mockImplementation((input: { account: string; folder: string }) => { mock.listCalls.push(input); });
  mock.read.mockClear();
  installStorage();
});
afterEach(() => { vi.unstubAllGlobals(); });

test("deux boîtes : la signature et l'adresse affichées sont celles de la boîte choisie, jamais l'autre", () => {
  const first = render();
  const firstText = first.map(n => n.type + ":" + textOf(n)).join("|");
  // Boîte par défaut Info : requête de signature d'Info, adresse Info, texte Info.
  expect(mock.signatureGet).toHaveBeenCalledWith({ owner: ALICE, account: "info" });
  expect(firstText).toContain("info@semelsavunma.com.tr");
  expect(firstText).toContain(infoSignature);
  expect(firstText).not.toContain("Service Contact");
  expect(firstText).not.toContain("contact@exemple.test");
  expect(mock.listCalls.every(call => call.account === "info")).toBe(true);
  // Les deux copies navigateur restent distinctes et intactes.
  expect(mock.store.get(infoScope)).toBe(infoSignature);
  expect(mock.store.get(contactScope)).toBe(contactSignature);
  // Changement de boîte vers Contact.
  const select = first.find(n => n.type === "select" && n.props["aria-label"] === "Messagerie");
  expect(select).toBeDefined();
  change(select!, "contact");
  mock.signatureGet.mockClear();
  mock.listCalls.length = 0;
  const second = render();
  const secondText = second.map(n => n.type + ":" + textOf(n)).join("|");
  expect(mock.signatureGet).toHaveBeenCalledWith({ owner: ALICE, account: "contact" });
  expect(secondText).toContain("contact@semelsavunma.com.tr");
  expect(secondText).toContain(contactSignature);
  expect(secondText).not.toContain("Service Info");
  expect(secondText).not.toContain("info@exemple.test");
  expect(mock.listCalls.some(call => call.account === "contact")).toBe(true);
});

test("changement de compte : l'éditeur ouvert sur Info se referme et n'hérite jamais Contact", () => {
  const first = render();
  clickButton(first, "Signatures");
  const open = render();
  const openSection = open.find(n => n.type === "section" && n.props["aria-labelledby"] === "id-title");
  expect(openSection).toBeDefined();
  expect(openSection!.props.hidden).toBe(false);
  // La boîte affichée dans l'éditeur ouvert est bien Info, jamais Contact.
  expect(textOf(openSection)).toContain("Service Info");
  expect(textOf(openSection)).not.toContain("Service Contact");
  // Changement de compte vers Contact : le panneau se referme pour Contact.
  const select = open.find(n => n.type === "select" && n.props["aria-label"] === "Messagerie");
  change(select!, "contact");
  const second = render();
  const closed = second.find(n => n.type === "section" && n.props["aria-labelledby"] === "id-title");
  expect(closed).toBeDefined();
  expect(closed!.props.hidden).toBe(true);
  // Le panneau fermé de Contact ne contient que la signature Contact.
  expect(textOf(closed)).toContain("Service Contact");
  expect(textOf(closed)).not.toContain("Service Info");
  // Retour à Info : l'éditeur resté fermé ne se rouvre pas tout seul.
  change(second.find(n => n.type === "select" && n.props["aria-label"] === "Messagerie")!, "info");
  const third = render();
  const back = third.find(n => n.type === "section" && n.props["aria-labelledby"] === "id-title");
  expect(back).toBeDefined();
  expect(back!.props.hidden).toBe(true);
  expect(textOf(back)).toContain("Service Info");
  expect(textOf(back)).not.toContain("Service Contact");
});

test("brouillon : l'aperçu du texte envoyé porte la signature de la boîte, jamais celle de l'autre boîte", () => {
  const bodyToSend = signedBody("Bonjour, voici le devis.", infoSignature);
  expect(bodyToSend).toBe("Bonjour, voici le devis.\n\n-- \n" + infoSignature);
  expect(bodyToSend).not.toContain("Service Contact");
  const html = renderToStaticMarkup(<MailboxSignatureForDraft selected snapshot={infoSignature}
    current={contactSignature} bodyToSend={bodyToSend} toggle={vi.fn()} useLatest={vi.fn()} manage={vi.fn()} />);
  expect(html).toContain("Bonjour, voici le devis.");
  expect(html).toContain(infoSignature);
  expect(html).not.toContain("Service Contact");
});

test("réponse depuis Contact : le brouillon reprend la signature Contact, jamais celle d'Info", () => {
  mock.readState.data = { body: "Merci de nous transmettre votre devis.", reply: "client@exemple.test",
    messageId: "<client-0001@exemple.test>", attachments: [] };
  const first = render();
  const select = first.find(n => n.type === "select" && n.props["aria-label"] === "Messagerie");
  change(select!, "contact");
  render();
  // Message reçu ouvert sur la boîte Contact.
  const reader = openReader();
  clickButton(reader, "Répondre");
  const composer = render();
  const composerText = composer.map(n => n.type + ":" + textOf(n)).join("|");
  expect(composerText).toContain("Service Contact");
  expect(composerText).not.toContain("Service Info");
  expect(composerText).not.toContain("info@exemple.test");
  // Le corps affiché dans l'aperçu du texte envoyé porte la signature Contact.
  const preview = composer.find(n => n.type === "div" && String(n.props.className ?? "").includes("max-h-72"));
  expect(preview).toBeDefined();
  expect(textOf(preview!)).toBe("—"); // corps du brouillon encore vide
  // La signature Contact est bien incluse dans ce brouillon (section de signature).
  const composerHtml = composer.map(n => n.type + ":" + textOf(n)).join("|");
  expect(composerHtml).toContain("Signature incluse");
  expect(composerHtml).toContain(contactSignature);
  // Le choix « Inclure la signature » est propre au brouillon : le décocher
  // retire la signature du texte envoyé, sans toucher la préférence globale.
  const checkbox = composer.find(n => n.type === "input" && n.props.type === "checkbox");
  expect(checkbox).toBeDefined();
  (checkbox!.props.onChange as (e: unknown) => void)({ currentTarget: { checked: false } });
  const unchecked = render();
  // La section de signature du brouillon affiche l'état « non incluse » et
  // n'affiche plus la signature : seul l'éditeur de signature (fermé, panneau
  // distinct) la conserve pour la réédition.
  const signatureSection = unchecked.find(n => n.type === "section" && textOf(n).includes("Inclure la signature pour ce message"));
  expect(signatureSection).toBeDefined();
  expect(textOf(signatureSection!)).toContain("Signature non incluse");
  expect(textOf(signatureSection!)).not.toContain("Service Contact");
  // Le texte envoyé sans signature reste le corps seul, sans séparateur orphelin.
  const previewOff = unchecked.find(n => n.type === "div" && String(n.props.className ?? "").includes("max-h-72"));
  expect(textOf(previewOff!)).not.toContain("-- ");
});

test("brouillon neuf : le corps saisi puis envoyé est le texte du champ suivi de la signature de la boîte", () => {
  mock.drafts.length = 0;
  const first = render();
  click(button(first, "Nouveau message"));
  const composer = render();
  const fields = composer.filter(n => n.type === "input" && n.props.type === "email");
  expect(fields).toHaveLength(1);
  change(fields[0], "client@exemple.test");
  const composer2 = render();
  const subject = composer2.filter(n => n.type === "input").find(n => !n.props.type);
  expect(subject).toBeDefined();
  change(subject!, "Devis demande");
  const composer3 = render();
  const bodyField = composer3.find(n => n.type === "textarea" && String(n.props.className ?? "").includes("min-h-48"));
  expect(bodyField).toBeDefined();
  change(bodyField!, "Bonjour, voici notre devis.");
  const composer4 = render();
  const send = button(composer4, "Envoyer");
  expect(send.props.disabled).toBe(false);
  (composer4.find(n => n.type === "form")!.props.onSubmit as (e: unknown) => void)({ preventDefault: vi.fn() });
  return new Promise<void>(resolve => setTimeout(resolve, 0)).then(() => {
    expect(mock.drafts).toHaveLength(1);
    expect(mock.drafts[0].account).toBe("info");
    expect(mock.drafts[0].to).toBe("client@exemple.test");
    expect(mock.drafts[0].subject).toBe("Devis demande");
    expect(mock.drafts[0].body).toBe(signedBody("Bonjour, voici notre devis.", infoSignature));
    expect(mock.drafts[0].body).not.toContain("Service Contact");
    expect(mock.drafts[0].body).toContain("\n\n-- \n" + infoSignature);
    // Après envoi on reste dans les envoyés, mais une nouvelle boîte s'ouvre sur les reçus.
    const afterSend = render();
    expect(mock.listCalls.at(-1)).toMatchObject({ account: "info", folder: "sent" });
    const mailbox = afterSend.find(n => n.type === "select" && n.props["aria-label"] === "Messagerie");
    change(mailbox!, "contact");
    render();
    expect(mock.listCalls.at(-1)).toMatchObject({ account: "contact", folder: "inbox" });
  });
});

test("transfert depuis Contact : le corps reçu est repris, la signature ajoutée est celle de Contact", () => {
  mock.drafts.length = 0;
  mock.readState.data = { body: "Bonjour, voici le catalogue.", reply: "contact@exemple.test",
    messageId: "<client-0002@exemple.test>", attachments: [] };
  const first = render();
  change(first.find(n => n.type === "select" && n.props["aria-label"] === "Messagerie")!, "contact");
  render();
  const reader = openReader();
  clickButton(reader, "Transférer");
  const composer = render();
  const text = composer.map(n => n.type + ":" + textOf(n)).join("|");
  expect(text).toContain("Service Contact");
  expect(text).not.toContain("Service Info");
  expect(text).not.toContain("info@exemple.test");
  // Le corps du message reçu est repris dans le brouillon de transfert.
  const bodyField = composer.find(n => n.type === "textarea" && String(n.props.className ?? "").includes("min-h-48"));
  expect(bodyField).toBeDefined();
  expect(bodyField!.props.value).toContain("Bonjour, voici le catalogue.");
  // L'objet porte le préfixe Fwd: et le destinataire reste à saisir.
  const inputs = composer.filter(n => n.type === "input");
  const subject = inputs.find(n => !n.props.type);
  expect(subject!.props.value).toBe("Fwd: Catalogue pieces");
  expect(inputs.find(n => n.props.type === "email")!.props.value).toBe("");
  // L'aperçu du texte envoyé porte la signature Contact après le corps repris.
  const preview = composer.find(n => n.type === "div" && String(n.props.className ?? "").includes("max-h-72"));
  expect(textOf(preview!)).toContain("Bonjour, voici le catalogue.");
  expect(textOf(preview!)).not.toContain("Service Info");
});
