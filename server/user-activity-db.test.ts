import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { listUserActivity, recordUserActivity } from "./db";

type Row = unknown[];
const fixture = vi.hoisted(() => ({
  // Lignes renvoyées par le pilote simulé (rowMode "array", ordre des colonnes
  // du select) ; chaque appel à listUserActivity les relit.
  rows: [] as Row[],
}));
const query = vi.hoisted(() => vi.fn(async (..._args: unknown[]) => ({ rows: [] as Row[] })));
vi.mock("./_core/db", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  // A disposable driver stub captures SQL instead of opening a connection.
  return { db: drizzle({ client: { query } as never }), atomic: vi.fn(), isUniqueViolation: vi.fn() };
});

/** Requête SQL et paramètres liés, tels que le pilote simulé les reçoit. */
function statements() {
  return (query.mock.calls as unknown as Array<[Record<string, unknown>, unknown[]]>).map(([config, params]) => ({
    sql: String(config.text),
    params: params ?? [],
  }));
}

const userId = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const cursorId = "8b7e18a1-60d8-4fa3-a3f0-7b7a2f4b7f11";
const from = "2026-12-01T00:00:00.000Z";
const before = "2027-01-01T00:00:00.000Z";

beforeEach(() => {
  query.mockReset();
  fixture.rows = [];
  query.mockImplementation(async () => ({ rows: fixture.rows }));
});
afterEach(() => vi.useRealTimers());

test("both the journal page and its cursor use the same account, period and retention filters", async () => {
  await listUserActivity({ userId, event: "login", from, before, afterId: cursorId, limit: 51 });
  expect(query).toHaveBeenCalledTimes(1);
  const [statement] = statements();
  const sql = statement.sql;
  expect(sql.match(/"audit_log"\."actor_id" = /g)).toHaveLength(2);
  expect(sql.match(/"audit_log"\."created_at" >= /g)).toHaveLength(4);
  expect(sql.match(/"audit_log"\."created_at" < /g)).toHaveLength(2);
  expect(sql).toContain('("audit_log"."created_at", "audit_log"."id") < (select ');
  expect(sql).toContain('order by "audit_log"."created_at" desc, "audit_log"."id" desc');
  // Le curseur porte le couple (date, id) : une date identique ne suffit pas.
  expect(sql).toMatch(/\(select "created_at", "id" from "audit_log" where/);
  expect(statement.params.filter(value => value === userId)).toHaveLength(2);
  expect(statement.params.filter(value => value === cursorId)).toHaveLength(1);
  expect(statement.params.filter(value => value === "auth.login")).toHaveLength(2);
  expect(statement.params.filter(value => value === from)).toHaveLength(2);
  expect(statement.params.filter(value => value === before)).toHaveLength(2);
  expect(statement.params.at(-1)).toBe(51);
});

test("pages events sharing one timestamp by id, never by date alone", async () => {
  // Trois événements à la même seconde, comme l'écrit une rafale de connexions.
  // Le curseur résout la date du curseur dans la même portée (sous-requête
  // filtrée par id), puis compare le couple (date, id) de la page.
  const sameInstant = new Date("2026-12-29T12:00:00.000Z");
  const ids = [
    "11111111-1111-4111-8111-111111111111",
    "22222222-2222-4222-8222-222222222222",
    "33333333-3333-4333-8333-333333333333",
  ];
  fixture.rows = ids.map(id => [id, sameInstant, userId, "fixture@example.invalid", "auth.login", {
    ip: "198.51.100.7", userAgent: "FixtureBrowser/1.0", method: "password",
  }]);
  const rows = await listUserActivity({ userId, afterId: ids[1], limit: 3 });
  // Les lignes rendues gardent leur identifiant propre : deux événements de
  // même date ne sont ni confondus ni fusionnés par le curseur.
  expect(rows.map(row => row.id)).toEqual(ids);
  expect(rows.every(row => row.createdAt === "2026-12-29T12:00:00.000Z")).toBe(true);
  const [statement] = statements();
  // Le curseur est comparé au couple, pas à la seule date : deux événements
  // de même date restent distinguables par leur id.
  expect(statement.sql).toContain('("audit_log"."created_at", "audit_log"."id") < (select "created_at", "id" from "audit_log"');
  // L'ancre est liée une seule fois, dans la sous-requête (limit 1).
  expect(statement.params.filter(value => value === ids[1])).toHaveLength(1);
  expect(statement.sql).toContain('and "audit_log"."id" = $');
  expect(statement.sql).toMatch(/and "audit_log"\."id" = \$\d+\) limit \$\d+\)\) order by/);
  expect(statement.sql).toContain('order by "audit_log"."created_at" desc, "audit_log"."id" desc limit $');
  // La même portée (compte, rétention, événements) est répétée dans la sous-requête.
  expect(statement.sql.match(/"audit_log"\."actor_id" = /g)).toHaveLength(2);
  expect(statement.sql.match(/"audit_log"\."created_at" >= /g)).toHaveLength(2);
  expect(statement.params.filter(value => value === ids[1])).toHaveLength(1);
  expect(statement.params.filter(value => value === userId)).toHaveLength(2);
});

test("a cursor outside the requested period or account resolves to no row", async () => {
  // La sous-requête du curseur porte les mêmes filtres : un identifiant d'un
  // autre compte, d'une autre période ou d'un autre événement ne peut pas
  // servir d'ancre pour remonter ou élargir la page.
  fixture.rows = [];
  await listUserActivity({ userId, event: "logout", from, before, afterId: cursorId, limit: 10 });
  const [statement] = statements();
  const [page, cursor] = statement.sql.split("(select \"created_at\", \"id\" from \"audit_log\"");
  expect(cursor).toBeTruthy();
  expect(cursor).toContain('"audit_log"."actor_id" = $');
  expect(cursor).toContain('"audit_log"."created_at" >= $');
  expect(cursor).toContain('"audit_log"."created_at" < $');
  expect(cursor).toContain('"audit_log"."action" = $');
  expect(cursor).toContain('"audit_log"."id" = $');
  expect(page).toContain('"audit_log"."actor_id" = $');
  // L'ancre est liée une seule fois, dans la sous-requête, et la page ne
  // reçoit que la comparaison de couple : (date, id) < (sous-requête).
  expect(statement.params.filter(value => value === cursorId)).toHaveLength(1);
  expect(statement.sql).not.toContain('"audit_log"."created_at" = $');
  // La sous-requête borne aussi son unique ligne (limit 1) et la page sa taille.
  expect(statement.params.slice(-2)).toEqual([1, 10]);
});

test("clamps the requested page to 201 rows at most", async () => {
  await listUserActivity({ limit: 10_000 });
  expect(statements()[0].params.at(-1)).toBe(201);
  query.mockClear();
  await listUserActivity({});
  expect(statements()[0].params.at(-1)).toBe(100);
});

test("maps rows to explicit events only and drops anything else", async () => {
  const at = new Date("2026-12-29T12:00:00.000Z");
  fixture.rows = [
    ["11111111-1111-4111-8111-111111111111", at, userId, "fixture@example.invalid", "auth.login", {
      ip: "198.51.100.7", userAgent: "FixtureBrowser/1.0", method: "password",
    }],
    ["22222222-2222-4222-8222-222222222222", at, userId, "fixture@example.invalid", "auth.logout", null],
    ["33333333-3333-4333-8333-333333333333", at, userId, "fixture@example.invalid", "auth.unknown", null],
    ["44444444-4444-4444-8444-444444444444", at, userId, "fixture@example.invalid", "product.update", null],
    ["55555555-5555-4555-8555-555555555555", at, userId, "fixture@example.invalid", "auth.login", {
      ip: 42, userAgent: "\nInjected\u0000Agent", method: "unknown",
    }],
    ["66666666-6666-4666-8666-666666666666", at, null, null, "auth.loginFailed", "not-an-object"],
  ];
  const rows = await listUserActivity({ limit: 10 });
  expect(rows.map(row => row.event)).toEqual(["login", "logout", "login", "loginFailed"]);
  expect(rows.map(row => row.ip)).toEqual(["198.51.100.7", null, null, null]);
  expect(rows[0]).toEqual({
    id: "11111111-1111-4111-8111-111111111111",
    createdAt: "2026-12-29T12:00:00.000Z",
    userId,
    email: "fixture@example.invalid",
    event: "login",
    ip: "198.51.100.7",
    userAgent: "FixtureBrowser/1.0",
    method: "password",
  });
  expect(rows[2]).toMatchObject({ userAgent: "Injected Agent", method: null });
  // Aucune colonne libre n'est projetée : ni entity_id, ni before, ni contenu.
  const sql = statements()[0].sql;
  expect(sql).toContain('select "id", "created_at", "actor_id", "actor_email", "action", "after" from "audit_log"');
  expect(sql).not.toContain("entity_id");
  expect(sql).not.toContain('"before"');
});

test("keeps only the last 90 days and only the auth entity in the purge", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-29T12:00:00.000Z") });
  await recordUserActivity({ event: "login", userId, email: "fixture@example.invalid", ip: "198.51.100.7" });
  const [insert, purge] = statements();
  expect(insert.sql).toContain('insert into "audit_log"');
  expect(insert.params).toEqual([
    userId, "fixture@example.invalid", "auth.login", "auth",
    JSON.stringify({ ip: "198.51.100.7", userAgent: null, method: null }),
  ]);
  // La purge ne touche que l'entité `auth` et les entrées antérieures au seuil :
  // deux conditions, jointes par « and », aucune autre condition.
  expect(purge.sql).toContain('delete from "audit_log" where ("audit_log"."entity" = $1 and "audit_log"."created_at" < $2)');
  expect(purge.sql.match(/ and /g)).toHaveLength(1);
  expect(purge.sql).not.toContain(" or ");
  expect(purge.sql).not.toContain(" in (");
  expect(purge.params[0]).toBe("auth");
  expect(purge.params[1]).toBe(new Date(Date.parse("2026-12-29T12:00:00.000Z") - 90 * 86_400_000).toISOString());
  expect(purge.params[1]).toBe("2026-09-30T12:00:00.000Z");
});

test("the journal query never reads past the retention window", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-29T12:00:00.000Z") });
  await listUserActivity({ limit: 5, afterId: cursorId });
  const [statement] = statements();
  // Seuil de rétention (90 jours avant l'instant courant) lié à la page et à
  // la sous-requête du curseur : aucune lecture au-delà de la fenêtre.
  expect(statement.params.filter(value => value === "2026-09-30T12:00:00.000Z")).toHaveLength(2);
  expect(statement.sql.match(/"audit_log"\."created_at" >= \$/g)).toHaveLength(2);
  expect(statement.sql.match(/"audit_log"\."entity" = \$/g)).toHaveLength(2);
  expect(statement.params.filter(value => value === "auth")).toHaveLength(2);
});
