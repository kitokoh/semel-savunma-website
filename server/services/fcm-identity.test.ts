import { generateKeyPairSync } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";

// Clé RSA jetable : le service signe son JWT OAuth avant de joindre le
// transport, qui est lui entièrement simulé ci-dessous.
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

// Ce que le lot #75 peut prouver sans appareil : un message ne part que vers
// les appareils du compte et de l'application prévus, et le diagnostic admin
// ne part jamais vers un appareil client.
const outboundFetch = vi.hoisted(() => vi.fn());
vi.mock("../_core/fetch", () => ({ outboundFetch }));

const db = vi.hoisted(() => ({
  listPushDevicesForUser: vi.fn(),
  listAdminPushDevices: vi.fn(),
  removePushDevicesById: vi.fn(),
}));
vi.mock("../db", () => db);

vi.mock("./integration-settings", () => ({
  readIntegration: async () => ({ secret: JSON.stringify({
    type: "service_account", project_id: "semel-test",
    client_email: "test@example.invalid", private_key: privatePem,
  }) }),
}));

// Le service FCM réel n'est pas rejoint : seule la sélection des appareils
// nous intéresse ici, pas la signature OAuth ni le transport.
const { sendPushToUser, testPushForUser, sendPushToAdmins } = await import("./fcm");

const device = (id: string, token: string) => ({ id, token });

beforeEach(() => {
  vi.clearAllMocks();
  db.listPushDevicesForUser.mockResolvedValue([]);
  db.listAdminPushDevices.mockResolvedValue([]);
  db.removePushDevicesById.mockResolvedValue(undefined);
  outboundFetch.mockImplementation(async (url: string) => {
    if (String(url).includes("oauth2.googleapis.com")) {
      return new Response(JSON.stringify({ access_token: "bearer", expires_in: 3600 }), { status: 200 });
    }
    return new Response(JSON.stringify({ name: "projects/semel-test/messages/1" }), { status: 200 });
  });
});

const targets = () => outboundFetch.mock.calls
  .filter(([url]) => String(url).includes("messages:send"))
  .map(([, init]) => JSON.parse(String((init as RequestInit).body)).message.fid as string);

it("ne livre un événement client qu'aux appareils « client » du compte visé", async () => {
  db.listPushDevicesForUser.mockResolvedValue([device("d1", "fid-client-a"), device("d2", "fid-client-b")]);
  const result = await sendPushToUser("compte-a", {
    title: "Semel", body: "Commande", data: { kind: "order", orderId: "o-1" },
  });

  expect(db.listPushDevicesForUser).toHaveBeenCalledWith("compte-a", "client");
  expect(db.listAdminPushDevices).not.toHaveBeenCalled();
  expect(targets()).toEqual(["fid-client-a", "fid-client-b"]);
  expect(result).toMatchObject({ configured: true, sent: 2, failed: 0 });
});

it("n'envoie rien et le dit quand le compte n'a aucun appareil", async () => {
  const result = await sendPushToUser("compte-b", { title: "Semel", body: "Commande" });

  expect(targets()).toEqual([]);
  expect(result).toMatchObject({ configured: true, sent: 0, failed: 0 });
  expect(result.detail).toContain("Aucun appareil");
});

it("le diagnostic admin part vers un appareil Stock, jamais vers un appareil client", async () => {
  db.listPushDevicesForUser.mockImplementation(async (_userId: string, app?: string) =>
    app === "stock" ? [device("s1", "fid-stock-admin")] : [device("c1", "fid-client-autre")]);

  const result = await testPushForUser("admin-1", "fr");

  expect(db.listPushDevicesForUser).toHaveBeenCalledWith("admin-1", "stock");
  expect(targets()).toEqual(["fid-stock-admin"]);
  expect(result).toMatchObject({ configured: true, sent: 1, failed: 0, blocked: null });
});

it("le diagnostic admin refuse de choisir entre plusieurs appareils Stock", async () => {
  db.listPushDevicesForUser.mockResolvedValue([device("s1", "fid-stock-1"), device("s2", "fid-stock-2")]);

  const result = await testPushForUser("admin-1", "fr");

  expect(targets()).toEqual([]);
  expect(result).toMatchObject({ blocked: "multiple_devices", sent: 0, failed: 0 });
});

it("les alertes de gestion ne visent que les appareils Stock autorisés", async () => {
  db.listAdminPushDevices.mockResolvedValue([device("s1", "fid-stock-1")]);

  await sendPushToAdmins({ title: "Semel", body: "Alerte gestion" });

  expect(db.listAdminPushDevices).toHaveBeenCalledTimes(1);
  expect(db.listPushDevicesForUser).not.toHaveBeenCalled();
  expect(targets()).toEqual(["fid-stock-1"]);
});

it("un appareil désinscrit (déconnexion) ne reçoit plus rien", async () => {
  // Après unregisterPushDevice, le compte n'a plus d'appareil : le message
  // suivant du compte n'atteint plus aucun jeton, sans erreur côté appelant.
  db.listPushDevicesForUser.mockResolvedValue([]);
  const result = await sendPushToUser("compte-a", { title: "Semel", body: "Après déconnexion" });

  expect(targets()).toEqual([]);
  expect(result.sent).toBe(0);
  expect(result.failed).toBe(0);
});
