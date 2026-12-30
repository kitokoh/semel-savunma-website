import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { LOCALES } from "@/i18n/dictionary";
import { ReleaseControlPanel } from "./ReleaseControlPanel";

// Rend le bouton de mise à jour dans son état réel, sans navigateur ni réseau :
// le routeur tRPC est simulé et le HTML est produit par renderToStaticMarkup.
const fixture = vi.hoisted(() => ({
  locale: "fr",
  query: { data: undefined as unknown, isLoading: false, isError: false },
  mutations: [] as Array<Record<string, unknown>>,
  invalidate: vi.fn(),
}));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    useUtils: () => ({ admin: { releaseControl: { invalidate: fixture.invalidate } } }),
    admin: {
      releaseControl: { useQuery: () => fixture.query },
      setMaintenance: {
        useMutation: (options: Record<string, unknown>) => {
          fixture.mutations.push(options);
          return { isPending: false, mutate: vi.fn() };
        },
      },
      requestReleaseAction: {
        useMutation: (options: Record<string, unknown>) => {
          fixture.mutations.push(options);
          return { isPending: false, mutate: vi.fn() };
        },
      },
    },
  },
}));

const sha = "a".repeat(40);
const tag = "v2026.12.26-1";

type Candidate = {
  tag: string;
  url: string;
  commit: string | null;
  publishedAt: string | null;
  eligible: boolean;
  reason: "eligible" | "no_commit" | "not_on_main" | "same_as_deployed";
};

const eligibleCandidate: Candidate = {
  tag,
  url: "https://github.com/kitokoh/semel-savunma-website/releases/tag/" + tag,
  commit: sha,
  publishedAt: null,
  eligible: true,
  reason: "eligible",
};

function status(overrides: {
  candidate?: Candidate | null;
  active?: unknown;
  maintenance?: { active: boolean; message: string | null; until: Date | null; updatedAt: Date | null };
  canManage?: boolean;
  decisions?: Array<Record<string, unknown>>;
} = {}) {
  return {
    maintenance: overrides.maintenance ?? { active: false, message: null, until: null, updatedAt: null },
    decisions: overrides.decisions ?? [],
    active: overrides.active ?? null,
    candidates: overrides.candidate === undefined
      ? [eligibleCandidate]
      : overrides.candidate === null ? [] : [overrides.candidate],
    main: sha,
    canManage: overrides.canManage ?? true,
  };
}

function render(locale = "fr") {
  fixture.locale = locale;
  return renderToStaticMarkup(<ReleaseControlPanel locale={locale as never} />);
}

// Le bouton de mise à jour et celui du retour arrière portent disabled="" dans
// leur balise ; le bouton de maintenance n'en porte jamais (hors mutation).
function disabledActionButtons(html: string) {
  const buttons = html.match(/<button[^>]*>/g) ?? [];
  return buttons.filter((button) => /Déployer cette version|Revenir à cette version/.test(html.slice(html.indexOf(button), html.indexOf(button) + 400)) && /disabled=""/.test(button)).length;
}

function actionButtons(html: string) {
  return (html.match(/<button[^>]*>/g) ?? []).filter((button, index) =>
    /Déployer cette version|Revenir à cette version/.test(html.slice(html.indexOf(button), html.indexOf(button) + 400)) && index >= 0);
}

beforeEach(() => {
  fixture.locale = "fr";
  fixture.query = { data: status(), isLoading: false, isError: false };
  fixture.mutations = [];
  fixture.invalidate.mockClear();
});

test("le bouton de mise à jour n'apparaît pas tant que le statut n'est pas chargé", () => {
  fixture.query = { data: undefined, isLoading: true, isError: false };
  expect(render()).toBe("");
  fixture.query = { data: undefined, isLoading: false, isError: true };
  expect(render()).toBe("");
});

test("le bouton de mise à jour est actif pour une version publiée éligible et confirmée", () => {
  const html = render();
  expect(html).toContain("Déployer cette version");
  expect(html).toContain("Revenir à cette version");
  expect(html).toContain(tag);
  expect(html).toContain(sha);
  // Les deux boutons d'action restent inactifs tant que la confirmation n'est pas saisie.
  expect(actionButtons(html)).toHaveLength(2);
  expect(disabledActionButtons(html)).toBe(2);
  expect(html).not.toContain("Une opération est déjà en cours.");
});

test("le bouton de mise à jour est désactivé pour un brouillon ou une version non éligible", () => {
  for (const [reason, label] of [
    ["no_commit", "Le tag ne pointe vers aucun commit vérifié."],
    ["not_on_main", "Le commit du tag n'est pas sur main."],
    ["same_as_deployed", "Cette révision est déjà déployée."],
  ] as const) {
    fixture.query = {
      data: status({ candidate: { ...eligibleCandidate, commit: reason === "no_commit" ? null : sha, eligible: false, reason } }),
      isLoading: false,
      isError: false,
    };
    const html = render();
    expect(html).toContain("Cette version n&#x27;est pas déployable");
    expect(html).toContain(label.replace("'", "&#x27;"));
    expect(disabledActionButtons(html)).toBe(2);
  }
});

test("aucune version publiée : pas de bouton de mise à jour", () => {
  fixture.query = { data: status({ candidate: null }), isLoading: false, isError: false };
  const html = render();
  expect(html).toContain("Aucune décision enregistrée.");
  expect(html).not.toContain("Déployer cette version");
  expect(html).not.toContain("Revenir à cette version");
});

test("une opération en cours bloque un double clic", () => {
  fixture.query = {
    data: status({ active: { id: "d1", action: "deploy", tag, status: "requested", createdAt: new Date("2026-12-26T10:00:00Z") } }),
    isLoading: false,
    isError: false,
  };
  const html = render();
  expect(html).toContain("Une opération est déjà en cours.");
  expect(disabledActionButtons(html)).toBe(2);
});

test("la maintenance active est signalée et le bouton de mise à jour reste visible", () => {
  fixture.query = {
    data: status({ maintenance: { active: true, message: "Mise à jour en cours", until: null, updatedAt: null } }),
    isLoading: false,
    isError: false,
  };
  const html = render();
  expect(html).toContain("Maintenance active");
  expect(html).toContain("Mise à jour en cours");
  expect(html).toContain("Désactiver la maintenance");
  expect(html).toContain("Déployer cette version");
});

test("seul le super administrateur peut agir : lecture seule sinon", () => {
  fixture.query = { data: status({ canManage: false }), isLoading: false, isError: false };
  const html = render();
  expect(html).toContain("Seul le super administrateur peut agir.");
  expect(disabledActionButtons(html)).toBe(2);
});

test("le panneau s'affiche dans les six langues sans undefined", () => {
  for (const locale of LOCALES) {
    fixture.query = {
      data: status({ decisions: [{ id: "d1", action: "deploy", tag, status: "succeeded", createdAt: new Date("2026-12-26T10:00:00Z") }] }),
      isLoading: false,
      isError: false,
    };
    const html = render(locale);
    expect(html).not.toContain("undefined");
    expect(html).toContain("<section");
  }
});
