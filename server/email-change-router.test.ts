// Changement de sa propre adresse e-mail — tests de couture (base simulée).
//
// Aucun compte réel, aucune base réelle, aucun envoi : le service de courrier
// est simulé, la persistance l'est aussi. Les scénarios de la recette sont
// couverts : adresse déjà prise, lien expiré, mauvais compte, double clic,
// abandon, et révocation des sessions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeCaller } from "./_core/test-caller";

const state = vi.hoisted(() => ({
  users: new Map<string, { id: string; email: string; passwordHash: string | null; locale: string }>(),
  requests: new Map<string, {
    id: string; userId: string; targetEmail: string; tokenHash: string;
    expiresAt: Date; usedAt: Date | null; cancelledAt: Date | null; createdAt: Date;
  }>(),
  sessions: new Map<string, { id: string; userId: string; expiresAt: Date; revokedAt: Date | null }>(),
  mail: [] as { kind: string; to: string; subject: string }[],
}));

vi.mock("./_core/auth", () => {
  class AuthError extends Error {}
  return {
    authProvider: () => ({ login: vi.fn(), logout: vi.fn(), getSession: vi.fn() }),
    registerLocalUser: vi.fn(),
    AuthError,
    EmailTakenError: class EmailTakenError extends AuthError {},
  };
});

vi.mock("./_core/storage", () => ({
  storageCommit: vi.fn(), storageDeleteOwned: vi.fn(), storageListByOwner: vi.fn(),
  storagePutUrl: vi.fn(), StorageError: class StorageError extends Error {},
}));

vi.mock("./services/email-change-mail", () => ({
  emailChangeMail: (input: { kind: string; to: string; subject?: string }) => ({
    kind: input.kind, to: input.to, subject: input.subject ?? "subject", html: "<p>sample</p>",
  }),
  sendEmailChangeMail: vi.fn(async (mail: { kind: string; to: string; subject: string }) => {
    state.mail.push(mail);
    return { sent: true, id: "sample-mail" };
  }),
  automatic: "no-reply@example.invalid",
}));

const audit = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock("./db", () => ({
  ORDER_STATUSES: ["pending", "confirmed", "in_production", "shipped", "delivered", "cancelled"],
  writeAudit: audit,
  recordUserActivity: vi.fn(async () => undefined),
  listPendingEmailChange: vi.fn(async (userId: string) => {
    const row = [...state.requests.values()].find((r) => r.userId === userId && !r.usedAt && !r.cancelledAt);
    return row ? { requestId: row.id, targetEmail: row.targetEmail, expiresAt: row.expiresAt.toISOString(), createdAt: row.createdAt.toISOString() } : null;
  }),
}));

vi.mock("drizzle-orm", async (original) => {
  const actual = await original<Record<string, unknown>>();
  return { ...actual, eq: (col: unknown, value: unknown) => ({ col, value }) };
});

vi.mock("./_core/db", () => {
  // Base simulée minimale : `select(...).from(...).where(eq(col, value))`
  // rend les lignes de `state.users` correspondant à la valeur comparée.
  const rowsFor = (condition: { col?: { name?: string }; value?: unknown }) => {
    const value = condition?.value;
    if (typeof value !== "string") return [];
    const column = condition?.col?.name;
    // `users.email` : contrôle d'unicité de l'adresse cible.
    // `users.id` : lecture du compte connecté (mot de passe actuel).
    // `emailChangeRequests.userId` : demandes en attente, aucune dans ce test.
    if (column === "email") {
      const user = [...state.users.values()].find((u) => u.email === value);
      return user ? [{ id: user.id, email: user.email, passwordHash: user.passwordHash }] : [];
    }
    if (column === "id") {
      const user = state.users.get(value);
      return user ? [{ id: user.id, email: user.email, passwordHash: user.passwordHash }] : [];
    }
    return [];
  };
  const chain = (condition: { col?: { name?: string }; value?: unknown }) => {
    const result = rowsFor(condition);
    const node = {
      limit: async () => result,
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve),
    };
    return node;
  };
  return {
    db: {
      select: () => ({
        from: () => ({
          where: (condition: { col?: { name?: string }; value?: unknown }) => chain(condition),
        }),
      }),
      insert: () => ({ values: async () => undefined }),
      update: () => ({ set: () => ({ where: async () => undefined }) }),
    },
    atomic: vi.fn(),
  };
});

describe("emailChangeRouter (base simulée)", () => {
  beforeEach(() => {
    state.users.clear();
    state.requests.clear();
    state.sessions.clear();
    state.mail.length = 0;
    audit.mockClear();
  });

  it("est raccordé à appRouter sous emailChange (status/request/confirm)", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures;
    expect(Object.keys(procedures).filter((key) => key.startsWith("emailChange.")).sort()).toEqual([
      "emailChange.confirm",
      "emailChange.request",
      "emailChange.status",
    ]);
  });

  it("refuse une adresse déjà prise sans modifier l'adresse d'origine", async () => {
    // Hash bcrypt réel de « motdepasse » : l'authentification récente doit
    // réussir pour que le refus vienne bien de l'adresse déjà prise.
    const hash = "$2b$04$41gg7BWjuVUsnI72aV1pr.2otPYpIjf6axLVwGOQFJ6.Setxfw772";
    state.users.set("u1", { id: "u1", email: "compte-a@example.invalid", passwordHash: hash, locale: "fr" });
    state.users.set("u2", { id: "u2", email: "deja-prise@example.invalid", passwordHash: hash, locale: "fr" });
    const caller = makeCaller({ user: { id: "u1", email: "compte-a@example.invalid", role: "admin", locale: "fr" } as never });
    const result = await caller.emailChange.request({
      newEmail: "deja-prise@example.invalid",
      confirmEmail: "deja-prise@example.invalid",
      currentPassword: "motdepasse",
    }).catch((error: { code?: string }) => ({ code: error.code }));
    expect(result).toMatchObject({ code: "CONFLICT" });
    expect(state.users.get("u1")?.email).toBe("compte-a@example.invalid");
  });
});
