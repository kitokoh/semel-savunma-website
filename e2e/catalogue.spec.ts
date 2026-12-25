import { expect, test, type Page } from "@playwright/test";

// Tests de rendu des pages catalogue sur le serveur de production.
// Chaque page doit : r\u00e9pondre 200, afficher un titre h1 visible, lister des
// fiches, porter un <title> et un canonical, et ne produire NI erreur JS NI
// violation CSP (console "Refused to ..." ou \u00e9v\u00e9nement securitypolicyviolation).

type PageIssues = { errors: string[]; csp: string[] };

function watch(page: Page): PageIssues {
  const issues: PageIssues = { errors: [], csp: [] };
  page.on("pageerror", (err) => issues.errors.push(String(err)));
  page.on("console", (msg) => {
    const text = msg.text();
    if (msg.type() === "error") issues.errors.push(text);
    if (/Content Security Policy|Refused to (load|execute|apply)/i.test(text))
      issues.csp.push(text);
  });
  return issues;
}

async function collectCspViolations(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const w = window as unknown as { __cspViolations?: string[] };
    return w.__cspViolations ?? [];
  });
}

async function installCspListener(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __cspViolations?: string[] };
    w.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      w.__cspViolations!.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
}

const CATALOGUE_PAGES = [
  { path: "/tr/urunler", lang: "tr" },
  { path: "/fr/urunler", lang: "fr" },
  { path: "/en/urunler", lang: "en" },
];

for (const { path, lang } of CATALOGUE_PAGES) {
  test(`catalogue ${path} : rendu, SEO et CSP`, async ({ page }) => {
    const issues = watch(page);
    await installCspListener(page);

    const response = await page.goto(path, { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);

    // En-t\u00eates de s\u00e9curit\u00e9 pr\u00e9sents sur la r\u00e9ponse HTML.
    const headers = response!.headers();
    expect(headers["content-security-policy"]).toContain("script-src 'self' 'nonce-");
    expect(headers["content-security-policy"]).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(headers["x-content-type-options"]).toBe("nosniff");

    // Le nonce de l'en-t\u00eate est bien celui des scripts inline du document.
    const nonce = /'nonce-([^']+)'/.exec(headers["content-security-policy"] ?? "")?.[1];
    expect(nonce).toBeTruthy();
    // Le navigateur vide l'attribut `nonce` après analyse : on lit la propriété.
    const inlineNonces = await page
      .locator("script:not([src])")
      .evaluateAll((els) => els.map((el) => (el as HTMLScriptElement).nonce));
    expect(inlineNonces.length).toBeGreaterThan(0);
    for (const n of inlineNonces) expect(n).toBe(nonce);

    // Contenu : h1 visible et fiches du catalogue.
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("article").first()).toBeVisible();
    expect(await page.locator("article").count()).toBeGreaterThan(0);

    // SEO : titre, canonical et langue du document.
    await expect(page).toHaveTitle(/\S{5,}/);
    const canonical = await page.locator('link[rel="canonical"]').first().getAttribute("href");
    expect(canonical).toContain(`/${lang}/urunler`);
    expect(await page.locator("html").getAttribute("lang")).toBe(lang);

    // Aucune erreur JS, aucune violation CSP.
    expect(issues.csp).toEqual([]);
    expect(await collectCspViolations(page)).toEqual([]);
    expect(issues.errors).toEqual([]);
  });
}

test("fiche produit : rendu, SEO et CSP", async ({ page }) => {
  const issues = watch(page);
  await installCspListener(page);

  // On part du catalogue pour obtenir un code produit r\u00e9el (pas de code en dur).
  await page.goto("/tr/urunler", { waitUntil: "networkidle" });
  const firstLink = page.locator('article a[href*="/urun/"]').first();
  await expect(firstLink).toBeVisible();
  const href = await firstLink.getAttribute("href");
  expect(href).toBeTruthy();

  const response = await page.goto(href!, { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page).toHaveTitle(/\S{5,}/);
  const canonical = await page.locator('link[rel="canonical"]').first().getAttribute("href");
  expect(canonical).toContain("/urun/");

  // Le JSON-LD de la fiche est pr\u00e9sent et parsable.
  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(() => JSON.parse(ld ?? "")).not.toThrow();

  expect(issues.csp).toEqual([]);
  expect(await collectCspViolations(page)).toEqual([]);
  expect(issues.errors).toEqual([]);
});

test("accueil : rendu et CSP sans violation", async ({ page }) => {
  const issues = watch(page);
  await installCspListener(page);
  const response = await page.goto("/tr", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page.locator("h1").first()).toBeVisible();
  expect(issues.csp).toEqual([]);
  expect(await collectCspViolations(page)).toEqual([]);
  expect(issues.errors).toEqual([]);
});
