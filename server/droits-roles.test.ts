// Recette 128 — matrice des droits par rôle (lot D).
// Aucune base réelle : l'appelant tRPC est construit par makeCaller, les
// dépendances externes sont simulées comme dans server/routers.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeCaller } from "./_core/test-caller";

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
  storageCommit: vi.fn(),
  storageDeleteOwned: vi.fn(),
  storageListByOwner: vi.fn(),
  storagePutUrl: vi.fn(),
  StorageError: class StorageError extends Error {},
}));

// routers.ts lit la table `users` via _core/db (drizzle) pour la garde
// « dernier administrateur » ; on simule cette lecture, sans base réelle.
vi.mock("./_core/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => drizzleSelect.target,
        }),
      }),
    }),
  },
  atomic: vi.fn(),
}));

vi.mock("./services/email", () => ({
  sendCustomerQuotation: vi.fn(async () => ({ sent: false })),
  emailConfigured: () => false,
  emailDeliveryStatus: vi.fn(async () => ({ configured: false })),
  quoteRecipient: () => "info@example.test",
  sendQuoteNotification: vi.fn(async () => ({ sent: false, reason: "not_configured" })),
  sendOrderStatusEmail: vi.fn(async () => ({ sent: false, reason: "not_configured" })),
}));

const inventoryRole = vi.hoisted(() => vi.fn<() => Promise<string | null>>());
const dbMocks = vi.hoisted(() => ({
  listInventoryBalances: vi.fn(async () => []),
  listInventoryAccess: vi.fn(async () => []),
  applyInventoryOperation: vi.fn(async () => ({ movementId: "11111111-1111-4111-8111-111111111111" })),
  registerPushDevice: vi.fn(async () => ({ ok: true })),
  listUsersAdmin: vi.fn(async () => []),
  countAdmins: vi.fn(async () => 1),
  setUserRole: vi.fn(async (id: string, role: string) => ({ id, role, email: "x@example.test" })),
  writeAudit: vi.fn(async () => undefined),
  recordUserActivity: vi.fn(async () => undefined),
  listInventoryAccessForUser: vi.fn(async () => null),
}));

// La procédure setUserRole lit la ligne `users` directement (drizzle) pour
// savoir si la cible est le dernier administrateur : on simule cette lecture.
const drizzleSelect = vi.hoisted(() => ({
  target: [{ id: "22222222-2222-4222-8222-222222222222", role: "admin" }] as { id: string; role: string }[],
}));

vi.mock("./db", () => ({
  ...dbMocks,
  inventoryRoleForUser: inventoryRole,
  getQuoteById: vi.fn(async () => null),
  getQuoteRequestedParts: vi.fn(async () => []),
  saveQuoteResponse: vi.fn(async () => ({})),
  markQuotationEmail: vi.fn(),
  findUserIdByEmail: vi.fn(async () => null),
  unregisterPushDevice: vi.fn(async () => ({ ok: true })),
  listAccountQuotes: vi.fn(async () => []),
  listCustomerOrdersForEmail: vi.fn(async () => []),
  getCustomerOrderPdfForEmail: vi.fn(async () => null),
  ORDER_STATUSES: [],
}));

const anonymous = { c: {} as never, db: {} as never, user: null };
const clientUser = { c: {} as never, db: {} as never, user: { id: "user-1", email: "client@example.test", role: "user" } as never };
const adminUser = { c: {} as never, db: {} as never, user: { id: "admin-1", email: "admin@example.test", role: "admin" } as never };
const superAdminUser = { c: {} as never, db: {} as never, user: { id: "root-1", email: "root@example.test", role: "admin" } as never };

const movement = {
  operationId: "11111111-1111-4111-8111-111111111111",
  productId: "22222222-2222-4222-8222-222222222222",
  action: "receipt" as const,
  quantity: 1,
  note: "recette",
};

beforeEach(() => {
  vi.clearAllMocks();
  inventoryRole.mockResolvedValue(null);
});

describe("matrice des droits — magasin", () => {
  it.each([
    ["client", clientUser, null, "FORBIDDEN"],
    ["lecture seule", clientUser, "viewer", null],
    ["opérateur", clientUser, "operator", null],
    ["responsable", clientUser, "manager", null],
    ["administrateur", adminUser, null, null],
  ] as const)("%s : lecture, écriture, autorisations", async (name, context, role, denied) => {
    inventoryRole.mockResolvedValue(role);
    const api = makeCaller(context).inventory;

    if (denied) {
      await expect(api.balances({})).rejects.toMatchObject({ code: denied });
      await expect(api.record(movement)).rejects.toMatchObject({ code: denied });
      await expect(api.access()).rejects.toMatchObject({ code: denied });
      expect(dbMocks.listInventoryBalances).not.toHaveBeenCalled();
      expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
      expect(dbMocks.listInventoryAccess).not.toHaveBeenCalled();
      return;
    }

    await expect(api.balances({ offset: 200 })).resolves.toEqual([]);
    expect(dbMocks.listInventoryBalances).toHaveBeenCalledWith(undefined, 150, 200);

    if (role === "viewer") {
      await expect(api.record(movement)).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
      await expect(api.access()).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(dbMocks.listInventoryAccess).not.toHaveBeenCalled();
    } else {
      await expect(api.record(movement)).resolves.toHaveProperty("movementId");
      expect(dbMocks.applyInventoryOperation).toHaveBeenCalled();
    }

    if (role === "manager" || name === "administrateur") {
      await expect(api.access()).resolves.toEqual([]);
    } else {
      await expect(api.access()).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  });

  it("sans session, toute procédure protégée est UNAUTHORIZED", async () => {
    const api = makeCaller(anonymous).inventory;
    await expect(api.balances({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.record(movement)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("relit le rôle à chaque appel : un retrait coupe l'accès immédiatement", async () => {
    inventoryRole.mockResolvedValueOnce("operator").mockResolvedValue(null);
    const api = makeCaller(clientUser).inventory;
    await expect(api.me()).resolves.toMatchObject({ role: "operator" });
    await expect(api.record(movement)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
  });

  it("un client n'inscrit pas d'appareil Stock, un administrateur n'inscrit pas d'appareil Client", async () => {
    // Les procédures d'appareil sont sous authRouter (routers.ts l. 136).
    await expect(
      makeCaller(clientUser).auth.registerPushDevice({ token: "token-de-test-1234", app: "stock" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      makeCaller(adminUser).auth.registerPushDevice({ token: "token-de-test-1234", app: "client" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.registerPushDevice).not.toHaveBeenCalled();

    inventoryRole.mockResolvedValue("operator");
    await expect(
      makeCaller(clientUser).auth.registerPushDevice({ token: "token-de-test-1234", app: "stock" }),
    ).resolves.toMatchObject({ ok: true });
  });
});

describe("matrice des droits — administration", () => {
  it("la liste des utilisateurs et les privilèges sont réservés aux administrateurs", async () => {
    await expect(makeCaller(clientUser).admin.users()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(makeCaller(clientUser).admin.privileges()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(makeCaller(adminUser).admin.users()).resolves.toEqual([]);
    await expect(makeCaller(adminUser).admin.privileges()).resolves.toMatchObject({ superAdmin: false });
  });

  it("seul le super-administrateur change un rôle", async () => {
    process.env.SUPER_ADMIN_ID = "root-1";
    try {
      await expect(
        makeCaller(adminUser).admin.setUserRole({ id: "22222222-2222-4222-8222-222222222222", role: "admin" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(dbMocks.setUserRole).not.toHaveBeenCalled();

      await expect(
        makeCaller(superAdminUser).admin.setUserRole({ id: "22222222-2222-4222-8222-222222222222", role: "admin" }),
      ).resolves.toMatchObject({ role: "admin" });
      expect(dbMocks.setUserRole).toHaveBeenCalledWith("22222222-2222-4222-8222-222222222222", "admin");
      expect(dbMocks.writeAudit).toHaveBeenCalledWith(
        expect.objectContaining({ action: "user.role", after: { role: "admin" } }),
      );
    } finally {
      delete process.env.SUPER_ADMIN_ID;
    }
  });

  it("le super-administrateur ne peut pas être rétrogradé, ni le dernier admin", async () => {
    process.env.SUPER_ADMIN_ID = "root-1";
    try {
      // Constat de recette : la garde « dernier administrateur » (compteur à 1)
      // passe avant la garde « super-administrateur » ; la réponse est donc
      // BAD_REQUEST et non FORBIDDEN. Dans les deux cas rien n'est écrit.
      await expect(
        makeCaller(superAdminUser).admin.setUserRole({ id: "root-1", role: "user" }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(
        makeCaller(superAdminUser).admin.setUserRole({
          id: "22222222-2222-4222-8222-222222222222",
          role: "user",
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(dbMocks.setUserRole).not.toHaveBeenCalled();
    } finally {
      delete process.env.SUPER_ADMIN_ID;
    }
  });
});
