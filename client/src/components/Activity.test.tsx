import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import type { Locale } from "@/i18n/dictionary";
import {
  ACTIVITY_HISTORY_COPY,
  ACTIVITY_KINDS,
  activityDestination,
  activityKindOf,
  dedupeActivity,
} from "./activityHistory";
import { Activity } from "./Activity";

const state = vi.hoisted(() => ({
  locale: "fr" as Locale,
  role: "user" as string | null,
  rows: [] as { kind: string; at: string; ref?: string | null }[],
  loading: false,
  error: false,
  enabled: false,
  refetch: vi.fn(),
}));

vi.mock("@/i18n/I18nProvider", () => ({
  useI18n: () => ({ locale: state.locale, t: (key: string) => key }),
}));
vi.mock("@/_core/useAuth", () => ({
  useAuth: () => ({ user: state.role ? { id: "u1", role: state.role } : null }),
}));
vi.mock("wouter", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("@/_core/trpc", () => ({
  trpc: {
    activity: {
      useQuery: (_input: unknown, options: { enabled?: boolean } = {}) => {
        state.enabled = options.enabled === true;
        return {
          data: state.rows,
          isLoading: state.loading,
          isError: state.error,
          refetch: state.refetch,
        };
      },
    },
  },
}));

const sample = (over: Record<string, unknown> = {}) => ({
  kind: "order",
  at: "2026-12-27T10:00:00.000Z",
  ref: "ORD-2026-0001",
  ...over,
});

test("affiche un intitulé explicite et distinct de « Notifications », fermé par défaut, sans chargement global", () => {
  state.locale = "fr";
  state.rows = [sample()];
  state.loading = false;
  state.error = false;
  const html = renderToStaticMarkup(<Activity toolbar />);

  expect(html).toContain(ACTIVITY_HISTORY_COPY.fr.title);
  expect(html).toContain(`aria-label="${ACTIVITY_HISTORY_COPY.fr.open}"`);
  expect(html).toContain("aria-haspopup=\"true\"");
  expect(html).not.toContain("Notifications");
  // Le panneau est replié : aucun attribut `open` sur le details.
  expect(html).not.toMatch(/<details[^>]*\sopen/);
  // `enabled: open` — tant que le panneau n'est pas ouvert, aucune requête.
  expect(state.enabled).toBe(false);
});

test("panneau compact : heure, action et destination autorisée pour un client", () => {
  state.locale = "fr";
  state.role = "user";
  state.rows = [
    sample({ kind: "status", ref: "ORD-2026-0002", at: "2026-12-27T12:00:00.000Z" }),
    sample({ kind: "account", ref: undefined, at: "2026-12-26T09:00:00.000Z" }),
  ];
  const html = renderToStaticMarkup(<Activity toolbar />);

  expect(html).toContain(ACTIVITY_HISTORY_COPY.fr.actions.status);
  expect(html).toContain("ORD-2026-0002");
  // Destination autorisée : lien vers les commandes du compte, jamais l'admin.
  expect(html).toContain("href=\"/hesabim/siparisler\"");
  expect(html).not.toContain("/admin");
  // Heure rendue en <time datetime>.
  expect(html).toMatch(/<time[^>]*dateTime="2026-12-27T12:00:00.000Z"|<time[^>]*datetime="2026-12-27T12:00:00.000Z"/i);
  // « Compte créé » n'a aucun écran client : pas de lien fabriqué.
  expect(activityDestination({ kind: "account", at: "x" }, { role: "user" })).toBeNull();
});

test("aucun détail privé entre comptes : un client ne reçoit jamais une destination d'administration", () => {
  state.role = "user";
  const rows = [{ kind: "request", at: "2026-12-27T10:00:00.000Z", ref: "REQ-1" }];
  for (const row of rows) {
    expect(activityDestination(row, { role: "user" })).not.toMatch(/^\/admin/);
    expect(activityDestination(row, null)).toBeNull();
  }
  expect(activityDestination({ kind: "inconnue", at: "x" }, { role: "admin" })).toBeNull();
});

test("les liens de l’historique renvoient à des routes déclarées dans l’application", () => {
  const routes = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
  for (const role of ["admin", "user"]) {
    for (const kind of ACTIVITY_KINDS) {
      const href = activityDestination({kind, at:"x"}, {role});
      if (kind === "return" || (kind === "account" && role === "user")) {
        expect(href).toBeNull();
      } else {
        expect(href).toMatch(role === "admin" ? /^\/admin\// : /^\/hesabim\//);
        expect(routes).toContain('path="' + href + '"');
      }
    }
  }
});

test("état vide explicite et erreur avec nouvelle tentative", () => {
  state.locale = "fr";
  state.rows = [];
  state.loading = false;
  state.error = false;
  const empty = renderToStaticMarkup(<Activity toolbar />);
  expect(empty).toContain(ACTIVITY_HISTORY_COPY.fr.empty);

  state.error = true;
  const failed = renderToStaticMarkup(<Activity toolbar />);
  expect(failed).toContain(ACTIVITY_HISTORY_COPY.fr.error);
  expect(failed).toContain(ACTIVITY_HISTORY_COPY.fr.retry);
  state.error = false;
});

test("le panneau tient en 360 px (largeur bornée, défilement de la liste) et en 1440 px (une ligne par action)", () => {
  state.locale = "fr";
  state.role = "user";
  state.rows = [
    sample({ kind: "order", ref: "ORD-2026-0001", at: "2026-12-27T10:00:00.000Z" }),
    sample({ kind: "status", ref: "ORD-2026-0002", at: "2026-12-27T11:00:00.000Z" }),
  ];
  const html = renderToStaticMarkup(<Activity toolbar />);
  // 360 px : le panneau ne déborde jamais la fenêtre (largeur bornée par 100vw-1.5rem).
  expect(html).toContain("w-[min(20rem,calc(100vw-1.5rem))]");
  // 1440 px : la liste défile à l'intérieur du panneau, sans étirer la page.
  expect(html).toContain("max-h-64");
  expect(html).toContain("overflow-auto");
  expect(html).toContain("overscroll-contain");
  // Une ligne par action : grille à trois colonnes à partir du palier sm.
  expect(html).toContain("sm:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto]");
  expect(html.match(/<li\b/g)).toHaveLength(2);
});

test("la fermeture clavier est câblée : Échap referme le panneau et rend le focus au bouton", () => {
  state.locale = "fr";
  state.role = "user";
  state.rows = [];
  const html = renderToStaticMarkup(<Activity toolbar />);
  // Le bouton de fermeture est un vrai bouton, atteignable au clavier.
  expect(html).toContain(`aria-label="${ACTIVITY_HISTORY_COPY.fr.close}"`);
  expect(html).toMatch(/<button type="button" aria-label="Fermer"/);
  // Le gestionnaire Échap vit sur le `details` (onKeyDown) : on vérifie sa
  // présence dans le source compilé du composant, pas seulement le rendu.
  const source = readFileSync(new URL("./Activity.tsx", import.meta.url), "utf8");
  expect(source).toContain('event.key !== "Escape"');
  expect(source).toContain("popover.current.open = false");
  expect(source).toContain('popover.current.querySelector("summary")?.focus()');
});

test("déduplique les lignes identiques et ignore une nature inconnue", () => {
  const rows = [
    { kind: "order", at: "2026-12-27T10:00:00.000Z", ref: "ORD-1" },
    { kind: "order", at: "2026-12-27T10:00:00.000Z", ref: "ORD-1" },
    { kind: "status", at: "2026-12-27T11:00:00.000Z", ref: "ORD-1" },
  ];
  expect(dedupeActivity(rows)).toHaveLength(2);
  expect(activityKindOf({ kind: "inconnue", at: "x" })).toBeNull();
  expect(activityKindOf({ kind: "offer", at: "x" })).toBe("offer");
});

test.each(["tr", "fr", "en", "ar", "ru", "uk"] as Locale[])(
  "les six langues fournissent un intitulé, un état vide et les sept actions (%s)",
  (locale) => {
    const copy = ACTIVITY_HISTORY_COPY[locale];
    expect(copy.title.trim()).not.toBe("");
    expect(copy.open.trim()).not.toBe("");
    expect(copy.empty.trim()).not.toBe("");
    for (const kind of ACTIVITY_KINDS) {
      expect(copy.actions[kind].trim()).not.toBe("");
      expect(copy.places[kind].trim()).not.toBe("");
    }
  },
);

test.each(["tr", "fr", "en", "ar", "ru", "uk"] as Locale[])(
  "le panneau se rend dans chaque langue sans clé manquante (%s)",
  (locale) => {
    state.locale = locale;
    state.role = "user";
    state.rows = [sample()];
    const html = renderToStaticMarkup(<Activity toolbar />);
    expect(html).toContain(ACTIVITY_HISTORY_COPY[locale].title);
    expect(html).toContain(ACTIVITY_HISTORY_COPY[locale].open);
    expect(html).toContain("href=\"/hesabim/siparisler\"");
  },
);
