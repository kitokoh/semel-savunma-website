import { generateKeyPairSync } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

const outboundFetch = vi.hoisted(() => vi.fn());
vi.mock("../_core/fetch", () => ({ outboundFetch }));

const db = vi.hoisted(() => ({
  listPushDevicesForUser: vi.fn(),
  listAdminPushDevices: vi.fn(),
  removePushDevicesById: vi.fn(),
}));
vi.mock("../db", () => db);

vi.mock("./integration-settings", () => ({
  readIntegration: async () => ({
    secret: JSON.stringify({
      type: "service_account",
      project_id: "semel-test",
      client_email: "test@example.invalid",
      private_key: privatePem,
    }),
  }),
}));

const { sendPushToUser, testPushForUser } = await import("./fcm");

beforeEach(() => {
  vi.clearAllMocks();
  db.listPushDevicesForUser.mockResolvedValue([{ id: "device-1", token: "fid-abc123" }]);
  db.removePushDevicesById.mockResolvedValue(undefined);
  outboundFetch.mockImplementation(async (url: string) => {
    if (url.includes("oauth2.googleapis.com")) {
      return new Response(JSON.stringify({ access_token: "bearer", expires_in: 3600 }), { status: 200 });
    }
    return new Response(JSON.stringify({ name: "projects/semel-test/messages/1" }), { status: 200 });
  });
});

it("targets the Firebase Installation ID with the v1 `fid` field", async () => {
  const result = await sendPushToUser("owner", {
    title: "Semel", body: "Nouveauté", data: { kind: "announcement", dispatchId: "d-1" },
  });
  expect(result).toMatchObject({ configured: true, sent: 1, failed: 0 });
  const sendCall = outboundFetch.mock.calls.find(([url]) => String(url).includes("messages:send"));
  expect(sendCall).toBeTruthy();
  const payload = JSON.parse(String((sendCall![1] as RequestInit).body));
  expect(payload.message.fid).toBe("fid-abc123");
  expect(payload.message.token).toBeUndefined();
  expect(payload.message.notification).toEqual({ title: "Semel", body: "Nouveauté" });
  expect(payload.message.data).toEqual({ kind: "announcement", dispatchId: "d-1" });
});

it("removes a device reported as UNREGISTERED", async () => {
  outboundFetch.mockImplementation(async (url: string) => {
    if (url.includes("oauth2.googleapis.com")) {
      return new Response(JSON.stringify({ access_token: "bearer", expires_in: 3600 }), { status: 200 });
    }
    return new Response(JSON.stringify({
      error: { details: [{ errorCode: "UNREGISTERED" }] },
    }), { status: 404 });
  });
  const result = await sendPushToUser("owner", { title: "Semel", body: "Test" });
  expect(result).toMatchObject({ sent: 0, failed: 1 });
  expect(db.removePushDevicesById).toHaveBeenCalledWith(["device-1"]);
});


it("blocks the diagnostic before contacting any provider when multiple Stock devices exist", async () => {
  db.listPushDevicesForUser.mockResolvedValue([
    { id: "device-1", token: "fixture-fid-one" },
    { id: "device-2", token: "fixture-fid-two" },
  ]);
  expect(await testPushForUser("fixture-admin", "fr")).toEqual({
    configured: null, sent: 0, failed: 0, detail: null, blocked: "multiple_devices",
  });
  expect(db.listPushDevicesForUser).toHaveBeenCalledWith("fixture-admin", "stock");
  expect(db.listAdminPushDevices).not.toHaveBeenCalled();
  expect(outboundFetch).not.toHaveBeenCalled();
});

it.each([
  ["fr", "Notification de test. Vérifiez son affichage sur le téléphone."],
  ["en", "Test notification. Check its display on your phone."],
  ["tr", "Bildirim testi. Telefonunuzda görüntülendiğini kontrol edin."],
  ["ar", "إشعار اختباري. تحقق من ظهوره على هاتفك."],
  ["ru", "Тестовое уведомление. Проверьте его отображение на телефоне."],
  ["uk", "Тестове сповіщення. Перевірте його відображення на телефоні."],
])("the %s diagnostic only contains neutral test text on one own Stock registration", async (locale, body) => {
  const result = await testPushForUser("fixture-admin", locale);
  expect(result).toMatchObject({ configured: true, sent: 1, failed: 0, blocked: null });
  expect(db.listPushDevicesForUser).toHaveBeenCalledWith("fixture-admin", "stock");
  expect(db.listAdminPushDevices).not.toHaveBeenCalled();
  const sends = outboundFetch.mock.calls.filter(([url]) => String(url).includes("messages:send"));
  expect(sends).toHaveLength(1);
  const payload = JSON.parse(String((sends[0]![1] as RequestInit).body));
  expect(payload.message.fid).toBe("fid-abc123");
  expect(payload.message.notification).toEqual({ title: "Semel Savunma", body });
  expect(payload.message.data).toEqual({ kind: "test" });
});


it("does not call the provider when Stock registration lookup fails", async () => {
  db.listPushDevicesForUser.mockRejectedValueOnce(new Error("fixture unavailable"));
  expect(await testPushForUser("fixture-admin", "fr")).toMatchObject({
    configured: false, sent: 0, failed: 0, blocked: null,
  });
  expect(outboundFetch).not.toHaveBeenCalled();
});
