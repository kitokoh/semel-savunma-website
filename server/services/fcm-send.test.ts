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

const { sendPushToUser } = await import("./fcm");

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
