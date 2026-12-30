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

// Réponses locales simulées de la recette #98 (aucun fichier réel, aucune session réelle).
it("answers 401 to an expired session with no-store, for HEAD and GET", async () => {
  session.mockResolvedValue(null);
  for (const method of ["GET", "HEAD"]) {
    const response = await app.request(clientApkPath, { method });
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(response.headers.get("content-disposition")).toBeNull();
    expect(purchase).not.toHaveBeenCalled();
    if (method === "GET") expect(await response.text()).toBe("Authentification requise.");
  }
});

it("answers 403 to a refused account: staff, non-customer and non-user roles", async () => {
  session.mockResolvedValue({ id: "staff", role: "admin" });
  const staff = await app.request(clientApkPath, { method: "HEAD" });
  expect(staff.status).toBe(403);
  expect(staff.headers.get("cache-control")).toBe("private, no-store");
  // Jamais de type APK sur un refus : le client ne doit pas proposer de lien.
  expect(staff.headers.get("content-type")).toContain("text/plain");
  expect(await staff.text()).toBe("");

  session.mockResolvedValue({ id: "customer", role: "user" });
  purchase.mockResolvedValue(false);
  const refused = await app.request(clientApkPath);
  expect(refused.status).toBe(403);
  expect(await refused.text()).toBe("Accès réservé aux clients ayant déjà commandé.");
  expect(refused.headers.get("content-disposition")).toBeNull();
  expect(refused.headers.get("content-type")).toContain("text/plain");

  session.mockResolvedValue({ id: "guest", role: "visitor" });
  expect((await app.request(clientApkPath)).status).toBe(403);
  expect(purchase).toHaveBeenCalledTimes(1);
});

it("answers 404 when the package is missing or empty, never a 200 HTML page", async () => {
  session.mockResolvedValue({ id: "customer", role: "user" });
  purchase.mockResolvedValue(true);
  vi.stubEnv("MOBILE_CLIENT_APK_PATH", "missing-apk-fixture");
  for (const method of ["GET", "HEAD"]) {
    const response = await app.request(clientApkPath, { method });
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(response.headers.get("content-disposition")).toBeNull();
  }
  vi.stubEnv("MOBILE_CLIENT_APK_PATH", ".");
  expect((await app.request(clientApkPath)).status).toBe(404);
});

it("answers 200 to a valid Client package: HEAD without body, GET with the declared length", async () => {
  session.mockResolvedValue({ id: "customer", role: "user" });
  purchase.mockResolvedValue(true);
  vi.stubEnv("MOBILE_CLIENT_APK_PATH", "package.json");
  const head = await app.request(clientApkPath, { method: "HEAD" });
  expect(head.status).toBe(200);
  expect(head.headers.get("content-type")).toBe("application/vnd.android.package-archive");
  expect(head.headers.get("content-length")).toMatch(/^[1-9]\d*$/);
  expect(await head.text()).toBe("");
  const get = await app.request(clientApkPath);
  expect(get.status).toBe(200);
  expect(Number(get.headers.get("content-length"))).toBe((await get.text()).length);
});
