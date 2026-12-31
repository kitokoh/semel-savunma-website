/**
 * Recette AZ · #128 / #181 · proxy de confiance et rétention des événements.
 *
 * Aucune base réelle : le pilote SQL est un bouchon qui enregistre la requête
 * et ses paramètres liés. Les adresses sont celles des plages de documentation
 * (RFC 5737 / RFC 3849) et les identités sont fictives.
 */
import { afterEach, expect, test, vi } from "vitest";
import { getConnInfo } from "@hono/node-server/conninfo";
import { normalizeActivityIp, normalizeActivityUserAgent } from "../shared/userActivity";

const query = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({ rows: [] as unknown[] })));
vi.mock("./_core/db", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  return { db: drizzle({ client: { query } as never }), atomic: vi.fn(), isUniqueViolation: vi.fn() };
});
vi.mock("@hono/node-server/conninfo", () => ({ getConnInfo: vi.fn() }));

const getConnInfoMock = vi.mocked(getConnInfo);

const { recordUserActivity, listUserActivity } = await import("./db");
const { trustedActivityIp } = await import("./routers");
const { trustedClientIp } = await import("./login-security-audit");

const PROXY = "192.0.2.2";
const CLIENT = "198.51.100.7";
const OTHER = "203.0.113.8";
const OWNER = "61d32b75-f574-41a4-8d4c-43566b7c8977";

/** Requêtes SQL telles que le pilote simulé les reçoit (texte + paramètres liés). */
function statements() {
  return (query.mock.calls as unknown as Array<[Record<string, unknown>, unknown[]]>).map(([config, params]) => ({
    sql: String(config.text),
    params: params ?? [],
    args: JSON.stringify(params ?? []),
  }));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

test("the configured proxy peer is the only one whose x-forwarded-for is retained", () => {
  expect(trustedActivityIp(PROXY, CLIENT, PROXY)).toBe(CLIENT);
  // Un pair qui n'est pas le proxy configuré ne peut pas forger l'adresse.
  expect(trustedActivityIp(OTHER, CLIENT, PROXY)).toBeNull();
  expect(trustedActivityIp(CLIENT, CLIENT, PROXY)).toBeNull();
  // Une chaîne de proxys n'est jamais acceptée : une seule adresse.
  expect(trustedActivityIp(PROXY, `${CLIENT}, ${OTHER}`, PROXY)).toBeNull();
  expect(trustedActivityIp(PROXY, CLIENT, undefined)).toBeNull();
  expect(trustedActivityIp(PROXY, CLIENT, "")).toBeNull();
  // Un pair loopback ou une valeur de configuration inutilisable : rien.
  expect(trustedActivityIp("127.0.0.1", CLIENT, "127.0.0.1")).toBeNull();
  expect(trustedActivityIp("::1", CLIENT, "::1")).toBeNull();
  expect(trustedActivityIp(PROXY, CLIENT, "not-an-ip")).toBeNull();
  // IPv6 de documentation : seule la forme littérale valide est retenue.
  expect(trustedActivityIp(PROXY, "2001:db8::1", PROXY)).toBe("2001:db8::1");
  expect(trustedActivityIp(PROXY, "2001:db8::1, 2001:db8::2", PROXY)).toBeNull();
});

test("a malformed forwarded value never yields an address", () => {
  for (const value of ["", " ", "abc", "1.2.3", "999.1.1.1", "2001:db8:::1", "[2001:db8::1", "%eth0", "1.2.3.4.5", "10.0.0.1:notaport"]) {
    expect(normalizeActivityIp(value)).toBeNull();
  }
  expect(normalizeActivityIp(CLIENT)).toBe(CLIENT);
  expect(normalizeActivityIp(`::ffff:${CLIENT}`)).toBe(CLIENT);
  expect(normalizeActivityIp("[2001:db8::1]:443")).toBe("2001:db8::1");
  // Un port ou une liste sont ramenés à la première adresse littérale valide.
  expect(normalizeActivityIp("1.2.3.4:443")).toBe("1.2.3.4");
  expect(normalizeActivityIp(`${CLIENT}, ${OTHER}`)).toBe(CLIENT);
});

test("browser metadata is bounded, single-line, and empty input is omitted", () => {
  expect(normalizeActivityUserAgent("Mozilla/5.0 (test)\nInjected: value\u0000"))
    .toBe("Mozilla/5.0 (test) Injected: value");
  expect(normalizeActivityUserAgent("x".repeat(400))).toHaveLength(256);
  expect(normalizeActivityUserAgent("  \n\t  ")).toBeNull();
});

test("the security journal accepts a single direct forwarded address only", () => {
  // Le journal de sécurité est plus strict encore : pas de liste, pas de zone.
  expect(trustedClientIp(PROXY, CLIENT, PROXY)).toBe(CLIENT);
  expect(trustedClientIp(OTHER, CLIENT, PROXY)).toBeNull();
  expect(trustedClientIp(PROXY, `${CLIENT}, ${OTHER}`, PROXY)).toBeNull();
  expect(trustedClientIp(PROXY, "2001:db8::1%eth0", PROXY)).toBeNull();
  expect(trustedClientIp("127.0.0.1", CLIENT, "127.0.0.1")).toBeNull();
});

test("the IP written in the journal comes from the trusted proxy, never from a client header", async () => {
  vi.stubEnv("SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER", PROXY);
  const { appRouter } = await import("./routers");
  const login = (peer: string) => {
    getConnInfoMock.mockReturnValue({ remote: { address: peer } } as never);
    const api = appRouter.createCaller({
      user: null,
      c: { req: { header: (name: string) => name === "x-forwarded-for" ? CLIENT : name === "user-agent" ? "FixtureBrowser/1.0" : undefined } },
    } as never);
    return api.auth.login({ email: "fixture@example.invalid", password: "not-a-real-password" });
  };

  // Pair = proxy configuré : l'adresse transmise est retenue.
  await expect(login(PROXY)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  const trusted = statements().find(s => s.sql.includes('insert into "audit_log"'));
  expect(trusted?.args).toContain(CLIENT);
  expect(trusted?.args).toContain("FixtureBrowser/1.0");
  expect(trusted?.args).toContain("password");

  // Pair = adresse quelconque : l'en-tête du client est ignoré, l'IP reste nulle.
  query.mockClear();
  await expect(login(OTHER)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  const untrusted = statements().find(s => s.sql.includes('insert into "audit_log"'));
  expect(untrusted).toBeTruthy();
  expect(untrusted?.args).not.toContain(CLIENT);
  expect(untrusted?.args).toContain('\\"ip\\":null');
});

test("the failed login journal never stores the password or the free-form error", async () => {
  vi.stubEnv("SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER", "");
  getConnInfoMock.mockReturnValue({ remote: { address: OTHER } } as never);
  const { appRouter } = await import("./routers");
  const api = appRouter.createCaller({ user: null, c: { req: { header: (name: string) => name === "user-agent" ? "SafeBrowser/2" : undefined } } } as never);
  await expect(api.auth.login({ email: "Fixture@Example.Invalid", password: "mot-de-passe-fictif-123" }))
    .rejects.toMatchObject({ code: "UNAUTHORIZED" });
  const insert = statements().find(s => s.sql.includes('insert into "audit_log"'));
  expect(insert).toBeTruthy();
  expect(insert?.args).toContain("fixture@example.invalid");
  expect(insert?.args).not.toContain("mot-de-passe-fictif-123");
  expect(insert?.args).not.toContain("Invalid email or password");
  expect(insert?.args).toContain("SafeBrowser/2");
  expect(insert?.args).toContain("password");
});

test("retention: an old entry is purged on write and never listed, the boundary is exactly 90 days", async () => {
  const now = new Date("2026-12-31T12:00:00.000Z");
  vi.useFakeTimers();
  vi.setSystemTime(now);
  try {
    await recordUserActivity({ event: "login", userId: OWNER, email: "fixture@example.invalid", ip: CLIENT });
    const write = statements().find(s => s.sql.startsWith("delete from"));
    expect(write).toBeTruthy();
    // La purge ne vise que l'entité auth et le seuil de rétention : aucune autre entité.
    expect(write?.sql).toContain('"audit_log"."entity" = ');
    expect(write?.sql).toContain('"audit_log"."created_at" < ');
    expect(write?.sql).not.toMatch(/\bor\b/i);
    expect(write?.args).toContain("2026-10-02T12:00:00.000Z");
    expect(write?.args).toContain('"auth"');

    query.mockClear();
    await listUserActivity({ userId: OWNER, limit: 10 });
    const read = statements()[0];
    expect(read.sql).toContain('"audit_log"."created_at" >= ');
    expect(read.args).toContain("2026-10-02T12:00:00.000Z");
  } finally {
    vi.useRealTimers();
  }
});

test("a period is bounded by the retention floor: no read older than 90 days", async () => {
  const now = new Date("2026-12-31T12:00:00.000Z");
  vi.useFakeTimers();
  vi.setSystemTime(now);
  try {
    // Période demandée très ancienne : la borne de rétention reste présente à côté.
    await listUserActivity({ userId: OWNER, from: "2026-01-01T00:00:00.000Z", before: "2027-01-01T00:00:00.000Z" });
    const [read] = statements();
    expect(read.args).toContain("2026-10-02T12:00:00.000Z");
    expect(read.args).toContain("2026-01-01T00:00:00.000Z");
    expect(read.args).toContain("2027-01-01T00:00:00.000Z");
    // La borne de rétention est la première condition de date, jamais retirée.
    expect(read.sql.indexOf('"audit_log"."created_at" >=')).toBeGreaterThan(0);
  } finally {
    vi.useRealTimers();
  }
});
