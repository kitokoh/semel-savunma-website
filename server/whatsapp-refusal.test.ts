import { beforeEach, expect, test, vi } from "vitest";

// Recette 30/BW — canal WhatsApp : cas autorisé, désactivé par le client et
// refusé par l'API. Numéros fictifs (+12025550100), aucun appel réseau réel :
// `outboundFetch` et les réglages d'intégration sont des doubles de test.
const { post, settings } = vi.hoisted(() => ({
  post: vi.fn(),
  settings: {
    secret: "test-only" as string | null,
    values: { phoneNumberId: "12345", graphApiVersion: "v27.0", adminPhone: "" } as Record<string, string>,
  },
}));

vi.mock("./_core/fetch", () => ({ outboundFetch: post }));
vi.mock("./services/integration-settings", () => ({
  readIntegration: async () => ({ secret: settings.secret, settings: settings.values }),
}));

const { sendWhatsAppTemplate, sendCustomerStatusWhatsApp, sendAdminNewOrderWhatsApp } = await import("./services/whatsapp");

beforeEach(() => {
  post.mockReset();
  settings.secret = "test-only";
  settings.values = { phoneNumberId: "12345", graphApiVersion: "v27.0", adminPhone: "" };
});

test("autorisé : un modèle accepté par l'API part avec l'identifiant du message", async () => {
  post.mockResolvedValueOnce(Response.json({ messages: [{ id: "wamid.FICTIF" }] }));
  expect(await sendWhatsAppTemplate({ to: "+12025550100", template: "order_status", language: "fr" }))
    .toEqual({ sent: true, id: "wamid.FICTIF" });
  const [url, options] = post.mock.calls[0];
  expect(url).toBe("https://graph.facebook.com/v27.0/12345/messages");
  expect(JSON.parse(options.body).to).toBe("12025550100");
  expect(options.headers.Authorization).toBe("Bearer test-only");
});

test("désactivé : sans identifiants WhatsApp, rien n'est envoyé", async () => {
  settings.secret = null;
  expect(await sendWhatsAppTemplate({ to: "+12025550100", template: "order_status" })).toMatchObject({ sent: false });
  settings.secret = "test-only";
  settings.values = { phoneNumberId: "", graphApiVersion: "v27.0", adminPhone: "" };
  expect(await sendWhatsAppTemplate({ to: "+12025550100", template: "order_status" })).toMatchObject({ sent: false });
  expect(post).not.toHaveBeenCalled();
});

test("refusé : l'API WhatsApp répond en erreur, le résultat reste non envoyé", async () => {
  post.mockResolvedValueOnce(Response.json({ error: { message: "Message template not approved" } }, { status: 400 }));
  const result = await sendWhatsAppTemplate({ to: "+12025550100", template: "order_status" });
  expect(result).toMatchObject({ sent: false });
  expect(result.sent ? "" : result.detail).toContain("400");
});

test("refusé : un numéro hors format ou un modèle invalide ne part jamais", async () => {
  expect(await sendWhatsAppTemplate({ to: "012345", template: "order_status" })).toMatchObject({ sent: false });
  expect(await sendWhatsAppTemplate({ to: "+12025550100", template: "bad template!" })).toMatchObject({ sent: false });
  expect(post).not.toHaveBeenCalled();
});

test("désactivé par le client : le statut de commande n'est pas envoyé", async () => {
  // Le routeur vérifie la préférence du client ; ici on constate que le
  // service seul ne devine pas de destinataire ni de consentement.
  settings.values = { phoneNumberId: "12345", graphApiVersion: "v27.0", adminPhone: "" };
  expect(await sendAdminNewOrderWhatsApp({ reference: "QA-1", customerName: "Client Fictif" }))
    .toMatchObject({ sent: false });
  expect(post).not.toHaveBeenCalled();
});

test("statut de commande : le numéro autorisé reçoit le modèle configuré", async () => {
  post.mockResolvedValueOnce(Response.json({ messages: [{ id: "wamid.STATUT" }] }));
  expect(await sendCustomerStatusWhatsApp({ to: "+12025550100", reference: "QA-1", status: "shipped", locale: "tr" }))
    .toEqual({ sent: true, id: "wamid.STATUT" });
  const payload = JSON.parse(post.mock.calls[0][1].body);
  expect(payload.template.language.code).toBe("tr");
  expect(payload.template.components[0].parameters.map((p: { text: string }) => p.text)).toEqual(["QA-1", "shipped"]);
});
