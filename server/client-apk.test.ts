import { afterEach, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { serveMedia } from "./media-service";
import { clientApkPath, purchaseStatuses } from "../shared/mobile";

const { session, purchase } = vi.hoisted(() => ({ session: vi.fn(), purchase: vi.fn() }));
vi.mock("./_core/auth", () => ({ authProvider: () => ({ getSession: session }) }));
vi.mock("./db", () => ({ hasClientPurchase: purchase }));
const app = new Hono().get("/media/:id", serveMedia);
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

it("requires a customer session and checks the owner on every download", async () => {
  expect((await app.request(clientApkPath)).status).toBe(401);
  session.mockResolvedValue({ id: "staff", role: "admin" });
  expect((await app.request(clientApkPath)).status).toBe(403);
  expect(purchase).not.toHaveBeenCalled();
  session.mockResolvedValue({ id: "customer", role: "user" });
  purchase.mockResolvedValue(false);
  expect((await app.request(clientApkPath)).status).toBe(403);
  expect(purchase).toHaveBeenCalledWith("customer");
  expect(purchaseStatuses).toEqual(["production", "shipped", "delivered"]);
});

it("streams only the client package and handles an unpublished version", async () => {
  session.mockResolvedValue({ id: "customer", role: "user" });
  purchase.mockResolvedValue(true);
  vi.stubEnv("MOBILE_CLIENT_APK_PATH", "missing-apk-fixture");
  expect((await app.request(clientApkPath)).status).toBe(404);
  vi.stubEnv("MOBILE_CLIENT_APK_PATH", "package.json");
  const response = await app.request(clientApkPath);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("content-disposition")).toContain("semel-client.apk");
  expect((await response.text()).length).toBeGreaterThan(0);
});
