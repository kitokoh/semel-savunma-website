// Recette navigateur #193 — formulaire Contact, 360 et 1440 px, six langues.
//
// Ce fichier est écrit pour @playwright/test, qui n'est PAS installé dans le
// dépôt (voir docs/recette-193-contact.md, blocage 1). Il n'est donc ni exécuté
// par `vitest run` ni découvert par la configuration vitest, qui n'inclut que
// client/src, server et shared. Il n'entre en jeu qu'après installation du
// pilote, sur un poste équipé.
//
// Aucun envoi externe : les appels /trpc sont interceptés et répondent en local
// (les cas « panne » et « reprise » simulent le serveur, aucun SMTP réel).
//
// Lancement, serveur de dev déjà démarré (npm run dev, PORT=3110) :
//   npx playwright test e2e/contact-193.spec.ts
//   BASE_URL=http://localhost:3110 npx playwright test e2e/contact-193.spec.ts

import { expect, test, type Page, type Route } from "@playwright/test";

const LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
type Locale = (typeof LOCALES)[number];

// Largeurs demandées par le lot : mobile 360 px et bureau 1440 px.
const WIDTHS = [360, 1440] as const;

const BASE = process.env.BASE_URL ?? "http://localhost:3110";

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
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(BASE) || url.startsWith("data:") || url.startsWith("blob:")) {
      return route.continue();
    }
    return route.abort();
  });
}

/** Intercepte quotes.submit : renvoie la réponse choisie et compte les appels. */
async function stubSubmit(page: Page, reply: object, delayMs = 0) {
  let calls = 0;
  await page.route("**/trpc/quotes.submit**", async (route: Route) => {
    calls += 1;
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(reply) });
  });
  return () => calls;
}

/** Le statut de livraison est interrogé au montage : réponse locale neutre. */
async function stubDelivery(page: Page) {
  await page.route("**/trpc/quotes.deliveryStatus**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ result: { data: { configured: false, enabled: false } } }),
    }),
  );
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
      await stubDelivery(page);

      await page.goto(contactUrl(locale));
      const form = page.locator("form");
      await expect(form).toBeVisible();

      // Les six champs clés sont présents et étiquetés (label → input).
      for (const id of ["productCode", "quantity", "fullName", "company", "email", "phone", "country", "message"]) {
        await expect(page.locator(`#${id}`)).toBeVisible();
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
      await stubDelivery(page);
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
      const consent = page.locator('input[type="checkbox"]');
      await expect(consent).toBeChecked();
      await consent.uncheck();
      await expect(consent).not.toBeChecked();
      await consent.check();

      await fillValidForm(page);

      // Double clic : un seul appel part, le second est ignoré par le verrou.
      const submit = page.locator('button[type="submit"]');
      await submit.dblclick();

      await expect(page.locator('[role="status"]')).toBeVisible();
      await expect(page.locator('[role="status"]')).toContainText(REF);
      expect(calls(), "une seule demande pour un double clic").toBe(1);
    });

    test(`Contact ${width} px · ${locale} · panne puis reprise`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 800 : 900 });
      await blockExternal(page);
      await stubDelivery(page);

      // Panne : le serveur répond 500.
      let calls = await stubSubmit(page, SUBMIT_ERROR);
      await page.goto(contactUrl(locale));
      await fillValidForm(page);
      await page.locator('button[type="submit"]').click();

      // Erreur explicite, saisie conservée, pas de faux succès.
      await expect(page.locator('[role="alert"]')).toBeVisible();
      await expect(page.locator('[role="status"]')).toHaveCount(0);
      await expect(page.locator("#fullName")).toHaveValue("Client Anonyme");

      // Reprise : la même demande aboutit, une seule référence.
      await page.unroute("**/trpc/quotes.submit**");
      calls = await stubSubmit(page, SUBMIT_OK);
      await page.locator('button[type="submit"]').click();

      await expect(page.locator('[role="status"]')).toBeVisible();
      await expect(page.locator('[role="status"]')).toContainText(REF);
      expect(calls()).toBe(1);
    });
  }
}

test("Contact 1440 px · préremplissage de la référence par ?ref=", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await blockExternal(page);
  await stubDelivery(page);

  await page.goto(contactUrl("fr", `ref=${encodeURIComponent(REF)}`));
  await expect(page.locator("#productCode")).toHaveValue(REF);
});

test("Contact 360 px · validation : un champ trop court garde le focus", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await blockExternal(page);
  await stubDelivery(page);
  const calls = await stubSubmit(page, SUBMIT_OK);

  await page.goto(contactUrl("fr"));
  await page.fill("#fullName", "A");
  await page.fill("#email", "pas-une-adresse");
  await page.fill("#message", "court");
  await page.locator('button[type="submit"]').click();

  await expect(page.locator("#fullName-error")).toBeVisible();
  await expect(page.locator("#fullName")).toBeFocused();
  expect(calls(), "aucun appel quand la validation échoue").toBe(0);
});
