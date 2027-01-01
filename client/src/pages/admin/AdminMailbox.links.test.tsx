import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DICTIONARIES } from "@/i18n/dictionary";
import { mailboxNavigationCopy } from "./MailboxNavigation";

// Recette 30/BW — anciens liens, onglet inconnu, clavier, langues et compteur
// de messages de la messagerie. Aucune donnée réelle : deux boîtes fictives,
// aucun réseau, aucun envoi. Le composant AdminMailbox est réel ; le transport
// est un double de test.
const mock = vi.hoisted(() => ({
  locale: "fr",
  user: { id: "00000000-0000-4000-8000-000000000001", role: "admin", email: "admin@exemple.test" },
  store: new Map<string, string>(),
  listCalls: [] as { account: string; folder: string; after?: string }[],
  listState: {
    data: { data: [
      { id: "11111111-1111-4111-8111-111111111111", from: "client@exemple.test", to: ["info@semelsavunma.com.tr"],
        subject: "Demande de devis", created_at: "2026-01-05T09:00:00.000Z", last_event: "delivered" },
    ], has_more: false },
    isError: false, isFetching: false, isLoading: false, refetch: vi.fn(),
  },
  errors: [] as string[],
  sent: 0,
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
    list: { useQuery: (input: { account: string; folder: string; after?: string }) => {
      mock.listCalls.push(input);
      return mock.listState;
    } },
    read: { useQuery: () => ({ data: undefined, isLoading: false, isFetching: false, isError: false,
      refetch: vi.fn() }) },
    signatureGet: { useQuery: () => ({ data: { text: "Service Info", revision: "rev" }, isSuccess: true,
      isError: false, isPending: false, isFetching: false, refetch: vi.fn() }) },
    signatureSave: { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) },
    downloadAttachment: { useMutation: () => ({ mutate: vi.fn(), isPending: false, reset: vi.fn() }) },
    send: { useMutation: () => ({ mutate: (input: { to: string }) => { mock.sent++; mock.errors.push(input.to); },
      isPending: false, reset: vi.fn(), error: { message: "ATTACHMENT_SMTP_REJECTED" } }) },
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
    ExternalLink: icon, ArrowUpRight: icon, Globe2: icon,
    CircleAlert: icon, X: icon, Plus: icon, Trash2: icon, Paperclip: icon, Download: icon, FileText: icon,
    Users: icon, Mail: icon, MessageSquare: icon, Phone: icon, MapPin: icon, Clock: icon, Check: icon };
});

// Même harnais minimal que AdminMailbox.forward.test.tsx : états useState
// conservés par position, composants réels, aucun jsdom.
const harness = vi.hoisted(() => {
  const state = new Map<string, unknown>();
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
        return h.expand((element.type as (props: unknown) => unknown)(element.props));
      }
      const out: Record<string, unknown> = { ...element.props };
      if ("children" in out) out.children = h.expand(out.children);
      return { type: element.type, props: out };
    },
    render(component: (props: unknown) => unknown, props: unknown) {
      h.cursor = 0;
      h.error = undefined;
      try {
        const tree = component(props);
        h.last = h.expand(tree);
      } catch (error) {
        h.error = error as Error;
      }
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
const { legacyCommunicationHref, resolveWorkspaceTab } = await import("./CommunicationWorkspaceNav");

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
  if (!("props" in (node as unknown as Record<string, unknown>))) return out;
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
  mock.listCalls.length = 0;
  mock.listState.isError = false;
  mock.listState.isFetching = false;
  mock.errors.length = 0;
  mock.sent = 0;
  harness.state.clear();
  installStorage();
});
afterEach(() => { vi.unstubAllGlobals(); });

test("les anciens liens et un onglet inconnu mènent à un seul espace Communication", () => {
  expect(legacyCommunicationHref("/admin/mailbox")).toBe("/admin/communication");
  expect(legacyCommunicationHref("/admin/mailbox", "?tab=contacts")).toBe("/admin/communication?tab=contacts");
  expect(legacyCommunicationHref("/admin/emails")).toBe("/admin/communication?tab=templates");
  expect(legacyCommunicationHref("/admin/messages")).toBe("/admin/communication?tab=channels");
  // Un onglet inconnu retombe sur la boîte mail, jamais sur une page vide.
  expect(legacyCommunicationHref("/admin/mailbox", "?tab=inconnu")).toBe("/admin/communication");
  expect(legacyCommunicationHref("/admin/messages", "?tab=inconnu")).toBe("/admin/communication?tab=channels");
  expect(resolveWorkspaceTab("?tab=inconnu")).toBe("mailbox");
  expect(resolveWorkspaceTab("?tab=channels&panel=newsletter")).toBe("channels");
});

test("le sélecteur localisé propose les deux identités de boîte", () => {
  for (const locale of Object.keys(DICTIONARIES) as (keyof typeof DICTIONARIES)[]) {
    mock.locale = locale;
    harness.state.clear();
    const nodes = render();
    const select = nodes.find(n => n.type === "select" && n.props["aria-label"]);
    expect(textOf(select)).toContain("info@semelsavunma.com.tr");
    expect(textOf(select)).toContain("contact@semelsavunma.com.tr");
    // Le nom accessible du sélecteur suit la langue (pas de libellé figé).
    expect(String(select?.props["aria-label"])).toBe(DICTIONARIES[locale]["adm.mailbox"]);
  }
});

test("le lanceur webmail localisé ne transmet aucun identifiant et reste disponible hors connexion", () => {
  const names = { fr: "Webmails", tr: "Web posta", ar: "بريد الويب", en: "Webmail", uk: "Вебпошта", ru: "Веб-почта" };
  mock.listState.isError = true;
  try {
    for (const locale of Object.keys(names) as (keyof typeof names)[]) {
      mock.locale = locale;
      harness.state.clear();
      const nodes = render();
      const button = nodes.find(n => n.type === "button" && n.props["aria-haspopup"] === "dialog" && textOf(n).includes(names[locale]));
      expect(button?.props.type).toBe("button");
      const dialog = nodes.find(n => n.type === "dialog" && n.props.id === button?.props["aria-controls"]);
      expect(dialog?.props.dir).toBe(locale === "ar" ? "rtl" : "ltr");
      const links = nodes.filter(n => n.type === "a" && n.props.target === "_blank");
      expect(links.map(n => n.props.href)).toEqual([
        "https://webmail.semelsavunma.com.tr/", "https://webmail.semelsavunma.com/",
        "https://mail.google.com/mail/", "https://outlook.office.com/owa/",
      ]);
      for (const link of links) expect(link.props).toMatchObject({ rel: "noopener noreferrer", referrerPolicy: "no-referrer" });
    }
  } finally {
    mock.listState.isError = false;
  }
});

test("le bouton de reprise localisé relance la liste une seule fois", () => {
  mock.listState.isError = true;
  for (const locale of ["fr", "en", "tr", "ar", "ru", "uk"] as const) {
    mock.locale = locale;
    harness.state.clear();
    const nodes = render();
    const alert = nodes.find(n => n.type === "p" && n.props.role === "alert");
    expect(alert).toBeDefined();
    expect(textOf(alert)).toContain(mailboxNavigationCopy[locale].list);
    const retry = nodes.find(n => n.type === "button" && n.props.type === "button" &&
      textOf(n).includes(mailboxNavigationCopy[locale].retry) && n.props.disabled !== true);
    expect(retry).toBeDefined();
    mock.listState.refetch.mockClear();
    (retry!.props.onClick as () => void)();
    expect(mock.listState.refetch).toHaveBeenCalledTimes(1);
  }
  mock.listState.isError = false;
});

test("les raccourcis de l'espace sont de vrais liens et la liste charge la boîte par défaut", () => {
  mock.listCalls.length = 0;
  const nodes = render();
  expect(mock.listCalls[0]).toMatchObject({ account: "info", folder: "inbox" });
  const links = nodes.filter(n => n.type === "a").map(n => String(n.props.href));
  expect(links).toContain("/admin/communication?tab=channels&panel=newsletter");
  expect(links).toContain("/admin/communication?tab=channels&panel=reviews");
  expect(links).toContain("/admin/communication?tab=workflow&panel=history");
  expect(links).toContain("/admin/communication?tab=workflow&panel=plans");
});

test("le changement de boîte sélectionne le bon compte sans lancer d'envoi", () => {
  const nodes = render();
  const select = nodes.find(n => n.type === "select" && n.props["aria-label"]);
  (select!.props.onChange as (e: unknown) => void)({ currentTarget: { value: "contact" }, target: { value: "contact" } });
  const after = render();
  const chosen = after.find(n => n.type === "select" && n.props["aria-label"]);
  expect(String(chosen?.props.value)).toBe("contact");
  expect(mock.listCalls.at(-1)).toMatchObject({ account: "contact" });
  // Le formulaire d'envoi n'a pas été soumis par ce changement de boîte.
  expect(mock.sent).toBe(0);
});
