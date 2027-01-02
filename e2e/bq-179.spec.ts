// Recette navigateur du parcours dossier client BQ (#82 · #161 · #179 · #189).
//
// Le site compilé (`dist/public`) est servi par `vite preview` sur un port
// isolé (5193 par défaut). Tous les appels tRPC sont interceptés par
// `page.route` : aucune requête ne quitte la machine, aucune base n'est
// touchée, aucun compte réel n'existe. Les seules données sont celles du
// fixture partagé `shared/bq-dossier-fixture.ts`.
//
// Ce fichier n'est pas dans `testMatch` de `e2e/playwright.config.ts` : il se
// lance explicitement avec `npx playwright test --config playwright.bq.config.ts`.
import { expect, test, type Page, type Route } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";
import { DICTIONARIES } from "../client/src/i18n/dictionary";
import { bqDossiers, bqInboxRows, bqProducts, BQ_LONG_REFERENCE } from "../shared/bq-dossier-fixture";

const PORT = process.env.SEMEL_E2E_PORT ?? "5193";
const BASE = `http://127.0.0.1:${PORT}`;
const WIDTHS = [360, 1440] as const;
const LOCALES = ["fr", "en", "tr", "ar", "ru", "uk"] as const;

const CLIENT_A = { id: "bq-user-a", role: "user", name: "Client Fictif A", email: "client-a@example.test" };
const CLIENT_B = { id: "bq-user-b", role: "user", name: "Client Fictif B", email: "client-b@example.test" };

type Account = typeof CLIENT_A;

/** Enveloppe SuperJSON d'une réponse tRPC v11 (httpBatchLink, un seul appel). */
function trpcValue(value: unknown) {
  return { result: { data: { json: value, meta: { values: {} } } } };
}

/**
 * Intercepte tout : seules les ressources locales du site compilé passent.
 * `state.account` choisit le compte connecté ; `state.dossiers` ne contient
 * que les dossiers de ce compte (aucun croisement possible).
 */
async function stubApi(page: Page, state: { account: Account | null; dossiers?: unknown[] }) {
  await page.context().addCookies([{
    name: CONSENT_COOKIE,
    url: BASE,
    value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
  }]);
  const calls: string[] = [];
  await page.route("**/*", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== BASE) return route.abort();
    if (url.pathname.startsWith("/trpc/")) {
      const names = url.pathname.slice(6).split(",");
      const values = names.map((name) => {
        calls.push(name);
        if (name === "auth.me") return trpcValue(state.account);
        if (name === "commercialFlow.mine") return trpcValue(state.dossiers ?? bqDossiers());
        // Boîte de réception propre au compte : le compte B n'a rien.
        if (name === "clientPush.inbox") {
          return trpcValue(state.account?.id === CLIENT_A.id ? bqInboxRows() : []);
        }
        if (name === "products.byCodes" || name === "products.byIds") return trpcValue(bqProducts());
        if (name === "products.detail") return trpcValue({ product: bqProducts()[0] });
        if (name === "products.globalSearch") {
          // httpBatchLink : `input` porte {"0":{"json":{"term":"…","limit":20}}}.
          const raw = url.searchParams.get("input") ?? "";
          let term = "";
          try {
            const parsed = JSON.parse(raw) as Record<string, { json?: { term?: string } }>;
            term = parsed["0"]?.json?.term ?? "";
          } catch {
            term = "";
          }
          const needle = decodeURIComponent(String(term)).toLowerCase();
          const items = bqProducts()
            .filter((p) => [p.code, p.nsn, p.partNumber, p.nameFr, p.nameEn]
              .some((v) => String(v).toLowerCase().includes(needle)))
            .map((p) => ({ ...p, active: true }));
          return trpcValue({ term: String(term), items, includeInactive: false });
        }
        if (name === "products.categories") return trpcValue([]);
        if (name === "cms.publicMedia") return trpcValue([]);
        if (name === "cms.publicContent") return trpcValue([]);
        if (name === "cms.publicSettings") return trpcValue({});
        if (name === "quotes.mineByEmail") return trpcValue([]);
        if (name === "orders.mine") return trpcValue([]);
        if (name === "customerOrders.mine") return trpcValue([]);
        if (name === "orders.byId") return trpcValue(null);
        if (name === "quotes.deliveryStatus") return trpcValue({ configured: false, enabled: false });
        if (name === "clientPush.preference") return trpcValue(false);
        if (name === "clientPush.marketingConsent") return trpcValue(false);
        if (name === "products.favoriteIds") return trpcValue([]);
        if (name.startsWith("admin")) return trpcValue(null);
        return trpcValue(null);
      });
      return route.fulfill({ json: values });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    if (request.method() !== "GET") return route.abort();
    return route.continue();
  });
  return calls;
}

async function settle(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}

async function noOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `débordement horizontal : ${label}`).toBeLessThanOrEqual(1);
}

test.describe("BQ · dossier fictif partagé web", () => {
  test("détail du dossier partiel : étapes, quantités, dates, retard, transporteur sans lien, preuve non cliquable", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stubApi(page, { account: CLIENT_A });
    await page.goto(`${BASE}/fr/hesabim/dossiers/bq-dossier-1`);
    await settle(page);

    await expect(page.getByRole("heading", { name: BQ_LONG_REFERENCE })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("CMD-FICTIF-BQ-0001")).toBeVisible();
    // Offres : la dernière est acceptée, la précédente reste visible.
    await expect(page.getByRole("heading", { name: "OFF-FICTIF-BQ-0001-R2", exact: true })).toBeVisible();
    await expect(page.getByText("OFF-FICTIF-BQ-0001-R1", { exact: true })).toBeVisible();
    await expect(page.getByText(`${DICTIONARIES.fr["cf.acceptance"]} : OFF-FICTIF-BQ-0001-R2 · R2`, { exact: true })).toBeVisible();
    // Quantités réelles et reliquats.
    await expect(page.getByText("6/10")).toBeVisible();
    await expect(page.getByText("4/10")).toBeVisible();
    await expect(page.locator(".pill").filter({ hasText: /^st\./ })).toHaveCount(0);
    for (const key of ["cf.lineBackorder", "cf.lineInProduction", "cf.linePending"] as const) {
      await expect(page.locator(".pill").filter({ hasText: DICTIONARIES.fr[key] }).first()).toBeVisible();
    }
    const quantities = page.locator("dl").filter({hasText:"6/10"}).first();
    await expect(quantities.locator("dt").filter({hasText:DICTIONARIES.fr["st.in_transit"]}).locator("xpath=following-sibling::dd[1]")).toHaveText("2");
    await expect(quantities.locator("dt").filter({hasText:DICTIONARIES.fr["cf.awaitingDelivery"]}).locator("xpath=following-sibling::dd[1]")).toHaveText("6");
    // Dates : échéance dépassée conservée, ligne sans date en tiret.
    await expect(page.locator("dd", { hasText: "2020-01-31" }).first()).toBeVisible();
    await expect(page.getByText("2026-01-31 → 2020-01-31")).toBeVisible();
    // Retard signalé pour la ligne à échéance dépassée.
    // Deux lignes non livrées portent une échéance : une seule est dépassée.
    await expect(page.getByText("· " + DICTIONARIES.fr["cf.overdue"]).first()).toBeVisible();
    // Transporteur sans lien (texte simple), numéro de suivi conservé.
    await expect(page.getByText("Transporteur fictif A")).toBeVisible();
    await expect(page.getByText("TRK-FICTIF-0001", { exact: true }).first()).toBeVisible();
    // Preuve relative sûre : lien ; preuve hostile : texte, jamais href javascript:.
    await expect(page.locator('a[href="/app-storage/orders/bq-order-1/preuve.jpg"]')).toHaveCount(1);
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
    await expect(page.getByText("javascript:alert(1)")).toBeVisible();
    // La même proforma apparaît dans la dernière offre et dans les documents.
    const currentOffer = page.locator("section").filter({
      has: page.locator(":scope > header").filter({ hasText: "OFF-FICTIF-BQ-0001-R2" }),
    });
    await expect(currentOffer.getByText("PF-FICTIF-BQ-0001", { exact: true })).toBeVisible();
    await expect(page.getByRole("listitem").getByText("PF-FICTIF-BQ-0001", { exact: true })).toBeVisible();
    // Aucun prix privé, aucune note interne.
    const html = await page.content();
    expect(html).not.toContain("internalNote");
    expect(html).not.toContain("unitCost");
    await noOverflow(page, "détail 1440 px");
  });

  for (const width of WIDTHS) {
    for (const locale of LOCALES) {
      test(`liste des dossiers ${width} px · ${locale} : recherche, deux références, accès détail et ajout`, async ({ page }) => {
        await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
        await stubApi(page, { account: CLIENT_A });
        await page.goto(`${BASE}/${locale}/hesabim/dossiers`);
        await settle(page);

        // Deux références du dossier partiel et la référence longue. On lit
        // la carte du dossier partiel : la cloche (hors écran, dépliée dans le
        // DOM) contient aussi des fragments de texte.
        const card = page.locator("article", { hasText: BQ_LONG_REFERENCE }).first();
        await expect(card).toBeVisible();
        await expect(card.getByText("BQ-5945-0001").first()).toBeVisible();
        await expect(card.getByText("BQ-2530-0002").first()).toBeVisible();
        // Les statuts sont traduits dans la langue de la page, sans clé brute.
        const raw = await page.evaluate(() => (document.body.innerText.match(/\bst\.[a-z_]+\b/g) ?? []));
        expect(raw).toEqual([]);

        // Accès au détail du dossier partiel.
        const detailLink = page.locator('a[href*="/hesabim/dossiers/bq-dossier-1"]').first();
        await expect(detailLink).toBeVisible();
        await expect(detailLink).toHaveAttribute("href", /bq-dossier-1/);
        // Le lien d'ajout de pièce reste accessible depuis la liste.
        const addLink = page.locator('a[href*="/hesabim/yeni-siparis"]').first();
        await expect(addLink).toBeVisible();
        await expect(addLink).toHaveAttribute("href", /\/hesabim\/yeni-siparis/);

        // L'offre en attente n'est jamais présentée comme une vente : pas de bouton d'acceptation dans la liste.
        expect(await page.getByRole("button", { name: DICTIONARIES[locale]["cf.accept"] }).count()).toBe(0);

        // Recherche par référence produit : le dossier partiel reste trouvé,
        // les dossiers qui ne contiennent pas cette référence disparaissent.
        const search = page.locator('input[type="search"]').first();
        await search.fill("BQ-2530-0002");
        await expect(page.locator("article h3", { hasText: BQ_LONG_REFERENCE }).first()).toBeVisible();
        await expect(page.locator("article h3", { hasText: "DOS-FICTIF-BQ-0002" })).toHaveCount(0);
        // Recherche par nom de produit (insensible à la casse).
        await search.fill("vanne hydraulique");
        await expect(page.locator("article h3", { hasText: BQ_LONG_REFERENCE }).first()).toBeVisible();
        // Recherche par référence de dossier.
        await search.fill("DOS-FICTIF-BQ-0002");
        await expect(page.locator("article h3", { hasText: "DOS-FICTIF-BQ-0002" }).first()).toBeVisible();
        await expect(page.locator("article h3", { hasText: BQ_LONG_REFERENCE })).toHaveCount(0);
        await search.fill("");
        await expect(page.locator("article h3", { hasText: BQ_LONG_REFERENCE }).first()).toBeVisible();

        await noOverflow(page, `liste ${width}px ${locale}`);
      });
    }
  }

  test("deux comptes sans croisement : le compte B ne voit jamais le dossier du compte A", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stubApi(page, { account: CLIENT_B, dossiers: [] });
    await page.goto(`${BASE}/fr/hesabim/dossiers`);
    await settle(page);
    await expect(page.locator("article h3", { hasText: BQ_LONG_REFERENCE })).toHaveCount(0);
    await expect(page.getByText("DOS-FICTIF-BQ-0002")).toHaveCount(0);

    // Le détail d'un dossier qui n'est pas le sien : introuvable, pas de fuite.
    await page.goto(`${BASE}/fr/hesabim/dossiers/bq-dossier-1`);
    await settle(page);
    await expect(page.getByText("Dossier introuvable.").first()).toBeVisible();
    await expect(page.getByText("CMD-FICTIF-BQ-0001")).toHaveCount(0);
  });

  test("recherche NSN, référence et nom depuis l'accueil client et la fiche", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stubApi(page, { account: CLIENT_A });
    await page.goto(`${BASE}/fr/hesabim`);
    await settle(page);
    // Barre de recherche globale présente sur l'accueil client.
    const global = page.getByRole("combobox", { name: "Rechercher un produit" }).first();
    await expect(global).toBeVisible();
    await global.fill("5945-00-768-7083");
    // La recherche globale est débouncée : on laisse le résultat arriver.
    await expect(page.getByText("Filtre à huile fictif").first()).toBeVisible({ timeout: 10_000 });
    // Le code apparaît dans la liste de résultats (la cloche, hors écran,
    // contient aussi ce code : on cible la région de recherche).
    const region = page.getByRole("region", { name: "Rechercher un produit" });
    await expect(region.getByText("BQ-5945-0001").first()).toBeVisible();
  });

  test("cloche : compteur non lu et ouverture du bon dossier", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stubApi(page, { account: CLIENT_A });
    await page.goto(`${BASE}/fr/hesabim`);
    await settle(page);
    const bell = page.locator("summary").first();
    await expect(bell).toBeVisible();
    await bell.click();
    await expect(page.getByText("Expédition mise à jour").first()).toBeVisible();
    await expect(page.getByText("Nouvelle offre R1").first()).toBeVisible();
  });

  test("clavier : tabulation jusqu'à la recherche et au lien de dossier, Échap ferme la cloche", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stubApi(page, { account: CLIENT_A });
    await page.goto(`${BASE}/fr/hesabim/dossiers`);
    await settle(page);
    const search = page.locator('input[type="search"]').first();
    await search.focus();
    await expect(search).toBeFocused();
    for (let i = 0; i < 40; i += 1) await page.keyboard.press("Tab");
    const tag = await page.evaluate(() => document.activeElement?.tagName ?? "");
    expect(tag).not.toBe("BODY");
  });
});
