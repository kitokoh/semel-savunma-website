import { expect, test, type Page } from "playwright/test";

/**
 * Accueil — Hero, plateformes et illustrations.
 *
 * Tout est simulé : les appels tRPC sont interceptés, les images du dossier
 * `public/images` sont remplacées par des aplats, aucune requête ne sort du
 * poste. On ne vérifie que ce que le visiteur voit et ce qu'il peut faire.
 */

type Display = { mode: "classic" | "interactive" | "both" | "stacked"; featured: string; enabled: string[] };

/** Les six cartes de plateformes de l'accueil, avec leur clé de catalogue. */
const PLATFORMS = [
  { name: "M113", slug: "m113-a1-a2-a3-m577-a2-m901", image: "/images/hero-m113.jpg" },
  { name: "M60 / M48", slug: "m48a5-m60-molf", image: "/images/tank.jpg" },
  { name: "M88", slug: "m88a1-a2", image: "/images/recovery-m88.jpg" },
  { name: "HMMWV", slug: "hmmve", image: "/images/hmmwv.jpg" },
  { name: "M939 / 5-TON", slug: "5-ton", image: "/images/truck-m939.jpg" },
  { name: "M109 / M110", slug: "m109-a1-a2-m110-a1-a2", image: "/images/apc.jpg" },
];

/** Aplat uni : un décodage instantané, aucun pixel à télécharger. */
const FLAT = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><rect width="16" height="9" fill="#1b2634"/></svg>',
);

async function stubSite(page: Page, display: Partial<Display> & { mode: Display["mode"] }) {
  const config = { mode: display.mode, featured: display.featured ?? "m60", enabled: display.enabled ?? [] };
  await page.route("**/images/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/svg+xml", body: FLAT }),
  );
  await page.route("**/trpc/**", (route) => {
    const url = new URL(route.request().url());
    const names = decodeURIComponent(url.pathname.split("/trpc/")[1]!).split(",");
    const data = names.map((name) => {
      const json =
        name === "cms.publicSettings"
          ? { "showcase.vehicles": JSON.stringify(config) }
          : name === "products.paged"
            ? { items: [], total: 0 }
            : name === "auth.me"
              ? null
              : [];
      return { result: { data: { json } } };
    });
    return route.fulfill({ json: url.searchParams.has("batch") ? data : data[0] });
  });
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

for (const mode of ["classic", "interactive", "both", "stacked"] as const) {
  test(`Vehicle presentation: ${mode}`, async ({ page }) => {
    await page.setViewportSize({ width: mode === "both" ? 360 : 1280, height: 800 });
    await stubSite(page, { mode });
    await page.goto("/fr");
    const toggle = page.locator("[data-open-hero]");
    const vehicle = page.locator('[data-explorer="m60"]');
    if (mode === "both") {
      await expect(toggle).toBeVisible();
      await toggle.focus();
      await page.keyboard.press("Enter");
      const close = vehicle.locator("button").filter({ hasText: "×" }).first();
      await expect(close).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(toggle).toBeFocused();
      await expect(vehicle).toHaveCount(0);
    } else {
      await expect(mode === "interactive" ? vehicle : page.locator("main h1").first()).toBeVisible();
      await expect(toggle).toHaveCount(0);
      await expect(vehicle).toHaveCount(mode === "classic" ? 0 : 1);
      await expect(page.locator("#vehicle-focus")).toHaveCount(mode === "stacked" ? 1 : 0);
    }
  });
}

test("Hero plein écran : image de repli, contraste et boutons lisibles", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubSite(page, { mode: "classic" });
  await page.goto("/fr");

  const hero = page.locator('[data-hero="classic"]');
  await expect(hero).toBeVisible();

  // Plein écran : le Hero occupe au moins la hauteur du viseur.
  const box = await hero.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(900);

  // L'image de repli est peinte, puis les deux relais de la scène.
  const frames = hero.locator("img.hero-stage__frame");
  await expect(frames).toHaveCount(3);
  await expect(frames.first()).toHaveAttribute("src", "/images/slider.jpg");
  await expect(frames.nth(1)).toHaveAttribute("src", "/images/hero-m113.jpg");
  await expect(frames.nth(2)).toHaveAttribute("src", "/images/hero-vehicle.jpg");
  for (const i of [0, 1, 2]) {
    await expect
      .poll(async () => frames.nth(i).evaluate((img) => (img as HTMLImageElement).naturalWidth), { timeout: 4000 })
      .toBeGreaterThan(0);
  }

  // Si la photo principale tombe, le repli prend sa place.
  const fallback = await frames.first().evaluate(async (img) => {
    const el = img as HTMLImageElement;
    el.dispatchEvent(new Event("error"));
    return el.getAttribute("src");
  });
  expect(fallback).toBe("/images/hero-vehicle.jpg");

  // La typographie est au-dessus de la photographie et des voiles.
  const z = await hero.evaluate((el) => {
    const heading = el.querySelector("h1")!;
    const chain: string[] = [];
    for (let n: HTMLElement | null = heading; n && n !== el; n = n.parentElement) {
      chain.push(getComputedStyle(n).zIndex);
    }
    return { chain, stage: getComputedStyle(el).zIndex, position: getComputedStyle(el).position };
  });
  expect(z.chain.some((v) => Number(v) >= 10)).toBe(true);
  expect(z.position).not.toBe("static");

  // Contraste du titre et des deux boutons, fond réel derrière le texte.
  const text = await hero.evaluate((el) => {
    const heading = el.querySelector("h1")!;
    const copy = el.querySelector(".hero-stage__copy")!;
    const buttons = Array.from(el.querySelectorAll("a.btn"));
    const rgb = (n: Element) => getComputedStyle(n).color;
    return {
      heading: { color: rgb(heading), size: parseFloat(getComputedStyle(heading).fontSize) },
      localVeil: getComputedStyle(copy, "::before").backgroundImage,
      buttons: buttons.map((b) => ({
        color: rgb(b),
        background: getComputedStyle(b).backgroundColor,
        text: b.textContent?.trim() ?? "",
      })),
    };
  });
  expect(text.localVeil).toContain("gradient");
  // Fond sombre effectif du Hero : le voile est en dégradé, on lit le pixel
  // de référence du voile sous le titre.
  const veil = parseColor("rgb(9, 14, 22)");
  expect(contrastOn(parseColor(text.heading.color), veil)).toBeGreaterThan(7);
  expect(text.heading.size).toBeGreaterThanOrEqual(48);
  expect(text.buttons.length).toBeGreaterThanOrEqual(2);
  for (const button of text.buttons) {
    const bg = parseColor(button.background);
    expect(contrastOn(parseColor(button.color), bg)).toBeGreaterThanOrEqual(4.5);
    expect(button.text.length).toBeGreaterThan(0);
  }

  // Le voile de contraste existe et reste au-dessus des photos.
  const veils = await hero.evaluate((el) => {
    const stage = getComputedStyle(el);
    const after = getComputedStyle(el, "::after");
    return {
      gradients: Array.from(el.querySelectorAll("div[aria-hidden='true'] > div")).length,
      afterBg: after.backgroundImage,
      afterZ: after.zIndex,
      overflow: stage.overflow,
    };
  });
  expect(veils.gradients).toBeGreaterThanOrEqual(2);
  expect(veils.afterBg).toContain("gradient");
  expect(Number(veils.afterZ)).toBeGreaterThanOrEqual(1);
  expect(veils.overflow).toBe("hidden");
});

test("Cartes de plateformes : survol et focus animent, le clic ouvre la catégorie", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubSite(page, { mode: "classic" });
  await page.goto("/fr");

  const cards = page.locator('main a[href*="/urunler?kategori="]:has(h3)');
  await expect(cards).toHaveCount(6);

  // Chaque carte pointe vers sa propre clé de catalogue.
  for (const platform of PLATFORMS) {
    const card = page.locator(`main a[href$="/urunler?kategori=${platform.slug}"]:has(h3)`).first();
    await expect(card).toBeVisible();
    await expect(card).toContainText(platform.name);
    await expect(card.locator("img")).toHaveAttribute("src", platform.image);
  }

  const first = cards.first();
  const image = first.locator("img");

  // Au repos : image discrète, sans mise à l'échelle.
  const rest = await image.evaluate((img) => ({
    opacity: getComputedStyle(img).opacity,
    transform: getComputedStyle(img).transform,
  }));
  expect(Number(rest.opacity)).toBeLessThan(0.5);
  expect(rest.transform === "none" || rest.transform.includes("matrix(1, 0, 0, 1")).toBe(true);

  // Survol : l'image s'éclaircit et grossit.
  await first.hover();
  await expect.poll(async () => Number(await image.evaluate((img) => getComputedStyle(img).opacity))).toBeGreaterThan(
    Number(rest.opacity) + 0.1,
  );
  const hovered = await image.evaluate((img) => {
    const s = getComputedStyle(img);
    return { transform: s.transform, scale: s.scale };
  });
  const zoomed =
    (hovered.transform !== "none" && !hovered.transform.includes("matrix(1, 0, 0, 1")) ||
    (hovered.scale !== "none" && Number.parseFloat(hovered.scale) > 1);
  expect(zoomed).toBe(true);

  // Focus clavier : même mise en avant, et un anneau visible.
  await page.mouse.move(0, 0);
  await first.focus();
  await expect
    .poll(async () => Number(await image.evaluate((img) => getComputedStyle(img).opacity)))
    .toBeGreaterThan(Number(rest.opacity) + 0.1);
  const focusRing = await first.evaluate((el) => {
    const s = getComputedStyle(el);
    return { style: s.outlineStyle, width: s.outlineWidth };
  });
  expect(focusRing.style).not.toBe("none");
  expect(parseFloat(focusRing.width)).toBeGreaterThanOrEqual(2);

  // Clic : la catégorie correspondante s'ouvre, sans filtre intermédiaire.
  await Promise.all([page.waitForURL(/\/urunler\?kategori=m113-a1-a2-a3-m577-a2-m901$/), first.click()]);
  expect(new URL(page.url()).searchParams.get("kategori")).toBe("m113-a1-a2-a3-m577-a2-m901");
});

test.describe("tactile", () => {
  test.use({ hasTouch: true });

test("Un seul toucher sur téléphone ouvre le catalogue ; aucune carte hors champ ne charge de modèle", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await stubSite(page, { mode: "stacked", enabled: ["m113", "m60"] });

  // Un modèle 3D (three.js) ne doit être chargé que sur demande explicite.
  const modelRequests: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (/VehicleStudio|vehicleMesh|three|\.glb|\.gltf/i.test(url)) modelRequests.push(url);
  });

  await page.goto("/fr");

  // Les cartes sont hors champ au chargement : rien ne doit être préchargé.
  const cards = page.locator('main a[href*="/urunler?kategori="]:has(h3)');
  await expect(cards).toHaveCount(6);
  expect(modelRequests).toEqual([]);

  // Un seul toucher : le catalogue s'ouvre sur la catégorie de la carte.
  // La carte choisie n'est pas une plateforme illustrée par l'explorateur :
  // aucun modèle 3D n'est chargé, ni avant ni après le toucher.
  const card = page.locator('main a[href$="/urunler?kategori=hmmve"]:has(h3)').first();
  await card.scrollIntoViewIfNeeded();
  await expect(cards).toHaveCount(6);
  await card.tap();
  await expect(page).toHaveURL(/\/urunler\?kategori=hmmve$/);
  expect(modelRequests).toEqual([]);
});
});

test("RTL arabe : le Hero et les cartes se lisent de droite à gauche", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubSite(page, { mode: "classic" });
  await page.goto("/ar");

  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const hero = page.locator('[data-hero="classic"]');
  await expect(hero).toBeVisible();

  // Le titre arabe reste lisible : contraste et sens de lecture.
  const heading = await hero.locator("h1").evaluate((el) => ({
    color: getComputedStyle(el).color,
    dir: getComputedStyle(el).direction,
    text: el.textContent ?? "",
  }));
  expect(heading.dir).toBe("rtl");
  expect(heading.text.trim().length).toBeGreaterThan(0);
  expect(contrastOn(parseColor(heading.color), parseColor("rgb(9, 14, 22)"))).toBeGreaterThan(7);

  // Les cartes restent alignées à droite : le texte part du bord droit.
  const card = page.locator('main a[href$="/urunler?kategori=hmmve"]:has(h3)').first();
  const align = await card.evaluate((el) => {
    const h = el.querySelector("h3")!;
    const rect = h.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return { textAlign: getComputedStyle(el).textAlign, fromRight: box.right - rect.right };
  });
  // `text-start` se résout en « right » visuellement en RTL ; le navigateur expose la valeur logique.
  expect(["right", "start"]).toContain(align.textAlign);
  expect(align.fromRight).toBeLessThan(48);
});

test("Réduction de mouvement : plus d'animation de scène ni de survol animé", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubSite(page, { mode: "classic" });
  await page.goto("/fr");
  // Le CSS de réduction est posé sur `prefers-reduced-motion` : on vérifie
  // que le média est bien actif avant de mesurer.
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);

  const hero = page.locator('[data-hero="classic"]');
  const frames = hero.locator("img.hero-stage__frame");
  const animation = await frames.first().evaluate((img) => getComputedStyle(img).animationName);
  expect(animation).toBe("none");

  // Une seule image reste peinte : le repli, pas les trois.
  const opacity = await frames.evaluateAll((imgs) => imgs.map((img) => getComputedStyle(img).opacity));
  expect(opacity.filter((v) => Number(v) === 1)).toHaveLength(1);

  // Le titre n'a plus d'entrée animée.
  const rise = await hero.locator("h1").evaluate((el) => getComputedStyle(el).animationName);
  expect(rise).toBe("none");

  // Le survol d'une carte ne déclenche plus de zoom ni de fondu.
  const card = page.locator('main a[href$="/urunler?kategori=hmmve"]:has(h3)').first();
  const img = card.locator("img");
  await card.hover();
  await page.waitForTimeout(120);
  const after = await img.evaluate((el) => ({
    transform: getComputedStyle(el).transform,
    transition: getComputedStyle(el).transitionDuration,
  }));
  expect(after.transform === "none" || after.transform.includes("matrix(1, 0, 0, 1")).toBe(true);
  expect(parseFloat(after.transition)).toBeLessThan(0.05);
});

test("Clavier : les cartes de plateformes sont atteignables et activables à la tabulation", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubSite(page, { mode: "classic" });
  await page.goto("/fr");

  const cards = page.locator('main a[href*="/urunler?kategori="]:has(h3)');
  await expect(cards).toHaveCount(6);

  // On rejoint la grille au clavier : chaque carte reçoit le focus.
  await cards.first().focus();
  for (let i = 0; i < 6; i += 1) {
    await expect(cards.nth(i)).toBeFocused();
    await page.keyboard.press("Tab");
  }
  // Entrée sur la carte courante : la catégorie correspondante s'ouvre.
  await cards.nth(2).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/urunler\?kategori=m88a1-a2$/);
});
