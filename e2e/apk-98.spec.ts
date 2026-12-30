// Reprise du lot C. Le site compilé fournit les routes et toutes les ressources.
import { expect, test } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";
import { DICTIONARIES, LOCALES } from "../client/src/i18n/dictionary";

const base = "http://127.0.0.1:" + (process.env.SEMEL_E2E_PORT ?? "5193");
const apk = "/api/mobile/client/latest.apk";
const admin = "/api/admin/mobile/";
const errors = {
  tr: ["Uygulamayı indirmek için yeniden oturum açın.", "Bu hesapla indirme yapılamıyor."],
  fr: ["Reconnectez-vous pour télécharger l’application.", "Ce compte n’a pas accès au téléchargement."],
  en: ["Sign in again to download the app.", "This account cannot download the app."],
  ar: ["سجّل الدخول مجددًا لتنزيل التطبيق.", "لا يملك هذا الحساب إذن التنزيل."],
  ru: ["Войдите снова, чтобы скачать приложение.", "Этому аккаунту загрузка недоступна."],
  uk: ["Увійдіть знову, щоб завантажити застосунок.", "Завантаження недоступне для цього облікового запису."],
};

for (const width of [360, 1440]) for (const locale of LOCALES) {
  test(`APK · ${locale} · ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 840 });
    await page.context().addCookies([{
      name: CONSENT_COOKIE, url: base,
      value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
    }]);
    let role = "visitor";
    let scenario = "ready";
    const faults: string[] = [];
    const client = page.locator(`a[href="${apk}"]`);
    const staff = page.locator(`a[href^="${admin}"]`);
    const dict = DICTIONARIES[locale];
    page.on("pageerror", e => faults.push(e.message));
    page.on("response", r => {
      const path = new URL(r.url()).pathname;
      if (r.status() >= 400 && !(path === apk && String(r.status()) === scenario)) faults.push(r.status() + " " + path);
    });
    await page.route("**/*", route => {
      const { pathname, origin } = new URL(route.request().url());
      if (origin !== base) return route.abort();
      if (pathname === apk && route.request().method() === "HEAD") {
        return route.fulfill({
          status: /^\d+$/.test(scenario) ? Number(scenario) : 200,
          headers: {
            "content-type": scenario === "html" ? "text/html" : "application/vnd.android.package-archive",
            "content-length": scenario === "empty" ? "0" : "1250000",
          },
        });
      }
      if (route.request().method() !== "GET") return route.abort();
      if (pathname.startsWith("/trpc/")) {
        return route.fulfill({ json: pathname.slice(6).split(",").map(name => {
          const json = name === "auth.me" ? (role === "visitor" ? null : {
            id: "11111111-1111-4111-8111-111111111111", role, name: "Compte test", email: "test@example.invalid",
          }) : name === "quotes.deliveryStatus" ? { configured: false, enabled: false }
            : name === "admin.orders" ? { items: [], total: 0 }
            : name.startsWith("admin.") || name.startsWith("adminInterfaceLabels.") ? null : [];
          return { result: { data: { json } } };
        }) });
      }
      if (pathname.startsWith("/api/")) return route.fulfill({ json: { providers: [] } });
      return route.continue();
    });
    const check = async (label: string) => {
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await expect(page.getByText("Something went wrong", { exact: true })).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      if (locale === "fr") await page.screenshot({ path: testInfo.outputPath(label + ".png"), fullPage: true });
      expect(faults).toEqual([]);
    };
    const go = async () => page.goto(base + "/" + locale + "/hesabim/mobil");
    await go();
    await expect(page).toHaveURL(/\/login(\?|$)/);
    await expect(client.or(staff)).toHaveCount(0);
    await check("visitor");

    role = "user";
    for (const [state, expected] of [
      ["ready", dict["acc.mobileReady"]], ["401", errors[locale][0]], ["403", errors[locale][1]],
      ["404", dict["acc.mobileMissing"]], ["empty", dict["adm.error"]], ["html", dict["adm.error"]],
    ]) {
      scenario = state;
      await go();
      await expect(page.getByText(expected, { exact: false }).first()).toBeVisible();
      await expect(staff).toHaveCount(0);
      await expect(client).toHaveCount(state === "ready" ? 1 : 0);
      if (state === "ready") {
        await expect(client).toBeVisible();
        await expect(client).toHaveAttribute("download", "semel-client.apk");
        await client.focus();
        await expect(client).toBeFocused();
      }
      await check(state);
      if (state === "ready") {
        const preferences = page.locator("main footer button");
        await expect(preferences).toBeVisible();
        expect(await preferences.evaluate(button => getComputedStyle(button).position)).not.toBe("fixed");
        await preferences.click();
        await expect(page.locator('input[type="checkbox"]').first()).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(preferences).toBeFocused();
      }
    }

    role = "admin";
    await page.goto(base + "/" + locale + "/admin");
    await expect(staff).toHaveCount(2);
    await expect(staff.filter({ hasText: dict["adm.mobileAppDownload"] })).toHaveAttribute("href", admin + "latest.apk");
    await expect(staff.filter({ hasText: dict["acc.mobileDownload"] })).toHaveAttribute("href", admin + "client/latest.apk");
    await check("admin");
  });
}
