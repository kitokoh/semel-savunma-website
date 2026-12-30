// Recette navigateur du transfert de courrier (#180) : aucune requête ne sort
// de la machine, aucune donnée réelle, aucun envoi réel. Le serveur
// applicatif n'est pas joint : toutes les lectures tRPC sont servies par des
// doublures locales, et l'envoi est intercepté puis inspecté.
import { expect, test, type Page, type Route } from "playwright/test";
import { CONSENT_COOKIE, CONSENT_VERSION } from "../client/src/lib/cookieConsent";

const BASE = "http://127.0.0.1:5193";
const ADMIN = { id: "00000000-0000-4000-8000-000000000001", role: "admin", email: "admin@exemple.test", name: "Admin Test" };

const INFO_SIGNATURE = "Service Info\ninfo@exemple.test";
const CONTACT_SIGNATURE = "Service Contact\ncontact@exemple.test";

const LIST = [
  { id: "11111111-1111-4111-8111-111111111111", from: "client@exemple.test", to: ["info@semelsavunma.com.tr"],
    subject: "Demande de devis", created_at: "2026-01-05T09:00:00.000Z", last_event: "delivered" },
  { id: "22222222-2222-4222-8222-222222222222", from: "fournisseur@exemple.test", to: ["contact@semelsavunma.com.tr"],
    subject: "Catalogue pieces", created_at: "2026-01-05T08:00:00.000Z", last_event: "delivered" },
];

const BODY = "Bonjour,\n\nMerci pour votre devis.\nCordialement,\nCamille";

// Manifeste de pièces jointes du message d'origine, tel que le renvoie le pont.
const ATTACHMENTS = [
  { index: 0, name: "agenda.txt", size: 7, mime: "text/plain", sha256: "a".repeat(64) },
];

type Sent = { account: string; to: string; subject: string; body: string; attachments?: { name: string; content: string }[] };
type Request = { path: string; input: unknown };
type Read = { body: string; reply: string; messageId: string;
  attachments: { index: number; name: string; size: number; mime: string; sha256?: string }[];
  attachmentsLimited: boolean };

/** Bloque toute sortie réseau ; les lectures tRPC sont des doublures. */
async function offline(page: Page, sent: Sent[], requests: Request[], read: Read) {
  // Langue forcée en français : sans cela le navigateur de recette part en anglais.
  await page.addInitScript(() => { try { window.localStorage.setItem("mes.locale", "fr"); } catch {} });
  await page.context().addCookies([{
    name: CONSENT_COOKIE, url: BASE,
    value: encodeURIComponent(JSON.stringify({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: Date.now() })),
  }]);
  await page.route("**/*", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== BASE) return route.abort();
    if (request.method() !== "GET" && !url.pathname.startsWith("/trpc/")) return route.abort();
    if (!url.pathname.startsWith("/trpc/")) return route.continue();

    // httpBatchLink regroupe les lectures : chaque entrée porte son chemin.
    const entries = decodeURIComponent(url.pathname.slice(6)).split(",");
    // Les lectures groupées passent le lot en query ; les mutations en POST,
    // où le lot est le corps de la requête.
    const rawBatch = url.searchParams.get("input") ?? (request.method() === "POST" ? request.postData() : null);
    const parsed = rawBatch ? JSON.parse(rawBatch) as Record<string, { json?: unknown; meta?: { values?: string[] } }> : null;
    // SuperJSON marque les valeurs non-JSON : `["undefined"]` devient undefined.
    const revive = (raw: unknown, meta?: { values?: string[] }) => {
      if (raw && typeof raw === "object" && meta?.values?.length) {
        const copy = { ...(raw as Record<string, unknown>) };
        meta.values.forEach((kind, key) => { if (kind === "undefined") copy[key] = undefined; });
        return copy;
      }
      return raw;
    };
    const values = entries.map((entry, index) => {
      const path = entry.split("?")[0];
      const input = revive(parsed?.[String(index)]?.json, parsed?.[String(index)]?.meta);
      requests.push({ path, input });
      if (path === "auth.me") return ok(ADMIN);
      if (path === "mailbox.status") return ok({ local: true, configured: false, from: "expedition@exemple.test" });
      if (path === "mailbox.list") return ok({ data: LIST, has_more: false });
      if (path === "mailbox.read") return ok(read);
      if (path === "mailbox.signatureGet") {
        const account = (input as { account?: string } | undefined)?.account;
        return ok({ text: account === "contact" ? CONTACT_SIGNATURE : INFO_SIGNATURE, revision: "rev-" + account });
      }
      if (path === "mailbox.signatureSave") return ok({ ok: true });
      if (path === "mailbox.send") {
        // L'entrée arrive sérialisée : `{ json: {...}, meta: {...} }` une fois
        // SuperJSON appliqué, ou directement l'objet selon la forme du lot.
        sent.push((input ?? {}) as Sent);
        return ok({ queued: "queued" });
      }
      if (path === "mailbox.downloadAttachment") {
        // Contenu réel de la pièce reprise : « Réunion » en base64.
        return ok({ index: 0, name: "agenda.txt", mime: "text/plain", size: 7,
          base64: Buffer.from("Réunion").toString("base64") });
      }
      if (path.endsWith("Status") || path.endsWith("status")) return ok({ configured: false });
      return ok([]);
    });
    return route.fulfill({ json: values });
  });
}

function ok(json: unknown) {
  return { result: { data: { json } } };
}

async function openMailbox(page: Page) {
  await page.goto(`${BASE}/admin/communication`, { waitUntil: "domcontentloaded" });
  // La langue suit celle du navigateur : la recette fixe le français.
  await expect(page.getByRole("combobox", { name: "Messagerie" }).first()).toBeVisible({ timeout: 20000 });
}

test("transfert : en-tête d'origine, signature du compte et pièce jointe reprise", async ({ page }) => {
  const sent: Sent[] = [];
  const requests: Request[] = [];
  const read: Read = { body: BODY, reply: "client@exemple.test", messageId: "<client-0001@exemple.test>",
    attachments: ATTACHMENTS, attachmentsLimited: false };
  await offline(page, sent, requests, read);
  await openMailbox(page);

  // Ouvre le message du fournisseur, puis demande un transfert.
  await page.getByRole("button", { name: /Catalogue pieces/ }).first().click();
  await page.getByRole("button", { name: "Transférer" }).first().click();

  // L'en-tête d'origine est repris en texte, le destinataire reste vide.
  const body = page.getByRole("textbox", { name: "Message" });
  await expect(body).toHaveValue(/---------- Message transféré ----------/);
  await expect(body).toHaveValue(/De : fournisseur@exemple\.test/);
  await expect(body).toHaveValue(/Objet : Catalogue pieces/);
  await expect(body).toHaveValue(/Merci pour votre devis\./);

  // La pièce vérifiée est proposée, puis reprise.
  const section = page.getByRole("region", { name: "Pièces jointes reprises du message d’origine" });
  await expect(section).toBeVisible();
  await expect(section).toContainText("agenda.txt");
  await section.getByRole("button", { name: "Joindre au transfert" }).click();
  await expect(section).toContainText("Sélection", { timeout: 10000 });

  // Le destinataire est saisi et l'envoi part avec la pièce reprise.
  await page.getByLabel("Destinataire").fill("destinataire@exemple.test");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect.poll(() => sent.length, { timeout: 10000 }).toBe(1);
  const draft = sent[0];
  expect(draft.to).toBe("destinataire@exemple.test");
  expect(draft.subject).toBe("Fwd: Catalogue pieces");
  expect(draft.body).toContain("---------- Message transféré ----------");
  expect(draft.body).toContain("De : fournisseur@exemple.test");
  expect(draft.body).toContain("Merci pour votre devis.");
  expect(draft.body).toContain(INFO_SIGNATURE);
  expect(draft.attachments?.map(file => file.name)).toEqual(["agenda.txt"]);
});

test("transfert : une pièce sans empreinte est nommée et bloque l'envoi", async ({ page }) => {
  const sent: Sent[] = [];
  const requests: Request[] = [];
  // Le pont ne peut pas vérifier la pièce : elle est nommée, pas abandonnée.
  const read: Read = { body: BODY, reply: "client@exemple.test", messageId: "<client-0001@exemple.test>",
    attachments: [{ index: 0, name: "agenda.txt", size: 7, mime: "text/plain" }], attachmentsLimited: false };
  await offline(page, sent, requests, read);
  await openMailbox(page);

  await page.getByRole("button", { name: /Catalogue pieces/ }).first().click();
  await page.getByRole("button", { name: "Transférer" }).first().click();

  const section = page.getByRole("region", { name: "Pièces jointes reprises du message d’origine" });
  await expect(section).toContainText("indisponibles");
  await expect(section).toContainText("agenda.txt");
  await page.getByLabel("Destinataire").fill("destinataire@exemple.test");
  await expect(page.getByRole("button", { name: "Envoyer" })).toBeDisabled();

  // Renoncer au transfert abandonne le brouillon : rien n'est parti.
  await page.getByRole("button", { name: "Renoncer au transfert" }).click();
  await expect.poll(() => sent.length).toBe(0);
});
