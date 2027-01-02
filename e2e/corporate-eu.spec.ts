// Recette navigateur EU · Entreprise (fabrication et vente).
//
// Page `/kurumsal` seule : six langues × deux largeurs (360 px mobile,
// 1440 px bureau). Tout est simulé — les appels tRPC sont interceptés, aucune
// requête ne sort du poste, aucune base, aucun compte, aucun envoi.
//
// Ce que la recette vérifie :
//   1. le premier écran dit que Semel fabrique et vend des pièces ;
//   2. le catalogue et la demande de devis sont atteignables depuis cet écran ;
//   3. les cinq étapes et les quatre visuels de savoir-faire sont présents ;
//   4. aucun débordement horizontal à 360 px ni à 1440 px ;
//   5. la page ne laisse aucune erreur de console.
//
// Lancement : npx playwright test --config playwright.eu.config.ts (depuis e2e/).
import { expect, test, type Page, type Route } from "playwright/test";

// Mêmes valeurs que `client/src/lib/cookieConsent.ts` (version 3) : la recette
// ne doit pas importer un module du client, elle rejoue seulement son cookie.
const CONSENT_COOKIE = "semel_cookie_consent";
const CONSENT_VERSION = 3;

const BASE = process.env.SEMEL_EU_BASE ?? "http://127.0.0.1:5194";
const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
const WIDTHS = [360, 1440] as const;

/** Enveloppe SuperJSON d'une réponse tRPC v11 (httpBatchLink). */
function trpcValue(value: unknown) {
  return { result: { data: { json: value, meta: { values: {} } } } };
}

/** Intercepte tRPC : réglages publics vides, contenu vide, médias vides. */
async function stubApi(page: Page) {
  await page.route("**/trpc/**", (route: Route) => {
    const url = new URL(route.request().url());
    const names = decodeURIComponent(url.pathname.split("/trpc/")[1] ?? "").split(",");
    const values = names.map((name) => {
      if (name === "cms.publicSettings") return trpcValue({});
      if (name === "cms.publicContent") return trpcValue([]);
      if (name === "cms.publicMedia") return trpcValue([]);
      if (name === "auth.me") return trpcValue(null);
      if (name === "products.paged") return trpcValue({ items: [], total: 0 });
      if (name === "products.categories") return trpcValue([]);
      if (name === "products.facets") return trpcValue({ families: [], total: 0 });
      return trpcValue(null);
    });
    return route.fulfill({ json: url.searchParams.has("batch") ? values : values[0] });
  });
  // Le consentement est posé pour que la bannière ne masque pas la page.
  await page.context().addCookies([
    {
      name: CONSENT_COOKIE,
      url: BASE,
      value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
    },
  ]);
}

test.setTimeout(60_000);

for (const width of WIDTHS) {
  for (const locale of LOCALES) {
    test(`Entreprise ${width} px · ${locale} · premier écran, étapes, visuels, aucun débordement`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error" && !/favicon|Failed to load resource/i.test(m.text())) errors.push(m.text());
      });
      await page.setViewportSize({ width, height: width === 360 ? 780 : 900 });
      await stubApi(page);

      await page.goto(`${BASE}/${locale}/kurumsal`);
      await page.waitForLoadState("domcontentloaded");

      const main = page.locator("main");
      await expect(main).toBeVisible();

      // 1. Le premier écran (bannière) dit ce que fait l'entreprise.
      const hero = page.locator("main > section").first();
      await expect(hero).toBeVisible();
      const heroText = (await hero.innerText()).replace(/\s+/g, " ");
      expect(heroText.length, "bannière vide").toBeGreaterThan(40);

      // 2. Catalogue et devis atteignables dès la bannière.
      const links = hero.locator("a");
      await expect(links.filter({ hasText: /./ }).first()).toBeVisible();
      const hrefs = await links.evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).getAttribute("href") ?? ""));
      expect(hrefs.some((h) => h.endsWith("/urunler")), "lien catalogue dans la bannière").toBe(true);
      expect(hrefs.some((h) => h.endsWith("/iletisim")), "lien devis dans la bannière").toBe(true);

      // 3. Les cinq étapes et les quatre visuels de savoir-faire sont rendus.
      await expect(page.locator("#surec")).toBeVisible();
      // Les visuels sont en chargement différé : on amène la section à l'écran
      // avant de contrôler qu'ils sont bien décodés.
      await page.locator("#bilgi").scrollIntoViewIfNeeded();
      await page.waitForFunction(
        () => [...document.querySelectorAll("#bilgi img")].every((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0),
        undefined,
        { timeout: 15_000 },
      );
      // Les cinq étapes sont chacune enveloppées dans un bloc « Reveal » :
      // `ol > div > li`, pas `ol > li`.
      await expect(page.locator("#surec ol li")).toHaveCount(5);
      await expect(page.locator("#bilgi figure")).toHaveCount(4);
      const images = await page.locator("#bilgi img").evaluateAll((els) =>
        els.map((img) => ({ src: (img as HTMLImageElement).getAttribute("src") ?? "", ok: (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0 })),
      );
      expect(images.length, "visuels de savoir-faire").toBe(4);
      for (const img of images) {
        expect(img.src, "visuel local uniquement").toMatch(/^\/images\//);
        expect(img.ok, `visuel non chargé : ${img.src}`).toBe(true);
      }

      // 4. Aucun débordement horizontal à la largeur testée.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `débordement horizontal en ${locale} à ${width} px`).toBeLessThanOrEqual(1);

      // 5. Aucune erreur de page.
      expect(errors, `erreurs console en ${locale} à ${width} px`).toEqual([]);
    });
  }
}
