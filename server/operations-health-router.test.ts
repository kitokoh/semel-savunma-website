import { trpcServer } from "@hono/trpc-server";
import { Hono } from "hono";
import { beforeAll, expect, test, vi } from "vitest";
import { operationsHealthRouter } from "./operations-health-router";
import { type AppContext } from "./_core/context";
import { router } from "./_core/trpc";
import { databaseHealth } from "./_core/health";

vi.mock("./_core/health", () => ({ databaseHealth: vi.fn() }));
const roleContext = (role: string | null) => ({ user: role ? { id: "fictional-user", role } : null } as AppContext);
function app(role: string | null) {
  const app = new Hono();
  app.use("/trpc/*", trpcServer({
    router: router({
      operationsHealth: operationsHealthRouter,
    }),
    createContext: (_opts, c) => ({ ...roleContext(role), c }),
  }));
  return app;
}
beforeAll(() => {
  vi.mocked(databaseHealth).mockReset();
  vi.mocked(databaseHealth).mockResolvedValue({ status: "migrations_pending", applied: 128, expected: 129, detail: "postgresql://fixture:secret@private.invalid/db" });
});

test("actual HTTP tRPC entrypoint enforces admin, no anonymous probe and no stale cache sharing", async () => {
  const endpoint = "/trpc/operationsHealth.status";
  const anon = await app(null).request(endpoint);
  expect(anon.status).toBe(401);
  for (const role of ["user", "customer", "stock_manager"]) {
    expect((await app(role).request(endpoint)).status).toBe(403);
  }
  expect(databaseHealth).not.toHaveBeenCalled();
  const response = await app("admin").request(endpoint);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const body = await response.text();
  expect(JSON.parse(body).result.data.json.database).toMatchObject({ status: "migrations_pending", applied: 128, expected: 129 });
  expect(body).not.toMatch(/secret|postgres|fixture|private\.invalid|detail/);
  expect(databaseHealth).toHaveBeenCalledTimes(1);
  const first = JSON.parse(body).result.data.json.databaseChecks;
  const second = (await (await app("admin").request(endpoint)).json()).result.data.json.databaseChecks;
  expect(first).toMatchObject({ completed: 1, notReady: 1 });
  expect(second).toEqual(first);
  expect(databaseHealth).toHaveBeenCalledTimes(1);
});
