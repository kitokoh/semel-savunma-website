/**
 * Recette AZ · #128 / #181 · matrice des profils sur le journal des accès.
 *
 * Quatre profils fictifs, aucune base réelle : les lectures SQL sont simulées,
 * le transport et l'authentification aussi. Chaque appel passe par le vrai
 * routeur (`userActivity.journal`, `admin.loginSecurityAudit.list`) et par
 * `appRouter` pour vérifier la couche de droits, sans écrire nulle part.
 *
 * Profils :
 *  - `superAdmin` : `users.role = admin` ET `SUPER_ADMIN_ID` = son identifiant.
 *  - `admin`      : `users.role = admin`, autre identifiant.
 *  - `client`     : `users.role = user`.
 *  - `operator`   : `users.role = user` + rôle magasin `operator` (aucune
 *                   procédure de journal ne l'accepte).
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { userActivityRouter } from "./user-activity";
import { loginSecurityAuditRouter } from "./login-security-audit";
import { listUserActivity } from "./db";

const securityReads = vi.hoisted(() => ({ count: 0 }));

vi.mock("./db", () => ({ listUserActivity: vi.fn() }));
// La lecture du journal de sécurité est simulée, comptée : seul compte le
// contrôle de droits, avant toute requête (aucune base réelle, aucun
// identifiant titulaire).
vi.mock("./_core/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          orderBy: () => ({
            limit: () => ({
              offset: async () => { securityReads.count += 1; return []; },
            }),
          }),
        }),
      }),
    }),
  },
}));

const SUPER = "61d32b75-f574-41a4-8d4c-43566b7c8977";
const ADMIN = "8b7e18a1-60d8-4fa3-a3f0-7b7a2f4b7f11";
const CLIENT = "5c9f1a2b-3d4e-4f50-8a6b-7c8d9e0f1a2b";
const OPERATOR = "4d8e0b3c-1f2a-4b5c-8d7e-9f0a1b2c3d4e";
const OTHER_CLIENT = "7e1f2a3b-4c5d-4e6f-8a7b-9c0d1e2f3a4b";

const profiles = {
  superAdmin: { id: SUPER, role: "admin" },
  admin: { id: ADMIN, role: "admin" },
  client: { id: CLIENT, role: "user" },
  operator: { id: OPERATOR, role: "user", inventoryRole: "operator" },
} as const;

const caller = (user: { id: string; role: string } | null) =>
  userActivityRouter.createCaller({ user } as AppContext);
const securityCaller = (user: { id: string; role: string } | null) =>
  loginSecurityAuditRouter.createCaller({ user } as AppContext);

const row = (id: string, userId: string, event: "login" | "loginFailed" | "logout" = "login", at = "2026-12-29T12:00:00.000Z") => ({
  id, createdAt: at, userId, email: "fixture@example.invalid", event, ip: "198.51.100.7",
});

beforeEach(() => {
  vi.clearAllMocks();
  securityReads.count = 0;
  vi.stubEnv("SUPER_ADMIN_ID", SUPER);
  vi.mocked(listUserActivity).mockResolvedValue([]);
});
afterEach(() => vi.unstubAllEnvs());

test("anonymous and client are refused before any read", async () => {
  for (const user of [null, profiles.client, profiles.operator]) {
    await expect(caller(user).journal()).rejects.toMatchObject({ code: user ? "FORBIDDEN" : "UNAUTHORIZED" });
    await expect(caller(user).journal({ userId: user?.id, event: "login", limit: 50 })).rejects.toMatchObject({
      code: user ? "FORBIDDEN" : "UNAUTHORIZED",
    });
  }
  expect(listUserActivity).not.toHaveBeenCalled();
});

test("operator (inventory role) has no journal access, even with its own id", async () => {
  await expect(caller(profiles.operator).journal({ userId: OPERATOR })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(listUserActivity).not.toHaveBeenCalled();
});

test("a regular administrator is scoped to self and cannot name another account", async () => {
  await expect(caller(profiles.admin).journal({ userId: SUPER })).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(caller(profiles.admin).journal({ userId: CLIENT })).rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(listUserActivity).not.toHaveBeenCalled();

  await caller(profiles.admin).journal({ event: "login", limit: 50 });
  expect(listUserActivity).toHaveBeenCalledWith({ userId: ADMIN, event: "login", limit: 51 });
  // Son propre identifiant en filtre reste dans sa portée, sans élargir.
  await caller(profiles.admin).journal({ userId: ADMIN, limit: 10 });
  expect(listUserActivity).toHaveBeenLastCalledWith({ userId: ADMIN, event: undefined, limit: 11 });
});

test("the super administrator reads all accounts and may filter one account", async () => {
  await caller(profiles.superAdmin).journal({ limit: 50 });
  expect(listUserActivity).toHaveBeenCalledWith({ userId: undefined, event: undefined, limit: 51 });

  await caller(profiles.superAdmin).journal({ userId: CLIENT, event: "loginFailed", limit: 50 });
  expect(listUserActivity).toHaveBeenLastCalledWith({ userId: CLIENT, event: "loginFailed", limit: 51 });
});

test("a viewerId that is not the session's own account is refused", async () => {
  await expect(caller(profiles.superAdmin).journal({ viewerId: ADMIN, limit: 50 }))
    .rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(caller(profiles.admin).journal({ viewerId: CLIENT, limit: 50 }))
    .rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(listUserActivity).not.toHaveBeenCalled();

  const selection = { viewerId: SUPER, userId: CLIENT, event: "login" as const, limit: 50 };
  await expect(caller(profiles.superAdmin).journal(selection)).resolves.toMatchObject({ scope: "all", selection });
});

test("the account switch is a fresh scope: a page from the previous account never matches the new selection", async () => {
  // Une page lue pour SUPER (portée « all ») ne peut pas être servie à un
  // admin ordinaire ni à un client : la réponse porte la sélection demandée.
  const superPage = await caller(profiles.superAdmin).journal({ viewerId: SUPER, userId: CLIENT, limit: 50 });
  expect(superPage.selection).toEqual({ viewerId: SUPER, userId: CLIENT, limit: 50 });

  await expect(caller(profiles.admin).journal({ viewerId: ADMIN, userId: CLIENT, limit: 50 }))
    .rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(caller(profiles.client).journal({ viewerId: CLIENT, limit: 50 }))
    .rejects.toMatchObject({ code: "FORBIDDEN" });
});

test("a cursor cannot be borrowed from another account or another event", async () => {
  const otherEvent = row(OTHER_CLIENT, ADMIN, "logout");
  // Le curseur est lié à la portée : l'API transmet l'identifiant, la requête
  // SQL le résout dans la même portée (vérifié par user-activity-db.test.ts).
  await caller(profiles.admin).journal({ afterId: otherEvent.id, event: "login", limit: 50 });
  expect(listUserActivity).toHaveBeenCalledWith({
    userId: ADMIN, event: "login", limit: 51, afterId: otherEvent.id,
  });
  // Un identifiant qui n'est pas un UUID est refusé avant toute lecture.
  vi.mocked(listUserActivity).mockClear();
  await expect(caller(profiles.admin).journal({ afterId: "not-a-uuid" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(listUserActivity).not.toHaveBeenCalled();
});

test("period bounds are validated before any read and an inverted period is refused", async () => {
  const from = "2026-12-01T00:00:00.000Z";
  const before = "2027-01-01T00:00:00.000Z";
  await expect(caller(profiles.superAdmin).journal({ from: before, before: from }))
    .rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(caller(profiles.superAdmin).journal({ from: "2026-12-01" }))
    .rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(listUserActivity).not.toHaveBeenCalled();

  await caller(profiles.superAdmin).journal({ from, before, limit: 2 });
  expect(listUserActivity).toHaveBeenCalledWith({
    userId: undefined, event: undefined, limit: 3, from, before,
  });
});

test("the security journal is limited to the holder, re-read on every call", async () => {
  await expect(securityCaller(null).list({ userId: CLIENT })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  for (const profile of [profiles.client, profiles.operator, profiles.admin]) {
    await expect(securityCaller(profile).list({ userId: CLIENT })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(securityReads.count).toBe(0);
  }
  // Rôle « super_admin » sans identifiant titulaire : refusé comme les autres.
  await expect(securityCaller({ id: ADMIN, role: "super_admin" }).list({ userId: CLIENT }))
    .rejects.toMatchObject({ code: "FORBIDDEN" });
  expect(securityReads.count).toBe(0);
  // Le titulaire, lui, obtient sa lecture (bornée à 50 lignes).
  await expect(securityCaller(profiles.superAdmin).list({ userId: CLIENT })).resolves.toMatchObject({ rows: [], nextOffset: null });
  expect(securityReads.count).toBe(1);
});

test("the holder loses the security journal as soon as the configured id changes", async () => {
  // Le titulaire change : la configuration désigne un autre identifiant. Le
  // compte SUPER reste administrateur, mais perd le journal de sécurité sans
  // changement de rôle, relu à chaque appel.
  vi.stubEnv("SUPER_ADMIN_ID", ADMIN);
  await expect(securityCaller(profiles.superAdmin).list({ userId: CLIENT }))
    .rejects.toMatchObject({ code: "FORBIDDEN" });
  // Et le nouveau titulaire (profil admin, identifiant configuré) est admis.
  await expect(securityCaller(profiles.admin).list({ userId: CLIENT })).resolves.toBeTruthy();
});
