// Recette navigateur EI · #189 — Hero et catégories.
//
// Bascule du Hero classique → interactif → « les deux » → empilé, médias
// propres à chaque emplacement, mouvement réduit, liens catalogue.
//
// Tout est simulé : les appels tRPC sont interceptés par `page.route`, les
// images du dossier `client/public/images` sont remplacées par des aplats,
// les vidéos par un mp4 factice. Aucune requête ne sort du poste, aucune base
// n'est touchée, aucune donnée réelle n'est utilisée.
//
// Ce fichier n'est pas dans `testMatch` de `e2e/playwright.config.ts` : il se
// lance avec `npx playwright test --config playwright.ei.config.ts` depuis
// `e2e/`.
import { expect, test, type Page, type Route } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";

// Deux parcours simulent un toucher réel sur téléphone.
test.use({ hasTouch: true });

const BASE = process.env.SEMEL_EI_BASE ?? "http://127.0.0.1:5195";
const VIEWPORTS = { desktop: { width: 1440, height: 900 }, phone: { width: 360, height: 740 } } as const;

type Mode = "classic" | "interactive" | "both" | "stacked";
type Media = { kind: "image" | "video"; url: string; poster?: string };

/** Aplat uni : décodage instantané, aucun pixel à télécharger. */
const FLAT = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="#1b2634"/></svg>',
);

/** Fichier mp4 réduit à son en-tête : Chromium ne le décode pas, `error` sort. */
const BAD_VIDEO = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);

/** Les six tuiles de plateforme de l'accueil, avec leur clé de catalogue. */
const TILES = [
  { id: "m113", name: "M113", slug: "m113-a1-a2-a3-m577-a2-m901", image: "/images/hero-m113.jpg" },
  { id: "m60", name: "M60 / M48", slug: "m48a5-m60-molf", image: "/images/tank.jpg" },
  { id: "m88", name: "M88", slug: "m88a1-a2", image: "/images/recovery-m88.jpg" },
  { id: "hmmwv", name: "HMMWV", slug: "hmmve", image: "/images/hmmwv.jpg" },
  { id: "m939", name: "M939 / 5-TON", slug: "5-ton", image: "/images/truck-m939.jpg" },
  { id: "m109", name: "M109 / M110", slug: "m109-a1-a2-m110-a1-a2", image: "/images/apc.jpg" },
] as const;

function categoryRow(tile: (typeof TILES)[number], index: number) {
  return {
    id: `ei-category-${index}`,
    slug: tile.slug,
    nameTr: tile.name,
    nameFr: tile.name,
    nameEn: tile.name,
    nameAr: tile.name,
    nameRu: tile.name,
    nameUk: tile.name,
    imageKey: null,
    sortOrder: index,
  };
}

/** Enveloppe SuperJSON d'une réponse tRPC v11 (httpBatchLink). */
function trpcValue(value: unknown) {
  return { result: { data: { json: value, meta: { values: {} } } } };
}

type StubOptions = {
  mode: Mode;
  featured?: string;
  enabled?: string[];
  renderer?: "diagram" | "studio";
  /** Média de production simulé (image ou vidéo). */
  production?: Media | null;
  /** Média propre à une tuile. */
  tiles?: Record<string, Media>;
  /** Adresses (chemin) qui répondent 404. */
  failUrls?: string[];
  /** Toutes les vidéos répondent 404. */
  videoFails?: boolean;
};

/** Un seul média par emplacement : c'est ce que `showcase.hero.slots` porte. */
function slotMedia(production?: Media | null, tiles?: Record<string, Media>) {
  return {
    ...(production ? { production: { media: production } } : {}),
    ...(tiles
      ? { tiles: Object.fromEntries(Object.entries(tiles).map(([id, media]) => [id, { media }])) }
      : {}),
  };
}

/**
 * Intercepte tRPC, les images et les vidéos. Le reste du site compilé est
 * servi par `vite preview` (lancé par la config Playwright).
 *
 * `page.route` n'est pas cumulatif : chaque appel REMPLACE le précédent, donc
 * tous les stubs sont posés ici, en une fois, et jamais ajoutés après coup.
 */
async function stubSite(page: Page, options: StubOptions) {
  await page.context().addCookies([{ name: CONSENT_COOKIE, url: BASE, value: encodeURIComponent(JSON.stringify({
    version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now(),
  })) }]);
  const { mode, featured = "m60", enabled = [], renderer, production, tiles, failUrls = [], videoFails = false } = options;

  // `showcase.vehicles` : forme historique. `showcase.hero.slots` : choix par
  // emplacement, exactement ce que `saveVehicleDisplay` écrit et relit.
  const settings: Record<string, string> = {
    "showcase.vehicles": JSON.stringify({
      mode,
      featured,
      enabled,
      ...(renderer ? { renderer } : {}),
    }),
    "showcase.hero.slots": JSON.stringify(slotMedia(production, tiles)),
  };

  await page.route("**/images/**", (route: Route) => {
    const url = route.request().url();
    if (failUrls.some((f) => url.endsWith(f))) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: "image/svg+xml", body: FLAT });
  });

  await page.route("**/videos/**", (route: Route) => {
    const url = route.request().url();
    if (videoFails || failUrls.some((f) => url.endsWith(f))) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: "video/mp4", body: BAD_VIDEO });
  });

  await page.route("**/trpc/**", (route: Route) => {
    const url = new URL(route.request().url());
    const names = decodeURIComponent(url.pathname.split("/trpc/")[1] ?? "").split(",");
    const values = names.map((name) => {
      if (name === "cms.publicSettings") return trpcValue(settings);
      if (name === "cms.publicContent") return trpcValue([]);
      if (name === "cms.publicMedia") return trpcValue([]);
      if (name === "products.paged") return trpcValue({ items: [], total: 0 });
      if (name === "products.categories") return trpcValue(TILES.map(categoryRow));
      if (name === "products.facets") return trpcValue({ families: [], total: 0 });
      return trpcValue(null);
    });
    return route.fulfill({ json: url.searchParams.has("batch") ? values : values[0] });
  });

  return settings;
}

async function gotoLocale(page: Page, locale: string) {
  await page.goto(`${BASE}/${locale}`);
  await page.waitForLoadState("domcontentloaded");
  await expect(page.locator("main")).toBeVisible();
}

async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(150);
}

/** Contraste WCAG 2.1 d'un texte sur son fond (ratio de 1 à 21). */
function contrastOn(rgb: number[], bg: number[]): number {
  const lum = (c: number[]) => {
    const [r, g, b] = c.slice(0, 3).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(rgb), lum(bg)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function parseColor(value: string): number[] {
  const m = value.match(/[\d.]+/g) ?? ["0", "0", "0"];
  return m.slice(0, 3).map(Number);
}

const DARK_VEIL = [9, 14, 22];

const hero = (page: Page) => page.locator('[data-hero="classic"]');
const explorer = (page: Page) => page.locator("section[data-explorer]");
const openToggle = (page: Page) => page.locator("[data-open-hero]");
const platformCards = (page: Page) => page.locator('main a[href*="/urunler?kategori="]:has(h3)');

async function expectNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `débordement horizontal : ${label}`).toBeLessThanOrEqual(1);
}

// ── 1. Bascule des quatre modes ──────────────────────────────────────────────

test.describe("EI · bascule du Hero", () => {
  test("classique : la bannière seule, aucun explorateur, aucune bascule", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic" });
    await gotoLocale(page, "fr");
    await settle(page);

    await expect(hero(page)).toBeVisible();
    await expect(page.locator("main h1").first()).toBeVisible();
    await expect(openToggle(page)).toHaveCount(0);
    await expect(explorer(page)).toHaveCount(0);
    await expect(page.locator("#vehicle-focus")).toHaveCount(0);
  });

  test("interactif : le véhicule remplace la bannière", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "interactive" });
    await gotoLocale(page, "fr");
    await settle(page);

    await expect(explorer(page)).toHaveCount(1);
    await expect(explorer(page)).toHaveAttribute("data-explorer", "m60");
    await expect(hero(page)).toHaveCount(0);
    await expect(openToggle(page)).toHaveCount(0);
    await expect(explorer(page).locator("h1")).toHaveText("M60 / M48");
  });

  test("les deux : la bannière reste, le bouton ouvre le véhicule et rend le focus", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "both" });
    await gotoLocale(page, "fr");
    await settle(page);

    await expect(hero(page)).toBeVisible();
    const toggle = openToggle(page);
    await expect(toggle).toBeVisible();
    await expect(explorer(page)).toHaveCount(0);

    // Clavier : Entrée ouvre le véhicule, le focus va à la fermeture.
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(explorer(page)).toHaveCount(1);
    const close = explorer(page).locator("button").filter({ hasText: "×" }).first();
    await expect(close).toBeFocused();
    // Entrée sur la fermeture rend la bannière et le focus au bouton.
    await page.keyboard.press("Enter");
    await expect(explorer(page)).toHaveCount(0);
    await expect(toggle).toBeFocused();

    // Toucher : un appui ouvre, un appui sur la fermeture rend la bannière.
    await page.setViewportSize(VIEWPORTS.phone);
    await toggle.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await toggle.tap();
    await expect(explorer(page)).toHaveCount(1);
    await expect(explorer(page).locator("button").filter({ hasText: "×" }).first()).toBeFocused();
    await explorer(page).locator("button").filter({ hasText: "×" }).first().tap();
    await expect(explorer(page)).toHaveCount(0);
    await expect(hero(page)).toBeVisible();
  });

  test("empilé : la bannière, puis le véhicule plus bas", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "stacked" });
    await gotoLocale(page, "fr");
    await settle(page);

    await expect(hero(page)).toBeVisible();
    await expect(openToggle(page)).toHaveCount(0);
    const stacked = page.locator("#vehicle-focus");
    await expect(stacked).toHaveCount(1);
    await expect(stacked.locator("section[data-explorer]")).toHaveCount(1);
    await expect(stacked.locator("h2")).toHaveText("M60 / M48");

    // Le bloc suit la bannière dans le document, il ne la remplace pas.
    const after = await page.evaluate(() => {
      const h = document.querySelector('[data-hero="classic"]')!;
      const f = document.querySelector("#vehicle-focus")!;
      return Boolean(h.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(after).toBe(true);
  });

  test("retour à la bannière classique depuis le mode interactif", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "interactive" });
    await gotoLocale(page, "fr");
    await settle(page);
    await expect(explorer(page)).toHaveCount(1);
    await expect(hero(page)).toHaveCount(0);

    // L'admin repasse en « classique » : les réglages publics sont relus.
    // `page.unroute` retire les trois interceptions, puis on repose tout.
    await page.unroute("**/trpc/**");
    await page.unroute("**/images/**");
    await page.unroute("**/videos/**");
    await stubSite(page, { mode: "classic" });
    await page.reload();
    await settle(page);

    await expect(hero(page)).toBeVisible();
    await expect(explorer(page)).toHaveCount(0);
    await expect(openToggle(page)).toHaveCount(0);
  });
});

// ── 2. Médias propres à chaque emplacement ───────────────────────────────────

test.describe("EI · médias par emplacement", () => {
  test("le média de production remplace la photo par défaut du Hero classique", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic", production: { kind: "image", url: "/images/ei-production.jpg" } });
    await gotoLocale(page, "fr");
    await settle(page);

    await expect(hero(page).locator("img").first()).toHaveAttribute("src", "/images/ei-production.jpg");
    // Le média choisi remplace les trois relais : plus de `hero-stage__frame`.
    await expect(hero(page).locator("img.hero-stage__frame")).toHaveCount(0);
  });

  test("une vidéo de production est posée avec sa source et son poster", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, {
      mode: "classic",
      production: { kind: "video", url: "/videos/ei-production.mp4", poster: "/images/ei-poster.jpg" },
    });
    await gotoLocale(page, "fr");
    await settle(page);

    const video = hero(page).locator("video");
    await expect(video).toHaveCount(1);
    await expect(video).toHaveAttribute("src", "/videos/ei-production.mp4");
    await expect(video).toHaveAttribute("poster", "/images/ei-poster.jpg");
    await expect(video).toHaveJSProperty("muted", true);
    await expect(hero(page).locator("img").first()).toHaveCount(0);
  });

  test("chaque tuile porte son propre média, les autres gardent le leur", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, {
      mode: "classic",
      tiles: {
        m113: { kind: "image", url: "/images/ei-m113.jpg" },
        hmmwv: { kind: "video", url: "/videos/ei-hmmwv.mp4", poster: "/images/ei-hmmwv-poster.jpg" },
      },
    });
    await gotoLocale(page, "fr");
    await settle(page);

    await expect(platformCards(page)).toHaveCount(6);

    // M113 : l'image propre à la tuile remplace la photo par défaut.
    const m113 = page.locator('main a[href$="/urunler?kategori=m113-a1-a2-a3-m577-a2-m901"]:has(h3)').first();
    await expect(m113.locator("img")).toHaveAttribute("src", "/images/ei-m113.jpg");

    // HMMWV : la vidéo de la tuile remplace l'image, avec son poster.
    const hmmwv = page.locator('main a[href$="/urunler?kategori=hmmve"]:has(h3)').first();
    await expect(hmmwv.locator("video")).toHaveCount(1);
    await expect(hmmwv.locator("video")).toHaveAttribute("src", "/videos/ei-hmmwv.mp4");
    await expect(hmmwv.locator("video")).toHaveAttribute("poster", "/images/ei-hmmwv-poster.jpg");

    // Les autres tuiles gardent leur image par défaut.
    for (const tile of TILES) {
      if (tile.id === "m113" || tile.id === "hmmwv") continue;
      const card = page.locator(`main a[href$="/urunler?kategori=${tile.slug}"]:has(h3)`).first();
      await expect(card.locator("img")).toHaveAttribute("src", tile.image);
    }
  });

  test("le média de production ne déborde pas sur les tuiles", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic", production: { kind: "image", url: "/images/ei-production.jpg" } });
    await gotoLocale(page, "fr");
    await settle(page);

    const card = page.locator('main a[href$="/urunler?kategori=m48a5-m60-molf"]:has(h3)').first();
    await expect(card.locator("img")).toHaveAttribute("src", "/images/tank.jpg");
  });
});

// ── 3. Mouvement réduit ──────────────────────────────────────────────────────

test.describe("EI · mouvement réduit", () => {
  test("bannière classique : une seule image peinte, plus d'animation, bouton utilisable", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic" });
    await gotoLocale(page, "fr");
    await settle(page);
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);

    const frames = hero(page).locator("img.hero-stage__frame");
    expect(await frames.first().evaluate((img) => getComputedStyle(img).animationName)).toBe("none");
    const opacity = await frames.evaluateAll((imgs) => imgs.map((img) => getComputedStyle(img).opacity));
    expect(opacity.filter((v) => Number(v) === 1)).toHaveLength(1);

    // Le bouton de pause reste atteignable et lisible, même sans animation.
    const toggle = hero(page).locator("button").first();
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  test("une vidéo de production n'est jamais lancée en mouvement réduit", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic", production: { kind: "video", url: "/videos/ei-production.mp4" } });
    await gotoLocale(page, "fr");
    await settle(page);

    const video = hero(page).locator("video");
    await expect(video).toHaveCount(1);
    const state = await video.evaluate((el) => {
      const v = el as HTMLVideoElement;
      return { paused: v.paused, muted: v.muted, loop: v.loop, playsInline: v.playsInline };
    });
    expect(state.paused).toBe(true);
    expect(state.muted).toBe(true);
    expect(state.loop).toBe(true);
    expect(state.playsInline).toBe(true);
  });

  test("une vidéo de tuile n'est pas lancée en mouvement réduit", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic", tiles: { hmmwv: { kind: "video", url: "/videos/ei-hmmwv.mp4" } } });
    await gotoLocale(page, "fr");
    await settle(page);

    const video = page.locator('main a[href$="/urunler?kategori=hmmve"]:has(h3) video').first();
    await expect(video).toHaveCount(1);
    expect(await video.evaluate((el) => (el as HTMLVideoElement).paused)).toBe(true);
  });

  test("l'explorateur reste utilisable au clavier en mouvement réduit", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "stacked" });
    await gotoLocale(page, "fr");
    await settle(page);

    const stacked = page.locator("#vehicle-focus");
    await expect(stacked.locator("section[data-explorer]")).toHaveCount(1);
    const assembly = stacked.locator("button[data-assembly]").first();
    await expect(assembly).toBeVisible();
    await assembly.focus();
    await page.keyboard.press("Enter");
    await expect(assembly).toHaveAttribute("aria-pressed", "true");

    // Les familles restent activables.
    const family = stacked.getByRole("group").getByRole("button").nth(1);
    await family.click();
    await expect(family).toHaveAttribute("aria-pressed", "true");
  });
});

// ── 4. Liens catalogue ───────────────────────────────────────────────────────

test.describe("EI · liens catalogue", () => {
  for (const mode of ["classic", "interactive", "both", "stacked"] as const) {
    test(`${mode} : le lien catalogue et les cartes de plateforme restent accessibles`, async ({ page }) => {
      await page.setViewportSize(VIEWPORTS.desktop);
      await stubSite(page, { mode, enabled: ["m60"] });
      await gotoLocale(page, "fr");
      await settle(page);

      // Depuis le Hero : le lien vers le catalogue reste présent et visible.
      const catalogue = page.locator('main a[href$="/urunler"]').first();
      await expect(catalogue).toBeVisible();

      // Clavier : focus sur la carte de plateforme, anneau visible, Entrée
      // ouvre la catégorie correspondante.
      await expect(platformCards(page)).toHaveCount(6);
      const m113 = page.locator('main a[href$="/urunler?kategori=m113-a1-a2-a3-m577-a2-m901"]:has(h3)').first();
      await m113.focus();
      await expect(m113).toBeFocused();
      const ring = await m113.evaluate((el) => {
        const s = getComputedStyle(el);
        return { style: s.outlineStyle, width: s.outlineWidth };
      });
      expect(ring.style).not.toBe("none");
      expect(parseFloat(ring.width)).toBeGreaterThanOrEqual(2);
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/urunler\?kategori=m113-a1-a2-a3-m577-a2-m901$/);
    });
  }

  test("toucher à 360 px : un seul appui ouvre la catégorie", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.phone);
    await stubSite(page, { mode: "classic" });
    await gotoLocale(page, "fr");
    await settle(page);

    const card = page.locator('main a[href$="/urunler?kategori=hmmve"]:has(h3)').first();
    await card.scrollIntoViewIfNeeded();
    await card.tap();
    await expect(page).toHaveURL(/\/urunler\?kategori=hmmve$/);
  });

  test("l'explorateur interactif mène aussi au catalogue et à une famille", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "interactive" });
    await gotoLocale(page, "fr");
    await settle(page);

    const section = explorer(page);
    await expect(section).toHaveCount(1);
    // Lien « Explorer les pièces » du Hero interactif.
    await expect(section.locator('a[href$="/urunler"]').first()).toBeVisible();

    // Le rameau d'une famille porte son filtre.
    const family = section.getByRole("group").getByRole("button").nth(1);
    await family.click();
    await expect(family).toHaveAttribute("aria-pressed", "true");
    await expect(section.locator('a[href*="/urunler?kategori=m48a5-m60-molf"]').first()).toBeVisible();
  });
});

// ── 5. Arabe et turc ─────────────────────────────────────────────────────────

test.describe("EI · arabe et turc", () => {
  test("arabe : RTL, titre lisible, bascule utilisable au clavier", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "both" });
    await gotoLocale(page, "ar");
    await settle(page);

    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(hero(page)).toBeVisible();
    const heading = await hero(page).locator("h1").evaluate((el) => ({
      color: getComputedStyle(el).color,
      dir: getComputedStyle(el).direction,
      text: (el.textContent ?? "").trim(),
    }));
    expect(heading.dir).toBe("rtl");
    expect(heading.text.length).toBeGreaterThan(0);
    expect(contrastOn(parseColor(heading.color), DARK_VEIL)).toBeGreaterThan(7);

    // Bascule : ouverture, puis fermeture, focus rendu au bouton.
    const toggle = openToggle(page);
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(explorer(page)).toHaveCount(1);
    await explorer(page).locator("button").filter({ hasText: "×" }).first().click();
    await expect(explorer(page)).toHaveCount(0);
    await expect(toggle).toBeFocused();

    // Les cartes restent alignées à droite, le texte part du bord droit.
    const card = page.locator('main a[href$="/urunler?kategori=hmmve"]:has(h3)').first();
    const align = await card.evaluate((el) => {
      const h = el.querySelector("h3")!;
      const box = el.getBoundingClientRect();
      const rect = h.getBoundingClientRect();
      return { textAlign: getComputedStyle(el).textAlign, fromRight: box.right - rect.right };
    });
    // `text-start` se résout à droite en RTL ; le navigateur expose la valeur logique.
    expect(["right", "start"]).toContain(align.textAlign);
    expect(align.fromRight).toBeLessThan(48);
    await expectNoHorizontalOverflow(page, "arabe 1440 px");
  });

  test("turc : libellés du Hero et noms de plateforme dans la langue", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic" });
    await gotoLocale(page, "tr");
    await settle(page);

    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(hero(page)).toBeVisible();
    await expect(hero(page).locator('a[href$="/urunler"]').first()).toHaveText(/Kataloğu incele/);
    // Le bouton de mouvement porte son libellé turc.
    await expect(hero(page).locator("button").first()).toHaveAttribute("aria-label", "Görsel geçişleri duraklat");
    await expect(page.locator('main a[href$="/urunler?kategori=m113-a1-a2-a3-m577-a2-m901"]:has(h3) h3').first()).toHaveText("M113");
    await expectNoHorizontalOverflow(page, "turc 1440 px");
  });

  test("turc et arabe à 360 px : pas de débordement horizontal", async ({ page }) => {
    for (const locale of ["tr", "ar"]) {
      await page.setViewportSize(VIEWPORTS.phone);
      await page.unroute("**/trpc/**").catch(() => undefined);
      await page.unroute("**/images/**").catch(() => undefined);
      await page.unroute("**/videos/**").catch(() => undefined);
      await stubSite(page, { mode: "both" });
      await gotoLocale(page, locale);
      await settle(page);
      await expect(hero(page)).toBeVisible();
      await expect(openToggle(page)).toBeVisible();
      await expectNoHorizontalOverflow(page, `${locale} 360 px`);
    }
  });
});

// ── 6. Échecs du modèle et de la vidéo ───────────────────────────────────────

test.describe("EI · échecs du modèle et de la vidéo", () => {
  test("image de production en 404 : repli sur la photo de secours", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, {
      mode: "classic",
      production: { kind: "image", url: "/images/ei-absente.jpg" },
      failUrls: ["/images/ei-absente.jpg"],
    });
    await gotoLocale(page, "fr");
    await settle(page);

    const img = hero(page).locator("img").first();
    await expect(img).toHaveAttribute("src", "/images/hero-vehicle.jpg");
    expect(await img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  });

  test("vidéo de production en 404 : le poster reste affiché", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, {
      mode: "classic",
      production: { kind: "video", url: "/videos/ei-absente.mp4", poster: "/images/ei-poster.jpg" },
      videoFails: true,
    });
    await gotoLocale(page, "fr");
    await settle(page);

    const video = hero(page).locator("video");
    await expect(video).toHaveCount(1);
    await expect(video).toHaveAttribute("poster", "/images/ei-poster.jpg");
    // Le titre et les liens restent là malgré la vidéo absente.
    await expect(hero(page).locator("h1")).toBeVisible();
    await expect(hero(page).locator('a[href$="/urunler"]').first()).toBeVisible();
  });

  test("vidéo de production illisible : le Hero et les liens restent utilisables", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic", production: { kind: "video", url: "/videos/ei-corrompue.mp4" } });
    await gotoLocale(page, "fr");
    await settle(page);

    const video = hero(page).locator("video");
    await expect(video).toHaveCount(1);
    // Chromium a marqué la source en erreur (en-tête mp4 tronqué).
    await expect
      .poll(async () => video.evaluate((el) => (el as HTMLVideoElement).error?.code ?? 0))
      .toBeGreaterThan(0);

    // Le titre, les CTA et la carte de plateforme restent là.
    await expect(hero(page).locator("h1")).toBeVisible();
    await expect(hero(page).locator('a[href$="/urunler"]').first()).toBeVisible();
    const card = page.locator('main a[href$="/urunler?kategori=hmmve"]:has(h3)').first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible();
  });

  test("vidéo de production qui échoue : le Hero reste une bannière classique", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, {
      mode: "classic",
      production: { kind: "video", url: "/videos/ei-absente.mp4", poster: "/images/ei-poster.jpg" },
      videoFails: true,
    });
    await gotoLocale(page, "fr");
    await settle(page);

    // Aucun écran vide : le titre, les deux boutons et la carte de plateforme
    // restent lisibles, et le bouton de mouvement garde son libellé.
    await expect(hero(page).locator("h1")).toBeVisible();
    await expect(hero(page).locator('a[href$="/urunler"]').first()).toBeVisible();
    await expect(hero(page).locator("button").first()).toHaveAttribute("aria-pressed", "false");
    await expect(hero(page).locator("video")).toHaveCount(1);
  });

  test("explorateur : le modèle 3D ne casse pas le rendu quand il échoue", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    // `renderer: studio` demande le modèle ; `VehicleStudio` est un module
    // chargé à la demande. On le fait échouer au chargement.
    await page.route("**/VehicleStudio*", (route) => route.abort());
    await stubSite(page, { mode: "interactive", renderer: "studio", enabled: ["m60"] });
    await gotoLocale(page, "fr");
    await settle(page);

    // Le repli illustratif prend la place : le véhicule reste navigable.
    const section = explorer(page);
    await expect(section).toHaveCount(1);
    await expect(section.locator("h1")).toHaveText("M60 / M48");
    const assembly = section.locator("button[data-assembly]").first();
    await expect(assembly).toBeVisible();
    await assembly.click();
    await expect(assembly).toHaveAttribute("aria-pressed", "true");
  });
});

// ── 7. 360 et 1440 px ────────────────────────────────────────────────────────

test.describe("EI · 360 et 1440 px", () => {
  for (const [name, viewport] of Object.entries(VIEWPORTS)) {
    test(`${name} : les quatre modes tiennent dans la largeur`, async ({ page }) => {
      for (const mode of ["classic", "interactive", "both", "stacked"] as const) {
        await page.setViewportSize(viewport);
        await page.unroute("**/trpc/**").catch(() => undefined);
        await page.unroute("**/images/**").catch(() => undefined);
        await page.unroute("**/videos/**").catch(() => undefined);
        await stubSite(page, { mode, enabled: ["m60"] });
        await gotoLocale(page, "fr");
        await settle(page);
        await expectNoHorizontalOverflow(page, `${name} · ${mode}`);
      }
    });
  }

  test("1440 px : le Hero classique occupe le viseur", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await stubSite(page, { mode: "classic" });
    await gotoLocale(page, "fr");
    await settle(page);
    const box = await hero(page).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(VIEWPORTS.desktop.height);
  });

  test("360 px : le Hero classique et le bouton de pause restent dans le viseur", async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.phone);
    await stubSite(page, { mode: "classic" });
    await gotoLocale(page, "fr");
    await settle(page);
    const box = await hero(page).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(VIEWPORTS.phone.height);
    const toggle = hero(page).locator("button").first();
    await expect(toggle).toBeVisible();
    const t = await toggle.boundingBox();
    expect(t!.x).toBeGreaterThanOrEqual(0);
    expect(t!.x + t!.width).toBeLessThanOrEqual(VIEWPORTS.phone.width + 1);
  });
});
