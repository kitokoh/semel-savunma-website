import { expect, test } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";

const admin = { id: "00000000-0000-4000-8000-000000000186", role: "admin", email: "admin@example.invalid", name: "Test" };
const LONG_FR = "Filtre à huile haute pression pour véhicule blindé " + "avec désignation très longue ".repeat(5);
const product = {
  id: "11111111-1111-4111-8111-111111111186",
  code: "STK-1",
  nsn: "2530-01-412-7788",
  partNumber: "P-1",
  stockCode: "STK-1",
  category: "mecanique",
  platform: "M113",
  nameTr: "Filtre", nameFr: LONG_FR, nameEn: "Oil filter", nameAr: "فلتر زيت عالي الضغط لسيارة مدرعة ذات تسمية طويلة جدًا",
  nameRu: "Фильтр", nameUk: "Фільтр",
  specFr: "Filtre à huile 24 V.", specTr: null, specEn: null, specAr: null, specRu: null, specUk: null,
  imageKey: "/images/products/kkairis-nsn-2530-01-412-7788.jpg",
  previewImageKey: "/images/products/kkairis-nsn-2530-01-412-7788.jpg",
  minOrderQty: 5, sortOrder: 0, active: true,
};
const price = {
  id: "22222222-2222-4222-8222-222222222186", code: "STK-1", name: LONG_FR,
  minQty: 5, minOrderQty: 5, amount: "12.50", currency: "EUR", sampleAmount: "9.00",
  publicVisible: false, validFrom: "2026-01-01", validUntil: "2099-12-31", note: "Note interne",
};

for (const [name, locale, path, width] of [
  ["catalogue 1440 fr", "fr", "/admin/urunler", 1440],
  ["catalogue 360 en prix", "en", "/admin/prix", 360],
  ["catalogue 360 ar", "ar", "/admin/urunler", 360],
] as const) {
  test(name, async ({ page, baseURL }) => {
    test.setTimeout(90_000);
    page.setDefaultTimeout(20_000);
    await page.setViewportSize({ width, height: 850 });
    await page.addInitScript(language => localStorage.setItem("mes.locale", language), locale);
    await page.context().addCookies([{
      name: CONSENT_COOKIE, url: baseURL!,
      value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
    }]);
    const writes: string[] = [];
    const pageSizes: unknown[] = [];
    const data: Record<string, unknown> = {
      "auth.me": admin,
      "products.adminPaged": { items: [product], total: 1, page: 1, pageSize: 25 },
      "products.translationStats": { total: 1, tr: 1, fr: 1, en: 1, ar: 1, ru: 1, uk: 1, descriptions: { tr: 1, fr: 1, en: 1, ar: 1, ru: 1, uk: 1 } },
      "products.categories": [],
      "products.imageAudit": { items: [], total: 0, totalActive: 0, pageSize: 25, counts: {} },
      "products.seoAudit": { items: [], totalWithIssues: 0, pageSize: 25 },
      "adminInterfaceLabels.labels": { overrides: {} },
      "commercialPrices.list": [price],
      "commercialPrices.candidates": [],
      "priceSearch.search": [{ ...product, name: "Oil filter" }],
      "activity.list": [],
    };
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== baseURL) return route.abort();
      if (!url.pathname.startsWith("/trpc/")) return request.method() === "GET" ? route.continue() : route.abort();
      const batch = decodeURIComponent(url.pathname.slice(6)).split(",");
      if (request.method() !== "GET") writes.push(...batch);
      if (url.searchParams.has("input")) {
        try {
          const input = JSON.parse(url.searchParams.get("input") ?? "[]");
          for (const item of input) {
            const value = item?.json ?? item;
            if (value && typeof value === "object" && "pageSize" in value) pageSizes.push((value as { pageSize?: unknown }).pageSize);
          }
        } catch { /* entrée de test illisible : ignorée */ }
      }
      return route.fulfill({ json: batch.map(proc => ({ result: { data: { json: Object.prototype.hasOwnProperty.call(data, proc) ? data[proc] : [] } } })) });
    });

    await page.goto(path);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    await expect.poll(overflow, { timeout: 20_000 }).toBe(true);

    if (path === "/admin/urunler") {
      const heading = locale === "ar" ? "كتالوج المراجع" : "Catalogue de références";
      await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
      await expect(page.getByText(locale === "ar" ? "فلتر زيت" : LONG_FR, { exact: false })).toBeVisible();
      const more = locale === "ar" ? "خيارات إضافية" : "Plus d’options";
      const summary = page.getByText(more, { exact: true });
      await expect(summary).toBeVisible();
      const audit = page.getByRole("button", { name: locale === "ar" ? "تدقيق الصور" : "Audit des images" });
      await expect(audit).toBeHidden();
      await summary.click();
      await expect(audit).toBeVisible();
      if (locale === "ar") await expect(page.locator("body")).not.toContainText("Plus d’options");
    } else {
      const open = page.locator('button[aria-controls="price-editor-panel"]');
      await expect(open).toBeVisible();
      await expect(open).toHaveText("Add a price");
      await expect(open).toHaveAttribute("aria-expanded", "false");
      await expect(page.getByRole("combobox", { name: "Choose a product" })).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 3, name: "Price history" })).toBeVisible();
      await open.click();
      await expect(open).toHaveAttribute("aria-expanded", "true");
      await expect(open).toHaveText("Hide form");
      const combo = page.getByRole("combobox", { name: "Choose a product" });
      await combo.fill("2530014127788");
      const list = page.getByRole("listbox");
      await expect(list).toBeVisible();
      const option = list.getByRole("option").first();
      const id = await option.getAttribute("id");
      await expect(option).toContainText("STK-1");
      await combo.press("ArrowDown");
      await expect(combo).toHaveAttribute("aria-activedescendant", id!);
      await combo.press("Escape");
      await expect(list).toHaveCount(0);
      await expect(page.getByText("Min. quantity for this price (optional)")).toBeVisible();
      await expect(page.getByText("Private by default: the box stays unchecked.")).toBeVisible();
      await expect(page.locator('input[type="checkbox"]').first()).not.toBeChecked();
      await expect(page.locator("table")).toContainText("Note interne");
      await expect(page.locator("table")).toContainText("5");
    }

    for (const size of pageSizes) expect(Number(size)).toBeLessThanOrEqual(100);
    await expect.poll(overflow, { timeout: 20_000 }).toBe(true);
    expect(writes).toEqual([]);
  });
}
