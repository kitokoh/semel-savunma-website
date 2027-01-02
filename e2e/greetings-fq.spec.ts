// Recette navigateur du panneau « Campagne de vœux » (#180 · FQ).
//
// Chemin vérifié : /fr/admin/communication?tab=workflow&panel=greetings
// (onglet « Suivi communication », panneau « Campagne de vœux »).
//
// Le site compilé (`dist/public`) est servi par `vite preview` sur un port
// local isolé. Un intercepteur local bloque TOUTE sortie réseau : toute
// requête hors de l'origine locale est abandonnée, et les appels tRPC sont
// simulés par les doublures de ce fichier. Aucune base, aucun compte réel,
// aucune adresse réelle : uniquement des valeurs fictives en `@example.test`.
//
// Ce fichier n'est pas dans `testMatch` de `e2e/playwright.config.ts` : la
// configuration commune n'est pas modifiée par le lot. Lancement explicite :
//   cd e2e && npx playwright test greetings-fq.spec.ts --config playwright.fq.config.ts
import { expect, test, type Page, type Route } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";

const PORT = process.env.SEMEL_FQ_PORT ?? "5197";
const BASE = `http://127.0.0.1:${PORT}`;
const PATH = "/fr/admin/communication?tab=workflow&panel=greetings";

/** Compte de recette fictif : jamais un identifiant réel. */
const ADMIN = { id: "00000000-0000-4000-8000-000000000001", role: "admin", email: "admin@example.test", name: "Admin Recette" };

/** Six langues servies, dans l'ordre du composant. */
const LOCALES = ["fr", "tr", "en", "ar", "ru", "uk"] as const;
type Locale = (typeof LOCALES)[number];

/** Sujets par défaut, tels que le composant les affiche avant toute saisie. */
const DEFAULT_SUBJECTS: Record<Locale, string> = {
  fr: "Bonne année — Semel Savunma",
  tr: "Mutlu yıllar — Semel Savunma",
  en: "Happy New Year — Semel Savunma",
  ar: "عام سعيد — Semel Savunma",
  ru: "С Новым годом — Semel Savunma",
  uk: "З Новим роком — Semel Savunma",
};

/** Réponse simulée de `greetings.overview` : compteurs et une exclusion fictive. */
const OVERVIEW = {
  campaignId: "voeux-2027",
  eligible: 2,
  excluded: [{ email: "exclu@example.test", reason: "noConsent", source: "newsletter" }],
  deduplicated: 3,
  duplicates: 1,
  confirmationPhrase: "Je confirme l’envoi de la campagne voeux-2027 à 2 destinataires",
  canManage: true,
};

/** Enveloppe SuperJSON d'une réponse tRPC v11 (httpBatchLink). */
function ok(value: unknown) {
  return { result: { data: { json: value, meta: { values: {} } } } };
}

type Calls = { path: string; input: unknown }[];

/**
 * Intercepteur local : rien ne sort de la machine.
 * - toute URL hors origine locale est abandonnée (aucune police, aucun script, aucun appel tiers) ;
 * - toute méthode autre que GET est abandonnée hors `/trpc/` ;
 * - les lectures tRPC sont des doublures ; les mutations sont enregistrées et simulées,
 *   jamais transmises.
 */
async function offline(page: Page, calls: Calls, blocked: string[]) {
  // Langue forcée en français : sans cela le navigateur de recette part en anglais.
  await page.addInitScript(() => { try { window.localStorage.setItem("mes.locale", "fr"); } catch {} });
  await page.context().addCookies([{
    name: CONSENT_COOKIE, url: BASE,
    value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
  }]);
  await page.route("**/*", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== BASE) { blocked.push(url.href); return route.abort(); }
    if (!url.pathname.startsWith("/trpc/")) {
      if (request.method() !== "GET") { blocked.push(url.pathname); return route.abort(); }
      return route.continue();
    }
    // httpBatchLink regroupe les appels : chaque entrée porte son chemin.
    const entries = decodeURIComponent(url.pathname.slice(6)).split(",");
    const payload = request.method() === "POST"
      ? request.postDataJSON()
      : JSON.parse(url.searchParams.get("input") ?? "null");
    const values = entries.map((entry, index) => {
      const path = entry.split("?")[0];
      const envelope = url.searchParams.has("batch") ? payload?.[index] : payload;
      const input = envelope?.json ?? envelope;
      calls.push({ path, input });
      if (path === "auth.me") return ok(ADMIN);
      if (path === "cms.publicContent") return ok([]);
      if (path === "cms.publicSettings") return ok({});
      if (path === "greetings.overview") return ok(OVERVIEW);
      if (path === "greetings.readDraft") return ok(null);
      if (path === "communication.overview") {
        return ok({ canManage: true, plans: [], history: [], sends: [], schedulerAvailable: false, schedulerEnabled: false });
      }
      if (path === "adminInterfaceLabels.labels") return ok({ overrides: {} });
      if (path === "greetings.storeDraft") {
        return ok({ campaignId: "voeux-2027", sender: input?.sender, messages: input?.messages, updatedAt: "2027-01-02T10:00:00.000Z" });
      }
      if (path === "greetings.testCapture") return ok({ status: "sent", sent: 1, failed: 0 });
      return ok([]);
    });
    return route.fulfill({ json: values });
  });
}

/** Ouvre le panneau des vœux et attend que le composant soit monté. */
async function openGreetings(page: Page, calls: Calls, blocked: string[]) {
  await offline(page, calls, blocked);
  await page.goto(`${BASE}${PATH}`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Campagne de vœux", exact: true })).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("tab")).toHaveCount(6);
}

/** Le conteneur d'aperçu : article portant `dir` et `lang` du message affiché. */
function preview(page: Page) {
  return page.locator("article");
}

test.describe("Vœux · panneau Communication", () => {
  test("six langues : onglets, sujets et direction, aucune sortie réseau", async ({ page }) => {
    const calls: Calls = [];
    const blocked: string[] = [];
    await page.setViewportSize({ width: 1440, height: 900 });
    await openGreetings(page, calls, blocked);

    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveText(LOCALES.map((locale) => locale.toUpperCase()));

    for (const locale of LOCALES) {
      await page.getByRole("tab", { name: locale.toUpperCase(), exact: true }).click();
      await expect(page.getByRole("tab", { name: locale.toUpperCase(), exact: true })).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("heading", { name: `Aperçu · ${locale.toUpperCase()}` })).toBeVisible();
      const article = preview(page);
      // Le sens du message suit la langue : rtl pour l'arabe, ltr pour les cinq autres.
      await expect(article).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(article).toHaveAttribute("lang", locale);
      // Le sujet par défaut de la langue est bien celui de l'onglet choisi.
      await expect(article.locator("p").first()).toHaveText(DEFAULT_SUBJECTS[locale]);
    }

    // Les lectures attendues ont été servies localement ; rien n'est sorti du poste.
    expect(calls.filter((call) => call.path === "greetings.overview")).toHaveLength(1);
    expect(calls.filter((call) => call.path === "greetings.readDraft")).toHaveLength(1);
    expect(blocked.every((href) => !href.startsWith("/trpc/"))).toBe(true);
    // Aucune mutation n'a été déclenchée par la seule consultation.
    expect(calls.filter((call) => call.path === "greetings.storeDraft" || call.path === "greetings.testCapture")).toEqual([]);
    // Le seul appel tiers éventuel (feuille de polices) est bloqué, jamais servi.
    expect(blocked.every((href) => href.startsWith("https://") || href.startsWith("http://") ? new URL(href).origin !== BASE : true)).toBe(true);
  });

  test("arabe : sens droite-à-gauche de la saisie et de l'aperçu", async ({ page }) => {
    const calls: Calls = [];
    const blocked: string[] = [];
    await openGreetings(page, calls, blocked);

    // En français d'abord : la saisie et l'aperçu sont ltr.
    await expect(page.getByLabel(/^Objet · FR/)).toHaveAttribute("dir", "ltr");
    await expect(page.getByLabel(/^Contenu · FR/)).toHaveAttribute("dir", "ltr");
    await expect(preview(page)).toHaveAttribute("dir", "ltr");

    await page.getByRole("tab", { name: "AR", exact: true }).click();
    const subject = page.getByLabel(/^Objet · AR/);
    const body = page.getByLabel(/^Contenu · AR/);
    await expect(subject).toHaveAttribute("dir", "rtl");
    await expect(body).toHaveAttribute("dir", "rtl");
    await expect(preview(page)).toHaveAttribute("dir", "rtl");
    await expect(preview(page)).toHaveAttribute("lang", "ar");

    // Une saisie arabe fictive reste affichée telle quelle dans l'aperçu.
    const arabic = "تهنئة تجريبية للسنة الجديدة";
    await subject.fill(arabic);
    await expect(preview(page).locator("p").first()).toHaveText(arabic);
    await expect(preview(page)).toHaveAttribute("dir", "rtl");

    // Le retour à une autre langue remet la saisie et l'aperçu en ltr.
    await page.getByRole("tab", { name: "EN", exact: true }).click();
    await expect(page.getByLabel(/^Objet · EN/)).toHaveAttribute("dir", "ltr");
    await expect(preview(page)).toHaveAttribute("dir", "ltr");
  });

  test("texte collé avec retours à la ligne : conservé dans l'aperçu", async ({ page }) => {
    const calls: Calls = [];
    const blocked: string[] = [];
    await openGreetings(page, calls, blocked);

    const body = page.getByLabel(/^Contenu · FR/);
    // Texte collé depuis un presse-papiers : lignes simples et paragraphe séparé.
    const pasted = "Première ligne\nDeuxième ligne\n\nTroisième paragraphe";
    await body.fill("");
    await body.focus();
    // Le collage est joué par le clavier réel : le presse-papiers porte le texte,
    // puis Ctrl+V sur la zone active. Rien n'est injecté par programme.
    await page.evaluate((text) => navigator.clipboard.writeText(text), pasted);
    await page.keyboard.press("Control+V");

    // La zone de saisie garde les retours à la ligne tels quels…
    await expect(body).toHaveValue(pasted);
    // … et l'aperçu les rend : le conteneur est en `white-space: pre-wrap`,
    // donc les sauts saisis restent des sauts visibles.
    const shown = preview(page).locator("div").first();
    await expect(shown).toHaveText(pasted);
    await expect(shown).toHaveCSS("white-space", "pre-wrap");
    const rendered = await shown.evaluate((node) => (node as HTMLElement).innerText);
    expect(rendered.split("\n").filter((line) => line.trim() !== "")).toHaveLength(3);
  });

  test("balises rendues littéralement : aucun HTML interprété", async ({ page }) => {
    const calls: Calls = [];
    const blocked: string[] = [];
    await openGreetings(page, calls, blocked);

    const subject = page.getByLabel(/^Objet · FR/);
    const body = page.getByLabel(/^Contenu · FR/);
    const tags = '<b>gras</b> <script>alert(1)</script> & <img src=x onerror=alert(1)>';
    await subject.fill('<i>Objet</i>');
    await body.fill(tags);

    const article = preview(page);
    // Le texte affiché contient les balises telles quelles.
    await expect(article.locator("p").first()).toHaveText("<i>Objet</i>");
    await expect(article.locator("div").first()).toHaveText(tags);
    // Aucun élément interprété, aucun gestionnaire d'événement exécuté.
    await expect(article.locator("b")).toHaveCount(0);
    await expect(article.locator("i")).toHaveCount(0);
    await expect(article.locator("img")).toHaveCount(0);
    await expect(article.locator("script")).toHaveCount(0);
    const html = await article.locator("div").first().innerHTML();
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp;");
  });

  test("brouillon : la sauvegarde reste locale et ne déclenche aucun envoi", async ({ page }) => {
    const calls: Calls = [];
    const blocked: string[] = [];
    await openGreetings(page, calls, blocked);

    await page.getByLabel(/^Contenu · FR/).fill("Texte fictif\nsur deux lignes");
    await page.getByRole("button", { name: "Brouillon", exact: true }).click();

    // La mutation est bien interceptée localement et simulée.
    await expect(page.getByText("Brouillon enregistré. Aucun message n’a été envoyé.")).toBeVisible();
    const stored = calls.filter((call) => call.path === "greetings.storeDraft");
    expect(stored).toHaveLength(1);
    expect((stored[0].input as { campaignId: string }).campaignId).toBe("voeux-2027");
    // Le test de capture n'est jamais appelé par la sauvegarde du brouillon.
    expect(calls.filter((call) => call.path === "greetings.testCapture")).toEqual([]);
  });

  test("cas bloqué · envoi réel : la sortie est abandonnée par l'intercepteur", async ({ page }) => {
    const calls: Calls = [];
    const blocked: string[] = [];
    await openGreetings(page, calls, blocked);

    // Toute requête non simulée vers l'extérieur est abandonnée par l'intercepteur :
    // on le vérifie sans jamais exposer de bouton d'envoi réel. La requête
    // n'atteint aucun serveur : le navigateur la refuse avant de la poser.
    const before = blocked.length;
    const external = await page.evaluate(async () => {
      try {
        await fetch("https://mail.example.test/send", { method: "POST" });
        return "sortie-autorisee";
      } catch {
        return "sortie-bloquee";
      }
    });
    expect(external).toBe("sortie-bloquee");
    expect(blocked.length).toBeGreaterThan(before);
    expect(blocked.every((href) => !href.startsWith("/trpc/"))).toBe(true);
  });
});
