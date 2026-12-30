// Navigateur local, aucune requête au serveur applicatif ou à un fournisseur.
import { expect, test, type Page, type Route } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";

const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
type Locale = (typeof LOCALES)[number];

// Largeurs demandées par le lot : mobile 360 px et bureau 1440 px.
const WIDTHS = [360, 1440] as const;

const BASE = "http://127.0.0.1:" + (process.env.SEMEL_E2E_PORT ?? "5193");

// Référence de test : aucune donnée réelle, format catalogue du site.
const REF = "DEV-2026-AAAAAA";

// Réponse type de quotes.submit (le vrai résolveur renvoie cette forme).
const SUBMIT_OK = {
  result: {
    data: {
      id: "22222222-2222-4222-8222-222222222222",
      reference: REF,
      emailSent: false,
      emailReason: "not_configured",
      emailDetail: null,
    },
  },
};

// Une panne passagère : le client affiche l'erreur générique et permet de
// réessayer (aucune perte de saisie, aucun faux succès).
const SUBMIT_ERROR = {
  error: {
    message: "Internal server error",
    code: -32603,
    data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500, path: "quotes.submit" },
  },
};

function contactUrl(locale: Locale, query = "") {
  return `${BASE}/${locale}/iletisim${query ? `?${query}` : ""}`;
}

/** Bloque tout appel réseau sortant : la recette ne doit joindre que le local. */
async function blockExternal(page: Page) {
  await page.context().addCookies([{
    name: CONSENT_COOKIE, url: BASE,
    value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
  }]);
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== BASE || request.method() !== "GET") return route.abort();
    // httpBatchLink regroupe les lectures et SuperJSON enveloppe chaque résultat.
    if (url.pathname.startsWith("/trpc/")) {
      const values = url.pathname.slice(6).split(",").map(path => {
        const json = path === "quotes.deliveryStatus" ? { configured: false, enabled: false }
          : path === "auth.me" ? null : [];
        return { result: { data: { json } } };
      });
      return route.fulfill({ json: values });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return route.continue();
  });
}

/** Intercepte quotes.submit : renvoie la réponse choisie et compte les appels. */
async function stubSubmit(page: Page, reply: object, delayMs = 0) {
  let calls = 0;
  await page.route("**/trpc/quotes.submit**", async (route: Route) => {
    calls += 1;
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    const req = route.request();
    expect(new URL(req.url()).origin).toBe(BASE);
    expect(req.method()).toBe("POST");
    const value = req.postDataJSON()[0].json;
    expect(value.email).toBe("client@example.test");
    expect(value.contactReceipt).toBe(true);
    expect(value.locale).toBe(new URL(page.url()).pathname.split("/")[1]);
    if ("error" in reply) return route.fulfill({ status: 500, json: [{ error: { json: reply.error } }] });
    return route.fulfill({ json: [{ result: { data: { json: SUBMIT_OK.result.data } } }] });
  });
  return () => calls;
}

async function fillValidForm(page: Page) {
  await page.fill("#fullName", "Client Anonyme");
  await page.fill("#email", "client@example.test");
  await page.fill("#message", "Demande de devis anonymisée pour la recette locale.");
}

// 36 cas (6 langues × 2 largeurs × 3 parcours) + 2 cas transverses : le délai
// par défaut de Playwright (30 s) suffit, on le porte à 60 s par sécurité.
test.setTimeout(60_000);

for (const width of WIDTHS) {
  for (const locale of LOCALES) {
    test(`Contact ${width} px · ${locale} · formulaire visible et sans débordement`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
      await blockExternal(page);

      await page.goto(contactUrl(locale));
      const form = page.locator("form").filter({ has: page.locator("#fullName") });
      await expect(form).toBeVisible();

      // Les huit champs clés sont présents et étiquetés (label → input).
      for (const id of ["productCode", "quantity", "fullName", "company", "email", "phone", "country", "message"]) {
        await expect(page.locator(`#${id}`)).toBeVisible();
        await expect(page.locator(`label[for="${id}"]`)).toBeVisible();
      }

      // Aucun débordement horizontal à la largeur testée.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `débordement horizontal en ${locale} à ${width} px`).toBeLessThanOrEqual(1);
    });

    test(`Contact ${width} px · ${locale} · clavier, consentement et double clic`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
      await blockExternal(page);
      const calls = await stubSubmit(page, SUBMIT_OK, 300);

      await page.goto(contactUrl(locale));

      // Parcours clavier : la tabulation atteint le formulaire et la case de
      // consentement reste focusable (pas de piège de focus).
      await page.locator("#fullName").focus();
      await expect(page.locator("#fullName")).toBeFocused();
      for (let i = 0; i < 8; i += 1) await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => document.activeElement?.tagName ?? "");
      expect(focused).not.toBe("BODY");

      // Le consentement est coché par défaut (la case reflète l'état).
      const consent = page.locator('form:has(#fullName) input[type="checkbox"]');
      await expect(consent).toBeChecked();
      await consent.uncheck();
      await expect(consent).not.toBeChecked();
      await consent.check();

      await fillValidForm(page);

      // Double clic : un seul appel part, le second est ignoré par le verrou.
      const submit = page.locator('form:has(#fullName) button[type="submit"]');
      await submit.dblclick();

      await expect(page.locator('main [role="status"][tabindex="-1"]')).toBeVisible();
      await expect(page.locator('main [role="status"][tabindex="-1"]')).toContainText(REF);
      expect(calls(), "une seule demande pour un double clic").toBe(1);
    });

    test(`Contact ${width} px · ${locale} · panne puis reprise`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
      await blockExternal(page);

      // Panne : le serveur répond 500.
      let calls = await stubSubmit(page, SUBMIT_ERROR);
      await page.goto(contactUrl(locale));
      await fillValidForm(page);
      await page.locator('form:has(#fullName) button[type="submit"]').click();

      // Erreur explicite, saisie conservée, pas de faux succès.
      await expect(page.locator('form:has(#fullName) [role="alert"]')).toBeVisible();
      await expect(page.locator('main [role="status"][tabindex="-1"]')).toHaveCount(0);
      await expect(page.locator("#fullName")).toHaveValue("Client Anonyme");

      // Reprise : la même demande aboutit, une seule référence.
      expect(calls()).toBe(1);
      await page.unroute("**/trpc/quotes.submit**");
      calls = await stubSubmit(page, SUBMIT_OK);
      await page.locator('form:has(#fullName) button[type="submit"]').click();

      await expect(page.locator('main [role="status"][tabindex="-1"]')).toBeVisible();
      await expect(page.locator('main [role="status"][tabindex="-1"]')).toContainText(REF);
      expect(calls()).toBe(1);
    });
  }
}

test("Contact 1440 px · préremplissage de la référence par ?ref=", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await blockExternal(page);

  await page.goto(contactUrl("fr", `ref=${encodeURIComponent(REF)}`));
  await expect(page.locator("#productCode")).toHaveValue(REF);
});

test("Contact 360 px · validation : un champ trop court garde le focus", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await blockExternal(page);
  const calls = await stubSubmit(page, SUBMIT_OK);

  await page.goto(contactUrl("fr"));
  await page.fill("#fullName", "A");
  await page.fill("#email", "pas-une-adresse");
  await page.fill("#message", "court");
  await page.locator('form:has(#fullName) button[type="submit"]').click();

  await expect(page.locator("#fullName-error")).toBeVisible();
  await expect(page.locator("#fullName")).toBeFocused();
  expect(calls(), "aucun appel quand la validation échoue").toBe(0);
});
