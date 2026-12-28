import { beforeEach, expect, it, vi } from "vitest";
import * as db from "../db";
import { sendPushToAdmins, sendPushToUser, testPushForUser } from "./fcm";

vi.mock("../db", () => ({
  listPushDevicesForUser: vi.fn(),
  listAdminPushDevices: vi.fn(),
}));
vi.mock("./integration-settings", () => ({
  readIntegration: async () => ({ secret: JSON.stringify({
    type: "service_account", project_id: "test", client_email: "test@example.invalid", private_key: "unused",
  }) }),
}));

const event = { title: "Semel", body: "Update", data: { kind: "order" } };
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.listPushDevicesForUser).mockResolvedValue([]);
  vi.mocked(db.listAdminPushDevices).mockResolvedValue([]);
});

it("restricts customer events to Client and reports missing devices", async () => {
  const result = await sendPushToUser("owner", event);
  expect(db.listPushDevicesForUser).toHaveBeenCalledWith("owner", "client");
  expect(db.listAdminPushDevices).not.toHaveBeenCalled();
  expect(result).toMatchObject({ configured: true, sent: 0, detail: expect.stringContaining("Aucun appareil") });
});

it("restricts the admin diagnostic to its own Stock registrations", async () => {
  const result = await testPushForUser("tester", "fr");
  expect(db.listPushDevicesForUser).toHaveBeenCalledWith("tester", "stock");
  expect(db.listAdminPushDevices).not.toHaveBeenCalled();
  expect(result).toMatchObject({ configured: true, sent: 0, failed: 0, blocked: null });
});

it("uses the dedicated admin device query for Stock", async () => {
  await sendPushToAdmins(event);
  expect(db.listAdminPushDevices).toHaveBeenCalledTimes(1);
  expect(db.listPushDevicesForUser).not.toHaveBeenCalled();
});

it("does not reject a saved operation if device lookup fails", async () => {
  vi.mocked(db.listPushDevicesForUser).mockRejectedValueOnce(new Error("offline"));
  vi.mocked(db.listAdminPushDevices).mockRejectedValueOnce(new Error("offline"));
  for (const result of [await sendPushToUser("owner", event), await sendPushToAdmins(event)]) {
    expect(result.sent).toBe(0);
    expect(result.detail).toBeTruthy();
  }
});
