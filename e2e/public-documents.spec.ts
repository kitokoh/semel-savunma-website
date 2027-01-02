import { expect, test, type Page } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";

const base = "http://127.0.0.1:" + (process.env.SEMEL_E2E_PORT ?? "5193");
const token = "a".repeat(64);
type Kind = "offer" | "proforma";
const path = (kind: Kind, lang = "fr", id = token) => `/${lang}/${kind === "offer" ? "offre" : "proforma"}/${id}`;

async function mock(page: Page, kind: Kind, locale: string, start: "OK" | "NOT_FOUND" | "INTERNAL_SERVER_ERROR" = "OK") {
  const ops = { reads: 0, writes: 0, result: start, lost: false, committed: false };
  await page.context().addCookies([{ name: CONSENT_COOKIE, url: base, value: encodeURIComponent(JSON.stringify({
    version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now(),
  })) }]);
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base) return route.abort();
    if (url.pathname.startsWith("/trpc/")) {
      if (request.method() === "POST") {
        if (url.pathname !== "/trpc/customerOrders." + (kind === "offer" ? "accept" : "signProforma")) return route.abort();
        ops.writes++;
        ops.committed = true;
        if (ops.lost) return route.abort();
        await new Promise(resolve => setTimeout(resolve, 120));
        return route.fulfill({ json: [{ result: { data: { json: { ok: true, already: false } } } }] });
      }
      const json = url.pathname.slice(6).split(",").map(key => {
        if (key !== "customerOrders.byToken") return { result: { data: { json: key === "auth.me" ? null : [] } } };
        ops.reads++;
        if (ops.result !== "OK") return { error: { json: { code: -32603, message: "Unavailable", data: {
          path: key, code: ops.result, httpStatus: ops.result === "NOT_FOUND" ? 404 : 500,
        } } } };
        const other = url.searchParams.get("input")?.includes("b".repeat(64));
        const decided = !other && ops.committed ? "2026-12-28T10:00:00Z" : null;
        return { result: { data: { json: {
          documentId: other ? "second" : "first", kind, number: other ? "TEST002" : "TEST001",
          acceptedAt: kind === "offer" ? decided : null, signedAt: kind === "proforma" ? decided : null,
          amount: "12.50", currency: "EUR", validUntil: "2099-08-12", order: {
            reference: "TEST-REFERENCE", locale, currency: "EUR",
            items: [{ productCode: "DEMO-1", productName: "Test product", quantity: 2, unitPrice: "6.25" }],
          },
        } } } };
      });
      return route.fulfill({ json });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    if (request.method() !== "GET") return route.abort();
    return route.continue();
  });
  return ops;
}

for (const kind of ["offer", "proforma"] as const) {
  test(kind + " expired or unknown links disclose no details", async ({ page }) => {
    await mock(page, kind, "fr", "NOT_FOUND");
    await page.goto(path(kind));
    await expect(page.locator("main [role=alert]")).toContainText("Lien invalide");
    await expect(page.locator("main table, main button, main input")).toHaveCount(0);
  });

  test(kind + " temporary failure can be retried and double submit is safe", async ({ page }) => {
    const ops = await mock(page, kind, "fr", "INTERNAL_SERVER_ERROR");
    await page.goto(path(kind));
    await expect(page.locator("main [role=alert]")).toContainText("connexion");
    ops.result = "OK";
    await page.getByRole("button", { name: "Réessayer" }).click();
    await page.locator("main input:not([type=file])").fill("Demo");
    await page.locator("main form").evaluate((form: HTMLFormElement) => { form.requestSubmit(); form.requestSubmit(); });
    await expect(page.locator("main .border-emerald-400\\/30")).toBeVisible();
    expect(ops.writes).toBe(1);
  });

  test(kind + " a lost response is recovered without a second decision", async ({ page }) => {
    const ops = await mock(page, kind, "fr");
    ops.lost = true;
    await page.goto(path(kind));
    await page.locator("main input:not([type=file])").fill("Demo");
    await page.locator("main button[type=submit]").click();
    await expect(page.locator("main")).toContainText("déjà");
    expect(ops.writes).toBe(1);
    expect(ops.reads).toBeGreaterThan(1);
  });

  test(kind + " a delayed decision cannot confirm a different document", async ({ page }) => {
    const ops = await mock(page, kind, "fr");
    await page.goto(path(kind));
    await page.locator("main input:not([type=file])").fill("Demo");
    await page.locator("main button[type=submit]").click();
    await expect.poll(() => ops.writes).toBe(1);
    await page.evaluate(url => history.pushState({}, "", url), path(kind, "fr", "b".repeat(64)));
    await expect(page.locator("main")).toContainText("TEST002");
    await expect(page.locator("main input:not([type=file])")).toHaveValue("");
    await expect(page.locator("main")).not.toContainText("TEST001");
  });

  for (const lang of ["tr", "fr", "en", "ar", "ru", "uk"]) {
    test(kind + " on mobile in " + lang, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 720 });
      await mock(page, kind, lang);
      await page.goto(path(kind, lang));
      await expect(page.locator("main[lang=" + lang + "]")).toContainText("DEMO-1");
      await expect(page.locator("main")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
      await expect(page.locator("main button[type=submit]")).toBeDisabled();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    });
  }
}

// The commercial flow uses its own API. Exercise it separately from the legacy
// offer and signature screens, keeping all reads and writes inside this test.
const commercial = (locale = "fr", id = token) => `/${locale}/offre-commerciale/${id}`;

async function commercialFixture(page: Page) {
  const state = {
    start: "OK", reads: 0, actions: [] as string[], lost: false, wait: false,
    revision: false, statuses: new Map<string, string>(),
  };
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.context().addCookies([{ name: CONSENT_COOKIE, url: base, value: encodeURIComponent(JSON.stringify({
    version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now(),
  })) }]);
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== base) return route.abort();
    if (url.pathname.startsWith("/trpc/")) {
      if (request.method() === "POST") {
        const action = url.pathname.split(".").pop()!;
        if (!["accept", "decline", "requestRevision", "decideLine"].includes(action)) return route.abort();
        const input = request.postDataJSON()[0].json;
        state.actions.push(action);
        if (action === "accept" || action === "decline") {
          state.statuses.set(input.token, action === "accept" ? "accepted" : "declined");
        }
        if (action === "requestRevision") state.revision = true;
        if (state.wait) await gate;
        if (state.lost) return route.abort();
        return route.fulfill({ json: [{ result: { data: { json: { ok: true } } } }] });
      }
      const json = url.pathname.slice(6).split(",").map(key => {
        if (key !== "commercialFlow.byToken") return { result: { data: { json: key === "auth.me" ? null : [] } } };
        state.reads++;
        if (state.start !== "OK") return { error: { json: { code: -32603, message: "PRIVATE_TEST_ERROR", data: {
          path: key, code: state.start, httpStatus: state.start === "NOT_FOUND" ? 404 : 500,
        } } } };
        const other = url.searchParams.get("input")?.includes("b".repeat(64));
        const id = other ? "b".repeat(64) : token;
        return { result: { data: { json: {
          offer: { id: other ? "second" : "first", revision: other ? 2 : 1, number: other ? "V2TEST" : "V1TEST",
            status: state.statuses.get(id) ?? "published", currency: "EUR", requestCustomerMark: true, total: "14.00" },
          dossier: { reference: "DEMO", status: state.revision ? "revision_requested" : "quoted" },
          lines: [{ id: "line", productCode: "DEMO-1", productName: "Test", quantity: 2, unitPrice: "7.00",
            lineTotal: "14.00", decision: "pending" }],
        } } } };
      });
      return route.fulfill({ json });
    }
    if (url.pathname.startsWith("/api/")) return route.fulfill({ json: {} });
    return request.method() === "GET" ? route.continue() : route.abort();
  });
  return { state, release };
}

test("commercial document rejects an unknown link and retries a temporary failure", async ({ page }) => {
  const { state } = await commercialFixture(page);
  state.start = "NOT_FOUND";
  await page.goto(commercial());
  await expect(page.locator("main [role=alert]")).toContainText("invalide");
  await expect(page.locator("main form")).toHaveCount(0);
  state.start = "INTERNAL_SERVER_ERROR";
  await page.goto(commercial("fr", "b".repeat(64)));
  await expect(page.locator("main")).not.toContainText("PRIVATE_TEST_ERROR");
  await expect(page.locator("main button")).toContainText("Réessayer");
  state.start = "OK";
  await page.locator("main button").click();
  await expect(page.locator("main")).toContainText("V2TEST");
  expect(state.actions).toHaveLength(0);
});

test("commercial offer recovers a lost acknowledgement and submits only once", async ({ page }) => {
  const { state } = await commercialFixture(page);
  state.lost = true;
  await page.goto(commercial());
  await page.locator("main form input:not([type=file])").first().fill("Demo");
  await page.locator("main form").evaluate((form: HTMLFormElement) => { form.requestSubmit(); form.requestSubmit(); });
  await expect(page.locator("main .border-emerald-400\\/30")).toBeVisible();
  expect(state.actions).toEqual(["accept"]);
  expect(state.reads).toBeGreaterThan(1);
});

test("commercial offer isolates a delayed decision and signer from a new link", async ({ page }) => {
  const { state, release } = await commercialFixture(page);
  state.wait = true;
  await page.goto(commercial());
  const name = page.locator("main form input:not([type=file])").first();
  await name.fill("Demo");
  await page.locator("main button[type=submit]").click();
  await expect.poll(() => state.actions.length).toBe(1);
  await page.evaluate(url => history.pushState({}, "", url), commercial("fr", "b".repeat(64)));
  await expect(page.locator("main")).toContainText("V2TEST");
  const complete = page.waitForResponse(r => r.url().includes("/trpc/commercialFlow.accept"));
  release();
  await complete;
  await expect(name).toHaveValue("");
  await expect(page.locator("main button[type=submit]")).toBeDisabled();
  await expect(page.locator("main")).not.toContainText("V1TEST");
  expect(state.actions).toEqual(["accept"]);
});

test("commercial revision requests stay decided after a lost response and reload", async ({ page }) => {
  const { state } = await commercialFixture(page);
  state.lost = true;
  await page.goto(commercial());
  await page.locator("main button[type=button]").last().click();
  await page.locator("main textarea").fill("Revise");
  await page.locator("main button[type=submit]").click();
  await expect(page.locator("main .border-emerald-400\\/30")).toBeVisible();
  await page.reload();
  await expect(page.locator("main")).toContainText("V1TEST");
  await expect(page.locator("main form")).toHaveCount(0);
  expect(state.actions).toEqual(["requestRevision"]);
});

for (const lang of ["fr", "en", "ar", "uk", "tr", "ru"]) {
  test("commercial offer at 360px in " + lang, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 720 });
    await commercialFixture(page);
    await page.goto(commercial(lang));
    await expect(page.locator("main[lang=" + lang + "]")).toContainText("DEMO-1");
    await expect(page.locator("main")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
}
