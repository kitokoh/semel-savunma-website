import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import { DocumentSettings } from "./DocumentSettings";
import { SigningImages } from "@/components/SigningImages";
import {
  docTypeCopy,
  documentCopy,
  requestCopy,
  tradeDocTypes,
  type MarkChoices,
  type Signer,
  type TradeProfile,
} from "@shared/documentCopy";
import { normalizeMarks, privateProfile } from "../../../../../server/services/trade-profile";

// Recette du lot BM · Paramètres des documents (#200).
//
// Uniquement des données fictives : deux signataires (Aline / Bruno), une
// société et des images JPEG générées en mémoire. Aucune image, aucun compte
// ni aucune donnée réelle n'est lu ou écrit.
//
// Le dépôt n'a pas de DOM de test (jsdom n'est pas une dépendance) : le
// composant réel DocumentSettings et le composant réel SigningImages sont
// rendus par un harnais d'état minimal, sur le modèle de
// AdminMailbox.signature.test.tsx. Le moteur PDF, le routeur tRPC et le
// service de profils ne sont pas modifiés : seul le schéma serveur
// `privateProfile` est importé pour vérifier que le formulaire produit bien
// des profils qu'il accepte tels quels.

const mock = vi.hoisted(() => ({
  locale: "fr",
  own: { data: undefined as Signer | undefined, isError: false },
  company: { data: undefined as TradeProfile | undefined, isError: false },
  permissions: { data: { superAdmin: true } as { superAdmin?: boolean } | undefined },
  save: { calls: [] as Signer[], isPending: false, isError: false, isSuccess: false },
  saveTrade: { calls: [] as TradeProfile[], isPending: false, isError: false, isSuccess: false },
  invalidated: [] as string[],
  refetched: [] as string[],
}));

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return {
    useI18n: () => {
      const locale = mock.locale as keyof typeof DICTIONARIES;
      const dictionary = DICTIONARIES[locale] as Record<string, string>;
      return { locale, dir: locale === "ar" ? "rtl" : "ltr", t: (key: string) => dictionary[key] ?? key };
    },
  };
});

vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({
      commercialFlow: {
        signingDefaults: { invalidate: () => { mock.invalidated.push("signingDefaults"); } },
      },
    }),
    admin: {
      privileges: { useQuery: () => ({ data: mock.permissions.data, isError: false }) },
    },
    commercialFlow: {
      tradeCompany: {
        useQuery: () => ({
          data: mock.company.data,
          isError: mock.company.isError,
          refetch: () => { mock.refetched.push("tradeCompany"); },
        }),
      },
      mySigner: {
        useQuery: () => ({
          data: mock.own.data,
          isError: mock.own.isError,
          refetch: () => { mock.refetched.push("mySigner"); },
        }),
      },
      saveMySigner: {
        useMutation: (options?: { onSuccess?: () => void }) => ({
          mutate: (input: Signer) => {
            mock.save.calls.push(input);
            if (mock.save.isSuccess) options?.onSuccess?.();
          },
          isPending: mock.save.isPending,
          isError: mock.save.isError,
          isSuccess: mock.save.isSuccess,
        }),
      },
      saveTradeCompany: {
        useMutation: (options?: { onSuccess?: () => void }) => ({
          mutate: (input: TradeProfile) => {
            mock.saveTrade.calls.push(input);
            if (mock.saveTrade.isSuccess) options?.onSuccess?.();
          },
          isPending: mock.saveTrade.isPending,
          isError: mock.saveTrade.isError,
          isSuccess: mock.saveTrade.isSuccess,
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
    useEffect: () => {},
    useRef: (value: unknown) => ({ current: value }),
    useMemo: (factory: () => unknown) => factory(),
    useCallback: (callback: unknown) => callback,
    useId: () => "id",
  };
});

// ── Images fictives : un JPEG 20×20 rouge uni, généré pour ce test ─────────
// (data:image/jpeg;base64,… décodable par jpeg-js, utilisé par normalizeMarks)
const SIGNATURE =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAQDAwMDAgQDAwMEBAQFBgoGBgUFBgwICQcKDgwPDg4MDQ0PERYTDxAVEQ0NExoTFRcYGRkZDxIbHRsYHRYYGRgBBAQEBgUGCwYGCxgQDRAYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGP/AABEIABQAFAMBEQACEQEDEQH/xAGiAAABBQEBAQEBAQAAAAAAAAAAAQIDBAUGBwgJCgsQAAIBAwMCBAMFBQQEAAABfQECAwAEEQUSITFBBhNRYQcicRQygZGhCCNCscEVUtHwJDNicoIJChYXGBkaJSYnKCkqNDU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6g4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2drh4uPk5ebn6Onq8fLz9PX29/j5+gEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoLEQACAQIEBAMEBwUEBAABAncAAQIDEQQFITEGEkFRB2FxEyIygQgUQpGhscEJIzNS8BVictEKFiQ04SXxFxgZGiYnKCkqNTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqCg4SFhoeIiYqSk5SVlpeYmZqio6Slpqeoqaqys7S1tre4ubrCw8TFxsfIycrS09TV1tfY2dri4+Tl5ufo6ery8/T19vf4+fr/2gAMAwEAAhEDEQA/APF6/KT+/goAKACgAoAKACgAoAKAP//Z";
const STAMP = SIGNATURE;
const LOGO = SIGNATURE;

// Signataires fictifs : marques booléennes, aucune image réelle.
const alice: Signer = {
  name: "Aline Fictive",
  position: "Responsable fictive",
  signature: SIGNATURE,
  stamp: STAMP,
  defaults: { signature: true, stamp: false, request: false },
  byType: { invoice: { signature: false, stamp: true, request: true } },
};
// Deuxième opérateur fictif, sans image ni surcharge : le changement
// d'opérateur doit afficher ses choix, jamais ceux du premier.
const bruno: Signer = {
  name: "Bruno Fictif",
  position: "Commercial fictif",
  defaults: { signature: false, stamp: true, request: true },
};
const firm: TradeProfile = {
  legalName: "Société Fictive SARL",
  address: "1 rue du Test",
  country: "Türkiye",
  email: "contact@exemple.test",
  phone: "",
  taxOffice: "",
  taxNumber: "",
  ncage: "",
  origin: "",
  incoterm: "",
  payment: "",
  bank: "",
  beneficiary: "",
  iban: "",
  swift: "",
  notes: "",
  logo: LOGO,
};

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

function render() {
  const component = DocumentSettings as unknown as (props: unknown) => unknown;
  for (let round = 0; round < 8; round++) {
    harness.render(component, {});
    if (harness.error) throw harness.error;
  }
  return hosts(harness.last as HostNode);
}

function buttons(nodes: HostNode[], label: string) {
  return nodes.filter((node) => node.type === "button" && textOf(node).trim() === label);
}
function click(node: HostNode) {
  (node.props.onClick as (e: unknown) => void)({ preventDefault: vi.fn(), currentTarget: { value: "" } });
}
function toggle(node: HostNode, checked: boolean) {
  (node.props.onChange as (e: unknown) => void)({ target: { checked } });
}
function submitForm(nodes: HostNode[]) {
  const form = nodes.find((node) => node.type === "form");
  if (!form) throw new Error("formulaire introuvable");
  (form.props.onSubmit as (e: unknown) => void)({ preventDefault: vi.fn() });
}
// Ligne « type de document » : le bloc qui porte le libellé traduit du type.
function typeRow(nodes: HostNode[], label: string) {
  const span = nodes.find((node) => node.type === "span" && textOf(node) === label);
  if (!span) return undefined;
  return nodes.find((node) => {
    if (node.type !== "div") return false;
    const kids = Array.isArray(node.props.children) ? node.props.children : [node.props.children];
    return kids.some((kid) => kid === span);
  });
}
function rowNodes(nodes: HostNode[], label: string) {
  const row = typeRow(nodes, label);
  if (!row) throw new Error("ligne introuvable : " + label);
  return hosts(row);
}
function checkboxesOf(row: HostNode[]) {
  return row.filter((node) => node.type === "input" && node.props.type === "checkbox");
}
function statuses(nodes: HostNode[]) {
  return nodes.filter((node) => node.props.role === "status");
}

// ── Remise à zéro entre les tests ──────────────────────────────────────────
beforeEach(() => {
  mock.locale = "fr";
  mock.own.data = alice;
  mock.own.isError = false;
  mock.company.data = firm;
  mock.company.isError = false;
  mock.permissions.data = { superAdmin: true };
  mock.save.calls.length = 0;
  mock.save.isPending = false;
  mock.save.isError = false;
  mock.save.isSuccess = false;
  mock.saveTrade.calls.length = 0;
  mock.saveTrade.isPending = false;
  mock.saveTrade.isError = false;
  mock.saveTrade.isSuccess = false;
  mock.invalidated.length = 0;
  mock.refetched.length = 0;
  harness.state.clear();
});
afterEach(() => { vi.unstubAllGlobals(); });

// ── 1. Changement d'opérateur ──────────────────────────────────────────────
test("changement d'opérateur : le second signataire affiche ses choix, jamais ceux du premier, et enregistre son propre profil", () => {
  const first = render();
  // Champs du signataire : les deux premiers champs texte du formulaire
  // personnel (le formulaire société suit dans le même document).
  const firstInputs = first.filter((node) => node.type === "input" && !node.props.type).slice(0, 2);
  expect(firstInputs.map((node) => node.props.value)).toEqual(["Aline Fictive", "Responsable fictive"]);

  // Le profil enregistré par Aline porte son type de document explicite.
  submitForm(first);
  expect(mock.save.calls).toHaveLength(1);
  expect(mock.save.calls[0].name).toBe("Aline Fictive");
  expect(mock.save.calls[0].byType?.invoice).toEqual({ signature: false, stamp: true, request: true });
  expect(mock.save.calls[0].byType?.packing).toBeUndefined();

  // Changement d'opérateur : le profil lu est désormais celui de Bruno.
  mock.save.calls.length = 0;
  mock.own.data = bruno;
  harness.state.clear();
  const second = render();
  const secondInputs = second.filter((node) => node.type === "input" && !node.props.type).slice(0, 2);
  expect(secondInputs.map((node) => node.props.value)).toEqual(["Bruno Fictif", "Commercial fictif"]);
  // Aucune image du premier opérateur ne subsiste dans le profil signataire
  // (le logo fictif de la société reste affiché dans sa propre section).
  expect(second.filter((node) => node.type === "img").map((node) => node.props.alt)).toEqual(["Logo"]);
  // Ses cases à cocher sont les siennes : signature décochée, cachet coché.
  const defaults = second.filter((node) => node.type === "input" && node.props.type === "checkbox").slice(0, 3);
  expect(defaults.map((box) => box.props.checked)).toEqual([false, true, true]);
  // Aucune surcharge par type héritée d'Aline : pas de bouton « Automatique ».
  expect(buttons(second, "Automatique")).toHaveLength(0);

  // Le profil de Bruno est accepté par le schéma serveur tel quel et ne
  // contient aucune image ni surcharge du précédent.
  submitForm(second);
  expect(mock.save.calls).toHaveLength(1);
  const saved = privateProfile.parse(mock.save.calls[0]);
  expect(saved.name).toBe("Bruno Fictif");
  expect(saved.signature).toBeUndefined();
  expect(saved.stamp).toBeUndefined();
  expect(saved.byType).toBeUndefined();
  expect(saved.defaults).toEqual({ signature: false, stamp: true, request: true });
});

// ── 2. Messages d'erreur ───────────────────────────────────────────────────
test("messages d'erreur : lecture, enregistrement et profil société signalent l'échec sans jamais afficher « Enregistré »", () => {
  // Lecture du profil impossible : une alerte pour le signataire, une pour la société.
  mock.own.isError = true;
  mock.company.isError = true;
  mock.permissions.data = { superAdmin: false };
  const readFailed = render();
  const alerts = readFailed.filter((node) => node.props.role === "alert");
  expect(alerts).toHaveLength(2);
  expect(alerts.every((node) => textOf(node) === "Chargement impossible.")).toBe(true);

  // Enregistrement en échec : message d'erreur, pas de confirmation.
  mock.own.isError = false;
  mock.company.isError = false;
  mock.save.isError = true;
  const saveFailed = render();
  expect(statuses(saveFailed)).toHaveLength(1);
  expect(textOf(statuses(saveFailed)[0])).toBe("Chargement impossible.");
  expect(saveFailed.some((node) => textOf(node) === "Enregistré")).toBe(false);
  // Le bouton reste utilisable pour réessayer.
  expect(buttons(saveFailed, "Enregistrer")[0].props.disabled).toBe(false);

  // Enregistrement en cours : bouton désactivé.
  mock.save.isError = false;
  mock.save.isPending = true;
  expect(buttons(render(), "Enregistrer")[0].props.disabled).toBe(true);

  // Enregistrement réussi : confirmation affichée, et invalidation des défauts.
  mock.save.isPending = false;
  mock.save.isSuccess = true;
  const ok = render();
  expect(textOf(statuses(ok)[0])).toBe("Enregistré");
  submitForm(ok);
  expect(mock.invalidated).toContain("signingDefaults");
  expect(mock.refetched).toContain("mySigner");

  // Le profil société a ses propres messages, indépendants de ceux du signataire.
  mock.save.isSuccess = false;
  mock.permissions.data = { superAdmin: true };
  mock.saveTrade.isError = true;
  const tradeFailed = render();
  const tradeStatus = statuses(tradeFailed)[statuses(tradeFailed).length - 1];
  expect(textOf(tradeStatus)).toBe("Chargement impossible.");
  // Aucune alerte de lecture : la section société ne signale que son enregistrement.
  expect(tradeFailed.filter((node) => node.props.role === "alert").map((node) => textOf(node))).toEqual([]);
  mock.saveTrade.isError = false;
  mock.saveTrade.isSuccess = true;
  const tradeOk = render();
  const tradeOkStatuses = statuses(tradeOk);
  expect(textOf(tradeOkStatuses[tradeOkStatuses.length - 1])).toBe("Enregistré");
});

// Enveloppe minimale : SigningImages lit la langue par useI18n, déjà simulé.
function I18nLike({ children }: { children?: ReactNode }) {
  return <>{children}</>;
}

// ── 3. Suppression d'une marque ────────────────────────────────────────────
test("suppression d'une marque : le bouton Retirer du cachet le retire de l'aperçu et du profil enregistré, la signature reste", () => {
  const first = render();
  // Aperçu : les deux images du signataire sont visibles avant suppression.
  // (Le troisième <img> est le logo fictif de la société, section distincte.)
  const imagesBefore = first.filter((node) => node.type === "img");
  expect(imagesBefore.map((node) => node.props.alt)).toEqual(["Signature", "Cachet", "Logo"]);
  expect(imagesBefore.slice(0, 2).map((node) => node.props.src)).toEqual([SIGNATURE, STAMP]);

  // Deux boutons Retirer du signataire (signature puis cachet) et celui du logo société.
  const removeButtons = buttons(first, "Retirer");
  expect(removeButtons).toHaveLength(3);
  // Second bouton = cachet (ordre signature puis cachet).
  click(removeButtons[1]);

  const second = render();
  const imagesAfter = second.filter((node) => node.type === "img");
  expect(imagesAfter.map((node) => node.props.alt)).toEqual(["Signature", "Logo"]);
  expect(imagesAfter.map((node) => node.props.src)).toEqual([SIGNATURE, LOGO]);
  expect(second.some((node) => node.props.alt === "Cachet")).toBe(false);
  // Il ne reste que deux boutons Retirer : la signature et le logo société.
  expect(buttons(second, "Retirer")).toHaveLength(2);

  // Enregistrement : le cachet a disparu du profil, la signature est conservée.
  submitForm(second);
  expect(mock.save.calls).toHaveLength(1);
  expect(mock.save.calls[0].stamp).toBeUndefined();
  expect(mock.save.calls[0].signature).toBe(SIGNATURE);
  const parsed = privateProfile.parse(mock.save.calls[0]);
  expect(parsed.stamp).toBeUndefined();
  expect(parsed.signature).toBe(SIGNATURE);

  // Le retrait d'une marque ne touche pas aux choix par type.
  expect(mock.save.calls[0].byType).toEqual({ invoice: { signature: false, stamp: true, request: true } });
});

// ── 4. Refus d'un fichier déguisé ──────────────────────────────────────────
test("refus d'un fichier déguisé : un fichier texte renommé .png est refusé avec le message dédié, sans image ni envoi", async () => {
  // Un « PNG » qui n'en est pas un : type déclaré image/png, contenu texte.
  const disguised = new File(["ceci n'est pas une image"], "signature.png", { type: "image/png" });
  const onChange = vi.fn();
  const onBusy = vi.fn();
  // createImageBitmap réel (Node 22+) échoue sur ces octets ; on le remplace
  // par un double qui échoue comme le navigateur le ferait.
  const decode = vi.fn().mockRejectedValue(new Error("Not a valid image"));
  vi.stubGlobal("createImageBitmap", decode);

  // Le composant réel SigningImages est monté par le harnais pour capturer
  // le gestionnaire de changement du champ fichier.
  const Host = () => (
    <SigningImages value={{}} onChange={onChange} onBusy={onBusy} />
  );
  harness.state.clear();
  harness.render(Host as unknown as (props: unknown) => unknown, {});
  if (harness.error) throw harness.error;
  const nodes = hosts(harness.last as HostNode);
  const fileInput = nodes.find((node) => node.type === "input" && node.props.type === "file");
  expect(fileInput).toBeDefined();

  await (fileInput!.props.onChange as (e: unknown) => Promise<void>)({
    target: { files: [disguised], value: "x" },
  });

  // Aucune image n'a été transmise au parent : le décodage du fichier déguisé
  // a échoué et rien n'a été retenu pour l'aperçu ni pour l'enregistrement.
  expect(decode).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
  expect(onBusy).toHaveBeenCalledWith(true);
  expect(onBusy).toHaveBeenLastCalledWith(false);

  // Le message d'erreur du composant est affiché après le rendu.
  harness.render(Host as unknown as (props: unknown) => unknown, {});
  const after = hosts(harness.last as HostNode);
  const alerts = after.filter((node) => node.props.role === "alert");
  expect(alerts).toHaveLength(1);
  expect(textOf(alerts[0])).toBe("Choisissez un JPG ou PNG de 4 Mo maximum.");
  // Aucune image d'aperçu n'est affichée pour le fichier refusé.
  expect(after.some((node) => node.type === "img")).toBe(false);
});

test("refus d'un fichier déguisé : le contrôle de type et de taille est en tête, et le serveur refuse un faux JPEG", () => {
  // Le garde-fou de type du composant précède toute lecture d'image.
  const source = readFileSync("client/src/components/SigningImages.tsx", "utf8");
  expect(source).toContain('!["image/png", "image/jpeg"].includes(file.type)');
  expect(source).toContain("file.size > 4 * 1024 * 1024");
  expect(source.indexOf('!["image/png", "image/jpeg"].includes(file.type)'))
    .toBeLessThan(source.indexOf("createImageBitmap"));
  // Le refus côté serveur reste la dernière barrière : normalizeMarks
  // n'accepte que des octets JPEG décodables.
  expect(() => normalizeMarks({ signature: "data:image/jpeg;base64,AAAA" })).toThrow();
  expect(() => normalizeMarks({ stamp: "data:image/jpeg;base64,ceci-nest-pas-un-jpeg" })).toThrow();
  // Un JPEG fictif valide passe le même contrôle.
  expect(normalizeMarks({ signature: SIGNATURE }).signature).toMatch(/^data:image\/jpeg;base64,/);
});

// ── 5. Choix signature/cachet par type de document ─────────────────────────
test("choix signature/cachet par type de document : surcharge d'un type, repli sur les défauts globaux, retour à « Automatique »", () => {
  const first = render();
  // Grille : un bloc par type de document, trois cases chacune.
  const invoiceRow = rowNodes(first, "Facture commerciale");
  const invoiceBoxes = checkboxesOf(invoiceRow);
  expect(invoiceBoxes).toHaveLength(3);
  // La surcharge d'Aline pour la facture : signature non, cachet oui, demande oui.
  expect(invoiceBoxes.map((box) => box.props.checked)).toEqual([false, true, true]);

  // Un type sans surcharge suit les défauts globaux (signature oui, cachet non, demande non).
  const quotationRow = rowNodes(first, "Devis / Offre");
  expect(checkboxesOf(quotationRow).map((box) => box.props.checked)).toEqual([true, false, false]);
  // Seule la facture est surchargée : un seul bouton « Automatique ».
  expect(buttons(first, "Automatique")).toHaveLength(1);

  // Coche le cachet sur le devis : une surcharge est créée pour ce type.
  toggle(checkboxesOf(quotationRow)[1], true);
  const second = render();
  expect(checkboxesOf(rowNodes(second, "Devis / Offre")).map((box) => box.props.checked)).toEqual([true, true, false]);
  // Le bouton « Automatique » n'apparaît que pour les types surchargés.
  expect(buttons(second, "Automatique")).toHaveLength(2); // devis + facture

  // Enregistrement : les deux surcharges sont présentes, les autres types non.
  submitForm(second);
  expect(mock.save.calls).toHaveLength(1);
  const byType = mock.save.calls[0].byType ?? {};
  expect(byType.quotation).toEqual({ signature: true, stamp: true, request: false });
  expect(byType.invoice).toEqual({ signature: false, stamp: true, request: true });
  expect(byType.proforma).toBeUndefined();
  expect(byType.packing).toBeUndefined();
  expect(privateProfile.parse(mock.save.calls[0]).byType).toEqual(byType);

  // Retour au mode automatique pour la facture : la surcharge disparaît et
  // les cases reviennent aux défauts globaux.
  mock.save.calls.length = 0;
  const invoiceAuto = buttons(rowNodes(second, "Facture commerciale"), "Automatique")[0];
  expect(invoiceAuto).toBeDefined();
  click(invoiceAuto);
  const third = render();
  expect(checkboxesOf(rowNodes(third, "Facture commerciale")).map((box) => box.props.checked))
    .toEqual([true, false, false]);
  expect(buttons(third, "Automatique")).toHaveLength(1);
  submitForm(third);
  expect(mock.save.calls[0].byType).toEqual({ quotation: { signature: true, stamp: true, request: false } });
});

// ── 6. Aperçu ──────────────────────────────────────────────────────────────
test("aperçu : les images enregistrées s'affichent dans les champs de marque, avec texte alternatif traduit et bouton Retirer", () => {
  const html = renderToStaticMarkup(
    <I18nLike>
      <SigningImages value={{ signature: SIGNATURE, stamp: STAMP }} onChange={() => {}} onBusy={() => {}} />
    </I18nLike>,
  );
  expect(html).toContain(`src="${SIGNATURE}"`);
  expect(html).toContain(`src="${STAMP}"`);
  expect(html).toContain('alt="Signature"');
  expect(html).toContain('alt="Cachet"');
  expect(html).toContain(">Retirer<");
  // Aucune image : pas de balise img ni de bouton Retirer.
  const empty = renderToStaticMarkup(
    <I18nLike>
      <SigningImages value={{}} onChange={() => {}} onBusy={() => {}} />
    </I18nLike>,
  );
  expect(empty).not.toContain("<img");
  expect(empty).not.toContain("Retirer");
});

test("aperçu : le logo société fictif est affiché dans la section réservée au super administrateur, et pas pour un autre rôle", () => {
  const admin = render();
  const logo = admin.find((node) => node.type === "img" && node.props.alt === "Logo");
  expect(logo).toBeDefined();
  expect(logo!.props.src).toBe(LOGO);
  // Le formulaire société n'est proposé qu'au super administrateur.
  mock.permissions.data = { superAdmin: false };
  harness.state.clear();
  const simple = render();
  expect(simple.some((node) => node.type === "img" && node.props.alt === "Logo")).toBe(false);
  expect(simple.some((node) => node.type === "input" && node.props.type === "email")).toBe(false);
});

// ── 7. Copies traduites ────────────────────────────────────────────────────
test("les libellés de la grille par type et le formulaire rendent dans les six langues", () => {
  for (const locale of ["tr", "fr", "en", "ar", "ru", "uk"] as const) {
    mock.locale = locale;
    const copy = documentCopy(locale);
    expect(copy.title.length).toBeGreaterThan(0);
    expect(copy.imageError.length).toBeGreaterThan(0);
    harness.state.clear();
    const nodes = render();
    // Chaque type de document porte son libellé traduit dans la grille.
    for (const type of tradeDocTypes) {
      expect(nodes.some((node) => node.type === "span" && textOf(node) === docTypeCopy[type][locale])).toBe(true);
    }
    // Les trois choix par défaut du signataire sont libellés dans la langue.
    expect(nodes.some((node) => node.type === "label" && textOf(node) === copy.signature)).toBe(true);
    expect(nodes.some((node) => node.type === "label" && textOf(node) === copy.stamp)).toBe(true);
    expect(nodes.some((node) => node.type === "label" && textOf(node) === requestCopy[locale])).toBe(true);
  }
  mock.locale = "fr";
  // Les marques par défaut d'un signataire fictif restent un triplet strict.
  const choices: MarkChoices = { signature: true, stamp: false, request: false };
  expect(privateProfile.parse({ ...bruno, defaults: choices }).defaults).toEqual(choices);
});
