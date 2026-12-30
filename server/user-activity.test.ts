import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { userActivityRouter } from "./user-activity";
import { listUserActivity } from "./db";

vi.mock("./db", () => ({ listUserActivity: vi.fn() }));

const owner = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const adminId = "8b7e18a1-60d8-4fa3-a3f0-7b7a2f4b7f11";
const caller = (user: null | { id: string; role: string }) => userActivityRouter.createCaller({ user } as AppContext);

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPER_ADMIN_ID", owner);
  vi.mocked(listUserActivity).mockResolvedValue([]);
});
afterEach(() => vi.unstubAllEnvs());

test("journal requires an administrator and limits a regular administrator to their own events", async () => {
  await expect(caller(null).journal()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  await expect(caller({ id: adminId, role: "user" }).journal()).rejects.toMatchObject({ code: "FORBIDDEN" });
  // Rôle « super_admin » : non-admin, refusé comme un client, avec ou sans filtre.
  await expect(caller({ id: owner, role: "super_admin" }).journal()).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(caller({ id: owner, role: "super_admin" }).journal({ userId: owner })).rejects.toMatchObject({ code: "FORBIDDEN" });
  // Un client, même avec son propre identifiant en filtre, n'obtient rien.
  await expect(caller({ id: adminId, role: "user" }).journal({ userId: adminId, event: "login" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(listUserActivity).not.toHaveBeenCalled();

  const ordinary = caller({ id: adminId, role: "admin" });
  await expect(ordinary.journal({ userId: owner })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(listUserActivity).not.toHaveBeenCalledWith(expect.objectContaining({ userId: owner }));

  const own = await ordinary.journal({ event: "login" });
  expect(own).toEqual({ scope: "self", retentionDays: 90, rows: [], nextCursor: null });
  expect(listUserActivity).toHaveBeenCalledWith({ userId: adminId, event: "login", limit: 101 });
});

test("the super administrator sees all accounts and may filter by user", async () => {
  const api = caller({ id: owner, role: "admin" });
  const result = await api.journal({ userId: adminId, event: "loginFailed", limit: 50 });
  expect(result.scope).toBe("all");
  expect(result.retentionDays).toBe(90);
  expect(listUserActivity).toHaveBeenCalledWith({ userId: adminId, event: "loginFailed", limit: 51 });
});

test("rejects unknown fields so no page path or token can enter the journal query", async () => {
  const api = caller({ id: adminId, role: "admin" });
  await expect(api.journal({ path: "/admin?token=secret" } as never)).rejects.toThrow();
  await expect(api.journal({ userId: adminId, event: "login", limit: 201 })).rejects.toThrow();
  await expect(api.journal({ userId: adminId, event: "login", limit: 0 })).rejects.toThrow();
  expect(listUserActivity).not.toHaveBeenCalledWith(expect.objectContaining({ path: expect.anything() }));
});

test("super administrator without user filter sees all accounts", async () => {
  const api = caller({ id: owner, role: "admin" });
  await api.journal();
  expect(listUserActivity).toHaveBeenCalledWith({ userId: undefined, event: undefined, limit: 101 });
});

test("bounds period and cursor while preserving the caller's own scope", async () => {
  const api = caller({ id: adminId, role: "admin" });
  const from = "2026-12-01T00:00:00.000Z";
  const before = "2027-01-01T00:00:00.000Z";
  await expect(api.journal({ from: before, before: from })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(api.journal({ from: "bad-date" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(api.journal({ afterId: "bad-cursor" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(api.journal({ userId: owner, afterId: owner })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(listUserActivity).not.toHaveBeenCalled();
  await api.journal({ from, before, afterId: owner, limit: 2 });
  expect(listUserActivity).toHaveBeenCalledWith({ userId: adminId, event: undefined, limit: 3, from, before, afterId: owner });
});

test("returns a bounded page and only a next cursor when another row exists", async () => {
  const api = caller({ id: owner, role: "admin" });
  const first = { id: owner, createdAt: "2026-12-29T12:00:00.000Z", userId: owner, email: null, event: "login" as const, ip: null };
  const second = { ...first, id: adminId };
  vi.mocked(listUserActivity).mockResolvedValueOnce([first, second]).mockResolvedValueOnce([second]);
  await expect(api.journal({ limit: 1 })).resolves.toMatchObject({ rows: [first], nextCursor: first.id });
  await expect(api.journal({ limit: 1, afterId: first.id })).resolves.toMatchObject({ rows: [second], nextCursor: null });
});

// AZ #181 — pagination sur des dates identiques : l'ordre se fait sur
// (created_at desc, id desc) et le curseur est le couple (date, id), sinon des
// événements de même seconde seraient sautés ou répétés d'une page à l'autre.
test("pages events that share the same timestamp without skipping or repeating one", async () => {
  const at = "2026-12-29T12:00:00.000Z";
  // Ordre attendu : date identique, donc id décroissant (même tri que la requête).
  const ids = [owner, adminId, "5c9f1a2b-3d4e-4f50-8a6b-7c8d9e0f1a2b"].sort().reverse();
  const all = ids.map(id => ({ id, createdAt: at, userId: owner, email: null, event: "login" as const, ip: null }));
  const seen: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 3; page += 1) {
    const after = cursor ? all.findIndex(row => row.id === cursor) + 1 : 0;
    vi.mocked(listUserActivity).mockResolvedValueOnce(all.slice(after, after + 2));
    const result = await caller({ id: owner, role: "admin" }).journal({ userId: owner, limit: 1, ...(cursor ? { afterId: cursor } : {}) });
    seen.push(...result.rows.map(row => row.id));
    expect(result.rows.length).toBeLessThanOrEqual(1);
    expect(listUserActivity).toHaveBeenLastCalledWith({
      userId: owner, event: undefined, limit: 2, ...(cursor ? { afterId: cursor } : {}),
    });
    cursor = result.nextCursor ?? undefined;
    if (!cursor) break;
  }
  expect(seen).toEqual(ids);
  expect(new Set(seen).size).toBe(ids.length);
  // Un admin ordinaire qui se passe son propre identifiant reste dans sa portée.
  vi.mocked(listUserActivity).mockClear();
  await caller({ id: adminId, role: "admin" }).journal({ userId: adminId, limit: 1 });
  expect(listUserActivity).toHaveBeenCalledWith({ userId: adminId, event: undefined, limit: 2 });
});

test("the cursor only walks down inside the requested period and never widens the scope", async () => {
  const api = caller({ id: adminId, role: "admin" });
  const at = "2026-12-29T12:00:00.000Z";
  const first = { id: owner, createdAt: at, userId: adminId, email: null, event: "logout" as const, ip: null };
  const second = { ...first, id: adminId };
  vi.mocked(listUserActivity).mockResolvedValueOnce([first, second]);
  const result = await api.journal({ from: "2026-12-01T00:00:00.000Z", before: "2027-01-01T00:00:00.000Z", limit: 1 });
  expect(result).toMatchObject({ scope: "self", rows: [first], nextCursor: first.id });
  expect(listUserActivity).toHaveBeenCalledWith({
    userId: adminId, event: undefined, limit: 2,
    from: "2026-12-01T00:00:00.000Z", before: "2027-01-01T00:00:00.000Z",
  });
  // Le curseur est un identifiant d'entrée, pas une date : une valeur qui n'est
  // pas un UUID est refusée avant toute lecture.
  await expect(api.journal({ afterId: "2026-12-29" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(listUserActivity).toHaveBeenCalledTimes(1);
});

test("a late request scoped to a previous login cannot read another session's journal", async () => {
  const api = caller({ id: owner, role: "admin" });
  await expect(api.journal({ viewerId: adminId, limit: 50 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(listUserActivity).not.toHaveBeenCalled();
  const selection = { viewerId: owner, userId: adminId, event: "login" as const, afterId: adminId, limit: 50 };
  await expect(api.journal(selection)).resolves.toMatchObject({ scope: "all", selection });
});
