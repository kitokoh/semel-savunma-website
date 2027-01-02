// Captures de la page Entreprise (`/kurumsal`) — bureau 1440 px et mobile 360 px.
// Lot EU. Aucune base, aucun compte : tRPC est intercepté, le navigateur ne
// sort pas du poste. Les captures vont dans `docs/eu-captures/`.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "docs", "eu-captures");
mkdirSync(out, { recursive: true });

const BASE = process.env.SEMEL_EU_BASE ?? "http://127.0.0.1:5194";
const trpcValue = (value) => ({ result: { data: { json: value, meta: { values: {} } } } });

const browser = await chromium.launch();
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
await ctx.addCookies([{ name: "semel_cookie_consent", url: BASE, value: encodeURIComponent(JSON.stringify({ version: 3, analytics: false, marketing: false, savedAt: Date.now() })) }]);

const page = await ctx.newPage();
await page.route("**/trpc/**", (route) => {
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

for (const [label, width, height] of [["bureau-1440", 1440, 900], ["mobile-360", 360, 780]]) {
  await page.setViewportSize({ width, height });
  await page.goto(`${BASE}/fr/kurumsal`);
  await page.waitForLoadState("networkidle");
  await page.locator("#bilgi").scrollIntoViewIfNeeded();
  await page.waitForFunction(
    () => [...document.querySelectorAll("#bilgi img")].every((img) => img.complete && img.naturalWidth > 0),
    undefined,
    { timeout: 20_000 },
  );
  // Retour en haut : la capture montre la page entière depuis la bannière.
  await page.evaluate(() => window.scrollTo(0, 0));
  // Les visuels de savoir-faire sont en chargement différé : on repasse la
  // section à l'écran jusqu'à ce que les quatre soient décodés, puis on
  // revient en haut pour la capture pleine page.
  for (const id of ["bilgi", "biz-kimiz"]) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
    await page.waitForFunction(
      (sel) => [...document.querySelectorAll(sel)].every((img) => img.complete && img.naturalWidth > 0),
      `#${id} img`,
      { timeout: 20_000 },
    ).catch(() => undefined);
    await page.waitForTimeout(300);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `${label}.png`), fullPage: true });
  console.log("capture", label, `${width}×${height}`);
}

await browser.close();
