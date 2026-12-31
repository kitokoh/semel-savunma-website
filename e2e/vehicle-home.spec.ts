import { expect, test } from "playwright/test";

for (const mode of ["classic", "interactive", "both", "stacked"]) {
  test(`Vehicle presentation: ${mode}`, async ({ page }) => {
    await page.setViewportSize({ width: mode === "both" ? 360 : 1280, height: 800 });
    await page.route("**/trpc/**", route => {
      const url = new URL(route.request().url());
      const names = decodeURIComponent(url.pathname.split("/trpc/")[1]!).split(",");
      const data = names.map(name => {
        const json = name === "cms.publicSettings"
          ? { "showcase.vehicles": JSON.stringify({ mode, featured: "m60", enabled: [] }) }
          : name === "products.paged" ? { items: [], total: 0 }
          : name === "auth.me" ? null : [];
        return { result: { data: { json } } };
      });
      return route.fulfill({ json: url.searchParams.has("batch") ? data : data[0] });
    });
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
