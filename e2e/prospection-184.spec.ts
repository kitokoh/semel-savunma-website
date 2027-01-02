import { expect, test } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";

const admin = { id: "00000000-0000-4000-8000-000000000184", role: "admin", email: "admin@example.invalid", name: "Test" };

for (const [locale, approve, hold, width] of [
  ["fr", "Valider", "Mettre en attente", 1440],
  ["en", "Validate", "Put on hold", 360],
  ["tr", "Onayla", "Beklemeye al", 390],
] as const) {
  test("prospection locale · " + locale + " · comparaison et historique", async ({ page, baseURL }, testInfo) => {
    await page.setViewportSize({ width, height: 850 });
    await page.addInitScript(language => localStorage.setItem("mes.locale", language), locale);
    await page.context().addCookies([{
      name: CONSENT_COOKIE, url: baseURL!,
      value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
    }]);
    const writes: string[] = [];
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== baseURL) return route.abort();
      if (!url.pathname.startsWith("/trpc/")) return request.method() === "GET" ? route.continue() : route.abort();
      const batch = decodeURIComponent(url.pathname.slice(6)).split(",");
      if (request.method() !== "GET") writes.push(...batch);
      return route.fulfill({ json: batch.map(name => ({ result: { data: { json: name === "auth.me" ? admin : [] } } })) });
    });
    await page.goto("/admin/prospection-pieces-detachees");
    const board = page.locator('section[aria-labelledby="defense-parts-research-title"]');
    await expect(board).toBeVisible();
    if (locale !== "en") await expect(board).not.toContainText("Transfers Database");
    const target = board.locator("input").nth(0);
    const candidate = board.locator("input").nth(1);
    const accept = board.getByRole("button", { name: approve, exact: true });
    await expect(accept).toBeDisabled();
    await board.locator('a[href="#defense-parts-nsn-title"]').nth(1).click();
    await expect(board.locator("aside a")).toHaveAttribute("href", "https://eda.europa.eu/");
    await target.fill("0000-00-000-0123");
    await candidate.fill("0000000000124");
    await expect(accept).toBeDisabled();
    await board.getByRole("button", { name: hold, exact: true }).click();
    await expect(candidate).toHaveValue("");
    await candidate.fill("0000000000123");
    await expect(accept).toBeEnabled();
    await expect(board.locator("aside dd")).toHaveText(["0000-00-000-0123", "0000-00-000-0123"]);
    await expect.poll(() => board.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    if (process.env.SEMEL_CAPTURE_BOARD === "1") {
      await board.screenshot({ style: "header {visibility: hidden !important}", path: testInfo.outputPath("board-" + locale + ".png") });
    }
    await accept.click();
    await expect(accept).toBeDisabled();
    await page.reload();
    const history = board.locator('section[aria-labelledby="defense-parts-decision-title"] li');
    await expect(history).toHaveCount(2);
    await expect(history.last()).toContainText("0000-00-000-0124");
    await expect(history.last()).toContainText("0000-00-000-0123");
    expect(writes).toEqual([]);
  });
}

for (const [locale, guideShow, demoStart, width] of [
  ["fr", "Afficher le guide", "Essayer avec un exemple fictif", 1440],
  ["en", "Show the guide", "Try with a fictional example", 360],
] as const) {
  test("prospection prospects · " + locale + " · " + width + " px, guide et exemple fictif sans envoi", async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.addInitScript(language => localStorage.setItem("mes.locale", language), locale);
    await page.context().addCookies([{
      name: CONSENT_COOKIE, url: baseURL!,
      value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
    }]);
    const writes: string[] = [];
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== baseURL) return route.abort();
      if (!url.pathname.startsWith("/trpc/")) return request.method() === "GET" ? route.continue() : route.abort();
      const batch = decodeURIComponent(url.pathname.slice(6)).split(",");
      if (request.method() !== "GET") writes.push(...batch);
      return route.fulfill({ json: batch.map(name => ({ result: { data: { json: name === "auth.me" ? admin : [] } } })) });
    });
    await page.goto("/admin/prospection");
    const title = page.locator("#prospection-title");
    await expect(title).toBeVisible();
    await expect(title).toContainText(locale === "fr" ? "Prospection · prospects" : "Prospecting · prospects");
    const guide = page.getByRole("button", { name: guideShow, exact: true });
    await expect(guide).toBeVisible();
    await guide.click();
    await page.getByRole("button", { name: demoStart, exact: true }).click();
    await expect(page.locator("pre")).toContainText("demo.acheteur@exemple.invalid");
    await expect(page.locator("body")).not.toContainText("undefined");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
    expect(writes).toEqual([]);
  });
}
