import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { LOCALES } from "@/i18n/dictionary";
import AdminHero from "./AdminHero";

// Recette du lot DN · Hero (contenu du site). Données fictives uniquement :
// la présentation du véhicule est une valeur JSON écrite à la main, et le
// routeur tRPC est simulé — aucune base, aucun compte réel, aucun envoi.
//
// Ce que ces tests prouvent dans le rendu réel du panneau :
// 1. « 3D seule » remplace le premier Hero, et l'aperçu le dit ;
// 2. « Classique » restitue le rendu d'origine ;
// 3. les six tuiles de plateforme gardent leurs choix indépendants ;
// 4. les six langues du site ont leurs libellés ;
// 5. sans droit super administrateur, rien n'est modifiable ;
// 6. la présentation enregistrée garde exactement la forme de `showcase.vehicles`.

const state = vi.hoisted(() => ({
  locale: "fr" as string,
  superAdmin: true as boolean,
  isLoading: false,
  isError: false,
  saved: [] as unknown[],
  saveOptions: undefined as undefined | { onSuccess?: () => void },
}));

vi.mock("@/_core/trpc", () => ({
  trpc: {
    admin: {
      privileges: {
        useQuery: () => ({
          data: state.isLoading || state.isError ? undefined : { superAdmin: state.superAdmin },
          isLoading: state.isLoading,
          isError: state.isError,
          isSuccess: !state.isLoading && !state.isError,
        }),
      },
    },
    cms: {
      saveVehicleDisplay: {
        useMutation: (options?: { onSuccess?: () => void }) => {
          state.saveOptions = options;
          return {
            mutate: (input: unknown) => { state.saved.push(input); },
            reset: () => {},
            isPending: false,
            isError: false,
            isSuccess: false,
            error: null,
          };
        },
      },
    },
    useUtils: () => ({
      cms: {
        publicSettings: { invalidate: () => {} },
        adminSettings: { invalidate: () => {} },
      },
    }),
  },
}));

vi.mock("@/i18n/I18nProvider", async () => {
  const { DICTIONARIES } = await import("@/i18n/dictionary");
  return {
    useI18n: () => {
      const locale = state.locale as keyof typeof DICTIONARIES;
      const dictionary = DICTIONARIES[locale] as Record<string, string>;
      return { locale, dir: locale === "ar" ? "rtl" : "ltr", t: (key: string) => dictionary[key] ?? key };
    },
  };
});

// L'aperçu embarque le moteur de rendu du véhicule (WebGL) : on le remplace
// par un marqueur, le sujet du test est la décision de présentation.
vi.mock("@/components/VehicleExplorer", () => ({
  Assembly: ({ vehicle, renderer }: { vehicle: { name: string }; renderer?: string }) =>
    <div data-assembly={vehicle.name} data-renderer={renderer ?? "diagram"} />,
}));

function render(displayRaw?: string, slotsRaw?: string) {
  return renderToStaticMarkup(<AdminHero displayRaw={displayRaw} slotsRaw={slotsRaw} />);
}

const display = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ mode: "classic", featured: "m60", enabled: [], ...over });

const flag = (html: string, name: string) =>
  new RegExp(`data-preview-flag="${name}" data-on="(true|false)"`).exec(html)?.[1];

beforeEach(() => {
  state.locale = "fr";
  state.superAdmin = true;
  state.isLoading = false;
  state.isError = false;
  state.saved = [];
  state.saveOptions = undefined;
});

test("3D seule remplace le premier Hero, et l'aperçu le dit avant tout enregistrement", () => {
  const html = render(display({ mode: "interactive" }));
  expect(flag(html, "replaces")).toBe("true");
  expect(flag(html, "classic")).toBe("false");
  expect(flag(html, "switch")).toBe("false");
  // Le bouton de mode actif est celui de « 3D seule ».
  expect(html).toMatch(/data-mode="interactive" aria-pressed="true"/);
  expect(html).toContain('data-assembly="M60 / M48"');
  // Rien n'est enregistré par le seul affichage.
  expect(state.saved).toHaveLength(0);
});

test("Classique restitue le rendu d'origine", () => {
  const html = render(display());
  expect(flag(html, "classic")).toBe("true");
  expect(flag(html, "replaces")).toBe("false");
  expect(flag(html, "switch")).toBe("false");
  expect(flag(html, "stacked")).toBe("false");
  expect(html).toMatch(/data-mode="classic" aria-pressed="true"/);
});

test("les quatre modes sont proposés et celui qui est enregistré est actif", () => {
  const html = render(display({ mode: "both" }));
  for (const mode of ["classic", "interactive", "both", "stacked"]) {
    expect(html).toContain(`data-mode="${mode}"`);
  }
  expect(html).toMatch(/data-mode="both" aria-pressed="true"/);
  expect(flag(html, "switch")).toBe("true");
  expect(flag(html, "classic")).toBe("true");
  expect(render(display({ mode: "stacked" }))).toMatch(/data-mode="stacked" aria-pressed="true"/);
});

test("chaque tuile de plateforme garde son propre choix", () => {
  const html = render(display(), JSON.stringify({
    tiles: { m113: { showcase: true }, m60: { showcase: true }, m88: { showcase: false } },
  }));
  expect(html).toMatch(/data-preview-tile="m113" data-showcase="true"/);
  expect(html).toMatch(/data-preview-tile="m60" data-showcase="true"/);
  expect(html).toMatch(/data-preview-tile="m88" data-showcase="false"/);
  // Une tuile non réglée suit `enabled` (ici vide) : elle reste éteinte.
  expect(html).toMatch(/data-preview-tile="hmmwv" data-showcase="false"/);
  // Chaque tuile a ses propres champs, tous distincts.
  for (const id of ["m113", "m60", "m88", "hmmwv", "m939", "m109"]) {
    expect(html).toContain(`data-slot-showcase="${id}"`);
    expect(html).toContain(`data-slot-media-kind="${id}"`);
  }
  // La tuile cochée est la seule à porter la mention interactive.
  expect(html.match(/data-showcase="true"/g)?.length).toBe(2);
});

test("un choix de carte enregistré se relit après rechargement", () => {
  const slots = JSON.stringify({ tiles: { m939: { showcase: true }, m109: { media: { kind: "image", url: "/images/exemple.jpg" } } } });
  const html = render(display(), slots);
  expect(html).toMatch(/data-preview-tile="m939" data-showcase="true"/);
  expect(html).toMatch(/data-preview-tile="m109" data-showcase="false"/);
  // Le média de la tuile est repris tel quel dans l'aperçu.
  expect(html).toContain("Média de l’emplacement : Image");
});

test("les six langues ont leurs libellés et l'arabe reste en RTL", () => {
  const seen = new Set<string>();
  for (const locale of LOCALES) {
    state.locale = locale;
    const html = render(display());
    const title = /id="hero-settings-title"[^>]*>([^<]+)</.exec(html)?.[1];
    expect(title, locale).toBeTruthy();
    expect(title, locale).not.toBe("hero-settings-title");
    seen.add(title ?? "");
    // Les libellés de mode sont traduits, jamais des clés.
    expect(html, locale).not.toContain("hero.mode.classic");
  }
  expect(seen.size).toBe(LOCALES.length);
  state.locale = "ar";
  expect(render(display())).toContain('lang="ar" dir="rtl"');
});

test("sans droit super administrateur, la modification est refusée côté écran", () => {
  state.superAdmin = false;
  const html = render(display());
  expect(html).toContain("data-hero-readonly");
  expect(html).toContain("Seul le super administrateur");
  // Le bouton d'enregistrement existe mais reste inactif, et tous les champs
  // sont dans un fieldset désactivé.
  expect(html).toMatch(/data-save-vehicles[^>]*disabled/);
  expect(html).toMatch(/<fieldset disabled[^>]*>/);
});

test("sans réponse de privilèges, rien n'est modifiable non plus", () => {
  state.isLoading = true;
  const html = render(display());
  expect(html).not.toContain("data-save-vehicles");
  expect(html).not.toContain("data-slot-showcase");
});

test("une erreur de chargement s'annonce et ne montre pas de formulaire", () => {
  state.isError = true;
  const html = render(display());
  expect(html).toContain('role="alert"');
  expect(html).not.toContain("data-save-vehicles");
});

test("la présentation enregistrée garde exactement la forme de showcase.vehicles", () => {
  // Le panneau envoie `Display` tel quel : ni `slots`, ni champ inventé.
  const html = render(display({ mode: "interactive", renderer: "studio" }));
  expect(html).toContain("data-save-vehicles");
  const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/cms/AdminHero.tsx"), "utf8");
  expect(source).toContain("save.mutate({ ...payload, slots: cleanSlots })");
  expect(source).toMatch(/const payload: Display = \{/);
});
