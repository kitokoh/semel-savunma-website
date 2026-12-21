import { EventEmitter } from "node:events";
import { mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

// Exercise the handlers used by the portals. The historical /media endpoint
// has a different policy and separate tests. No HTTP listener or worker starts.
const fixture = vi.hoisted(() => ({
  session: vi.fn(),
  fetch: null as null | ((request: Request) => Promise<Response>),
}));
vi.mock("@hono/node-server", () => ({
  serve: ({ fetch }: { fetch: NonNullable<typeof fixture.fetch> }) => {
    fixture.fetch = fetch;
    return new EventEmitter();
  },
}));
vi.mock("./_core/load-env", () => ({}));
vi.mock("./_core/auth", () => ({ authProvider: () => ({ getSession: fixture.session }) }));
vi.mock("./_core/serve", () => ({ mountClient: vi.fn() }));
vi.mock("./_core/oauth-routes", () => ({ registerOAuthRoutes: vi.fn() }));
vi.mock("./routers", () => ({ appRouter: {} }));
vi.mock("@hono/trpc-server", () => ({ trpcServer: () => async () => new Response(null, { status: 404 }) }));
vi.mock("./admin-agriculture-ted", () => ({ startAgricultureTedWorker: vi.fn() }));
vi.mock("./admin-defense-parts-ted", () => ({ startDefensePartsTedWorker: vi.fn() }));
vi.mock("./admin-posthog-health", () => ({ startPosthogHealthWorker: vi.fn() }));

const client = "/api/mobile/client/latest.apk";
const adminClient = "/api/admin/mobile/client/latest.apk";
const stock = "/api/admin/mobile/latest.apk";
const paths = [client, adminClient, stock];
let folder: string;


beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "semel-download-test-"));
  await writeFile(join(folder, "client.apk"), "client-123");
  await writeFile(join(folder, "stock.apk"), "stock-4567");
  const rejections = process.listeners("unhandledRejection");
  const exceptions = process.listeners("uncaughtException");
  try {
    await import("./_core/index");
  } finally {
    // Avoid carrying the application's exception handlers into other tests.
    for (const listener of process.listeners("unhandledRejection")) {
      if (!rejections.includes(listener)) process.removeListener("unhandledRejection", listener);
    }
    for (const listener of process.listeners("uncaughtException")) {
      if (!exceptions.includes(listener)) process.removeListener("uncaughtException", listener);
    }
  }
});
afterEach(() => { fixture.session.mockReset(); vi.unstubAllEnvs(); });
afterAll(async () => {
  for (const file of ["client.apk", "stock.apk"]) await unlink(join(folder, file));
  await rmdir(folder);
});

function request(path: string, method: "HEAD" | "GET", range?: string) {
  return fixture.fetch!(new Request("https://portal.test" + path,
    { method, headers: range ? { Range: range } : {} }));
}

it.each(["HEAD", "GET"] as const)("checks session and role on all three %s downloads", async method => {
  vi.stubEnv("MOBILE_CLIENT_APK_PATH", join(folder, "client.apk"));
  vi.stubEnv("MOBILE_APK_PATH", join(folder, "stock.apk"));
  for (const path of paths) expect((await request(path, method)).status).toBe(401);
  fixture.session.mockResolvedValue({ id: "buyer", role: "user" });
  for (const path of [stock, adminClient]) expect((await request(path, method)).status).toBe(403);
  const customer = await request(client, method);
  expect(customer.status).toBe(200);
  expect(await customer.text()).toBe(method === "HEAD" ? "" : "client-123");
  fixture.session.mockResolvedValue({ id: "admin", role: "admin" });
  expect((await request(client, method)).status).toBe(403);
  for (const path of [adminClient, stock]) {
    const result = await request(path, method);
    expect(result.status).toBe(200);
    expect(result.headers.get("content-type")).toBe("application/vnd.android.package-archive");
    expect(result.headers.get("cache-control")).toContain("private, no-store");
    expect(result.headers.get("content-length")).toBe("10");
    expect(await result.text()).toBe(method === "HEAD" ? "" : path === stock ? "stock-4567" : "client-123");
  }
  expect(fixture.session).toHaveBeenCalledTimes(9);
});

it("resumes the correct client file and refuses unavailable ranges and absent versions", async () => {
  fixture.session.mockResolvedValue({ id: "buyer", role: "user" });
  vi.stubEnv("MOBILE_CLIENT_APK_PATH", join(folder, "client.apk"));
  const part = await request(client, "GET", "bytes=7-");
  expect(part.status).toBe(206);
  expect(part.headers.get("content-range")).toBe("bytes 7-9/10");
  expect(await part.text()).toBe("123");
  expect((await request(client, "GET", "bytes=20-")).status).toBe(416);
  vi.stubEnv("MOBILE_CLIENT_APK_PATH", join(folder, "unpublished.apk"));
  expect((await request(client, "HEAD")).status).toBe(404);
  expect((await request(client, "GET")).status).toBe(404);
});
