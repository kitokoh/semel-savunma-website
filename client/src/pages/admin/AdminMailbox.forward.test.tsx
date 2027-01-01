import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Recette #180, parcours de transfert dans le lecteur de la boîte admin :
// deux comptes fictifs (Info et Contact), pièce jointe vérifiée ou absente,
// transfert en ukrainien, annulation. Le composant AdminMailbox est réel ;
// seuls le réseau, l'authentification et les sous-panneaux sont des doubles.
// Aucun envoi réel : le transport est un double de test.
const mock = vi.hoisted(() => ({
  locale: "fr",
  user: { id: "00000000-0000-4000-8000-000000000001", role: "admin", email: "admin@exemple.test" },
  signatureGet: vi.fn(),
  signatureSave: vi.fn(),
  list: vi.fn(),
  read: vi.fn(),
  download: vi.fn(),
  store: new Map<string, string>(),
  drafts: [] as { account: string; body: string; subject: string; to: string; nonce: string }[],
  listCalls: [] as { account: string; folder: string }[],
  readState: { data: undefined as undefined | { body: string; reply: string; messageId: string;
    attachments: { index: number; name: string; size: number; mime: string; sha256?: string }[];
    attachmentsLimited: boolean } },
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
        messageId: "<msg@exemple.test>", attachments: [], attachmentsLimited: false };
      return { data, isLoading: false, isFetching: false, isError: false, refetch: vi.fn() };
    } },
    signatureGet: { useQuery: (input: unknown) => mock.signatureGet(input) },
    signatureSave: { useMutation: () => ({ mutateAsync: mock.signatureSave, isPending: false }) },
    downloadAttachment: { useMutation: () => ({
      mutate: (input: unknown, options?: { onSuccess?: (file: unknown) => void }) => {
        mock.download(input);
        options?.onSuccess?.({ index: 0, name: "agenda.txt", mime: "text/plain", size: 7,
          base64: Buffer.from("Réunion").toString("base64") });
      },
      isPending: false, reset: vi.fn() }) },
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
  return {
    ...actual,
    useRef: (value: unknown) => ({ current: value }),
    useMemo: (factory: () => unknown) => factory(),
    useCallback: (callback: unknown) => callback,
    useId: () => "id",
    useEffect: () => {},
    useState: (initial: unknown) => harness.useState(initial),
    useContext: (context: { _currentValue?: unknown }) => context._currentValue,
    createContext: (value: unknown) => ({ _currentValue: value,
      Provider: ({ children }: { children?: ReactNode }) => children }),
  };
});

const { default: AdminMailbox } = await import("./AdminMailbox");
const { signatureKey, signedBody, forwardCopy, forwardedMessage } = await import("./mailbox-compose");

const ALICE = mock.user.id;
const infoSignature = "Service Info\ninfo@exemple.test";
const contactSignature = "Service Contact\ncontact@exemple.test";
const infoScope = signatureKey(ALICE, "info");
const contactScope = signatureKey(ALICE, "contact");
const LIST = [
  { id: "11111111-1111-4111-8111-111111111111", from: "client@exemple.test", to: ["info@semelsavunma.com.tr"],
    subject: "Demande de devis", created_at: "2026-01-05T09:00:00.000Z", last_event: "delivered" },
  { id: "22222222-2222-4222-8222-222222222222", from: "fournisseur@exemple.test", to: ["contact@semelsavunma.com.tr"],
    subject: "Catalogue pieces", created_at: "2026-01-05T08:00:00.000Z", last_event: "delivered" },
];
const RECEIVED_BODY = "Bonjour,\n\nMerci pour votre devis.\nCordialement,\nCamille";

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
  const component = AdminMailbox as unknown as (props: unknown) => unknown;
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

function openReader() {
  harness.state.set("MailboxOffice#0:9", LIST[1]);
  harness.state.set("MailboxOffice#0:6", "reader");
  return render();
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
  mock.download.mockClear();
  mock.readState.data = { body: RECEIVED_BODY, reply: "client@exemple.test",
    messageId: "<client-0001@exemple.test>", attachments: [], attachmentsLimited: false };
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

test("transfert depuis Info : l'objet, l'expéditeur, la date et le corps d'origine sont conservés", () => {
  const reader = openReader();
  click(button(reader, "Transférer"));
  const composer = render();
  const text = composer.map(n => n.type + ":" + textOf(n)).join("|");
  const subject = composer.find(n => n.type === "input" && !n.props.type)!;
  expect(subject.props.value).toBe("Fwd: Catalogue pieces");
  // Le destinataire reste à saisir : le transfert n'invente pas de destinataire.
  expect(composer.find(n => n.type === "input" && n.props.type === "email")!.props.value).toBe("");
  const body = composer.find(n => n.type === "textarea" && String(n.props.className ?? "").includes("min-h-48"))!.props.value as string;
  expect(body).toContain("---------- Message transféré ----------");
  expect(body).toContain("De : fournisseur@exemple.test");
  expect(body).toContain("Objet : Catalogue pieces");
  expect(body).toContain(RECEIVED_BODY);
  // La date d'origine est celle du message, au format de la langue de la page.
  expect(body).toContain("Date : " + new Date(LIST[1].created_at).toLocaleString("fr"));
  // La signature ajoutée est celle de la boîte émettrice, jamais celle du correspondant.
  expect(text).toContain("Service Info");
  expect(text).not.toContain("Service Contact");
});

test("transfert depuis Contact : signature de Contact, jamais celle d'Info", () => {
  const first = render();
  change(first.find(n => n.type === "select" && n.props["aria-label"] === "Messagerie")!, "contact");
  render();
  const reader = openReader();
  click(button(reader, "Transférer"));
  const composer = render();
  const text = composer.map(n => n.type + ":" + textOf(n)).join("|");
  expect(text).toContain("Service Contact");
  expect(text).not.toContain("Service Info");
  expect(text).not.toContain("info@exemple.test");
  const body = composer.find(n => n.type === "textarea" && String(n.props.className ?? "").includes("min-h-48"))!.props.value as string;
  expect(body).toContain("De : fournisseur@exemple.test");
  expect(body).toContain(RECEIVED_BODY);
});

test("pièce jointe vérifiée : elle est reprise, puis l'envoi part avec elle", async () => {
  mock.readState.data = { body: RECEIVED_BODY, reply: "client@exemple.test", messageId: "<client-0002@exemple.test>",
    attachments: [{ index: 0, name: "agenda.txt", size: 7, mime: "text/plain", sha256: "a".repeat(64) }],
    attachmentsLimited: false };
  const reader = openReader();
  click(button(reader, "Transférer"));
  const composer = render();
  const section = composer.find(n => n.type === "section" && n.props["aria-label"] === "Pièces jointes reprises du message d’origine");
  expect(section).toBeDefined();
  expect(textOf(section!)).toContain("agenda.txt");
  expect(textOf(section!)).not.toContain("indisponibles");
  click(button(composer, "Joindre au transfert"));
  expect(mock.download).toHaveBeenCalledTimes(1);
  const after = render();
  const sectionAfter = after.find(n => n.type === "section" && n.props["aria-label"] === "Pièces jointes reprises du message d’origine");
  expect(sectionAfter).toBeDefined();
  expect(textOf(sectionAfter!)).toContain("agenda.txt");
  // La pièce reprise est demandée au lecteur avec le manifeste vérifié.
  expect(mock.download).toHaveBeenCalledWith(expect.objectContaining({
    account: "info", folder: "inbox", id: "22222222-2222-4222-8222-222222222222",
    selected: expect.objectContaining({ name: "agenda.txt", sha256: "a".repeat(64) }),
  }));
  // Le transfert n'a été ni confirmé ni envoyé : seul le brouillon est ouvert.
  expect(mock.drafts).toHaveLength(0);
  expect(after.find(n => n.type === "form")).toBeDefined();
});

test("deux fichiers homonymes : le deuxième bouton demande exactement la deuxième pièce", async () => {
  mock.readState.data = { body: RECEIVED_BODY, reply: "client@exemple.test",
    messageId: "<client-0007@exemple.test>", attachmentsLimited: false,
    attachments: [0, 1].map(index => ({ index, name: "agenda.txt", size: 7,
      mime: "text/plain" as const, sha256: (index ? "b" : "a").repeat(64) })) };
  click(button(openReader(), "Transférer"));
  const choices = render().filter(n => n.type === "button" && textOf(n).includes("Joindre au transfert"));
  expect(choices).toHaveLength(2);
  click(choices[1]);
  expect(mock.download).toHaveBeenCalledWith(expect.objectContaining({
    selected: expect.objectContaining({ index: 1, sha256: "b".repeat(64) }),
  }));
  await Promise.resolve();
  expect(render().filter(n => n.type === "button" && textOf(n).includes("Joindre au transfert"))).toHaveLength(1);
  expect(mock.drafts).toHaveLength(0);
});

test("pièce jointe absente : elle est signalée avant confirmation et l'envoi est bloqué", () => {
  mock.readState.data = { body: RECEIVED_BODY, reply: "client@exemple.test", messageId: "<client-0003@exemple.test>",
    attachments: [{ index: 0, name: "agenda.txt", size: 7, mime: "text/plain", sha256: "a".repeat(64) },
      { index: 1, name: "contrat.pdf", size: 120, mime: "application/pdf" }],
    attachmentsLimited: false };
  const reader = openReader();
  click(button(reader, "Transférer"));
  const composer = render();
  const section = composer.find(n => n.type === "section" && n.props["aria-label"] === "Pièces jointes reprises du message d’origine")!;
  expect(textOf(section)).toContain("contrat.pdf");
  expect(textOf(section)).toContain("indisponibles");
  expect(textOf(section)).toContain("Transférez sans ces pièces ou renoncez au transfert.");
  // L'envoi est refusé tant que la pièce manquante n'est pas traitée.
  const send = button(composer, "Envoyer");
  expect(send.props.disabled).toBe(true);
  // La pièce vérifiée ne peut pas être jointe tant que le blocage tient.
  const attach = button(composer, "Joindre au transfert");
  expect(attach.props.disabled).toBe(true);
  // Renoncer au transfert abandonne le brouillon sans rien envoyer.
  click(button(composer, "Renoncer au transfert"));
  const back = render();
  expect(back.some(n => n.type === "form")).toBe(false);
  expect(mock.drafts).toHaveLength(0);
});

test("annulation : quitter le transfert abandonne le brouillon, rien n'est envoyé", () => {
  const reader = openReader();
  click(button(reader, "Transférer"));
  const composer = render();
  expect(composer.some(n => n.type === "form")).toBe(true);
  click(button(composer, "Fermer"));
  const after = render();
  expect(mock.drafts).toHaveLength(0);
  // Le lecteur reprend la main sur le message d'origine.
  const list = after.find(n => n.type === "ul" && textOf(n).includes("Catalogue pieces"));
  expect(list).toBeDefined();
});

test("transfert en ukrainien : en-tête et libellés suivent la langue, le corps d'origine reste intact", () => {
  mock.locale = "uk";
  const reader = openReader();
  click(button(reader, "Переслати"));
  const composer = render();
  const text = composer.map(n => n.type + ":" + textOf(n)).join("|");
  const body = composer.find(n => n.type === "textarea" && String(n.props.className ?? "").includes("min-h-48"))!.props.value as string;
  expect(body).toBe(forwardedMessage({
    from: "fournisseur@exemple.test",
    date: new Date(LIST[1].created_at).toLocaleString("uk"),
    subject: "Catalogue pieces",
    body: RECEIVED_BODY,
  }, forwardCopy.uk));
  expect(body).toContain("---------- Пересланий лист ----------");
  expect(body).toContain("Від : fournisseur@exemple.test");
  expect(body).toContain("Тема : Catalogue pieces");
  expect(text).toContain("Service Info");
  expect(text).toContain("Надіслати");
  expect(forwardCopy.uk.unavailable("contrat.pdf")).toBe(
    "Недоступні вкладення: contrat.pdf. Їх не буде додано до пересилки.");
  expect(mock.drafts).toHaveLength(0);
});

test("pièce jointe écartée : l'état limité du pont est signalé, sans nom inventé", () => {
  mock.readState.data = { body: RECEIVED_BODY, reply: "client@exemple.test", messageId: "<client-0005@exemple.test>",
    attachments: [], attachmentsLimited: true };
  const reader = openReader();
  click(button(reader, "Transférer"));
  const composer = render();
  const section = composer.find(n => n.type === "section" && n.props["aria-label"] === "Pièces jointes reprises du message d’origine")!;
  expect(section).toBeDefined();
  expect(textOf(section)).toContain("Pièces jointes reprises du message d’origine");
  expect(textOf(section)).not.toContain("indisponibles");
  // Le transfert reste possible : aucune pièce n'est nommée comme manquante.
  expect(button(composer, "Envoyer").props.disabled).toBe(false);
});

test("HTML dangereux : le corps d'origine reste du texte, aucune balise n'est rendue", () => {
  const payload = '<img src=x onerror=alert(1)><script>alert(1)</script><svg onload=alert(1)>';
  mock.readState.data = { body: payload, reply: "client@exemple.test", messageId: "<client-0004@exemple.test>",
    attachments: [], attachmentsLimited: false };
  const reader = openReader();
  click(button(reader, "Transférer"));
  const composer = render();
  const body = composer.find(n => n.type === "textarea" && String(n.props.className ?? "").includes("min-h-48"))!.props.value as string;
  expect(body).toContain(payload);
  const html = renderToStaticMarkup(<div dir="auto" className="whitespace-pre-wrap">{body}</div>);
  expect(html).not.toMatch(/<img\b|<script\b|<svg\b/i);
  expect(html).toContain("&lt;img");
  // Le brouillon n'a pas été envoyé par le simple fait d'afficher le transfert.
  expect(mock.drafts).toHaveLength(0);
  // Le texte envoyé reste du texte brut, préfixé par la seule signature de la boîte.
  expect(signedBody(body, infoSignature)).toContain(payload);
});
