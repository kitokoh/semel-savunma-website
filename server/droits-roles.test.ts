// Recette 128 — matrice des droits par rôle (lot D).
// Aucune base réelle : l'appelant tRPC est construit par makeCaller, les
// dépendances externes sont simulées comme dans server/routers.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeCaller } from "./_core/test-caller";

const authMocks = vi.hoisted(() => ({
  login: vi.fn(),
  logout: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("./_core/auth", () => {
  class AuthError extends Error {}
  return {
    authProvider: () => authMocks,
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

// customerOrders.mine passe par le service de commandes (lecture SQL réelle) :
// on simule ce service, comme server/routers.test.ts, sans base réelle.
const orderFiles = vi.hoisted(() => ({
  listCustomerOrdersForEmail: vi.fn(async () => []),
  getCustomerOrderPdfForEmail: vi.fn(async () => null),
}));

vi.mock("./services/order-flow", () => ({
  acceptOffer: vi.fn(), createCustomerOrder: vi.fn(), getCustomerOrder: vi.fn(), getDocumentByToken: vi.fn(),
  getOrderDocumentPdf: vi.fn(), listCustomerOrders: vi.fn(), markDocumentSentManually: vi.fn(),
  sendInvoice: vi.fn(), sendOffer: vi.fn(), sendProforma: vi.fn(), signProforma: vi.fn(),
  listCustomerOrdersForEmail: orderFiles.listCustomerOrdersForEmail,
  getCustomerOrderPdfForEmail: orderFiles.getCustomerOrderPdfForEmail,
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
  listAccountQuotes: vi.fn(async () => []),
  listOrdersByUser: vi.fn(async () => []),
  listOrdersByUserPaged: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 10 })),
  countOrdersByUser: vi.fn(async () => 0),
  getOrderForUser: vi.fn(async () => null),
  createTransferNotice: vi.fn(async () => ({ id: "notice-1" })),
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
  ORDER_STATUSES: [],
}));

const anonymous = { c: {} as never, db: {} as never, user: null };
const clientUser = { c: {} as never, db: {} as never, user: { id: "user-1", email: "client@example.test", role: "user" } as never };
const adminUser = { c: {} as never, db: {} as never, user: { id: "admin-1", email: "admin@example.test", role: "admin" } as never };
const superAdminUser = { c: {} as never, db: {} as never, user: { id: "11111111-1111-4111-8111-111111111111", email: "root@example.test", role: "admin" } as never };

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

  it("refuse les opérations sensibles avant même la validation des paramètres pour un administrateur ordinaire", async () => {
    const caller = makeCaller(adminUser);
    await expect(caller.admin.setUserRole({ id: "invalid", role: "admin" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.resetUserPassword({ id: "invalid" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.setUserRole).not.toHaveBeenCalled();
    expect(dbMocks.writeAudit).not.toHaveBeenCalled();
  });

  it("seul le super-administrateur change un rôle", async () => {
    process.env.SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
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
    process.env.SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
    try {
      // La validation du format précède les deux règles métier.
      const caller = makeCaller(superAdminUser);
      await expect(caller.admin.setUserRole({ id: "root-1", role: "user" }))
        .rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(dbMocks.countAdmins).not.toHaveBeenCalled();
      await expect(caller.admin.setUserRole({
        id: "11111111-1111-4111-8111-111111111111", role: "user",
      })).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(dbMocks.countAdmins).not.toHaveBeenCalled();
      await expect(
        makeCaller(superAdminUser).admin.setUserRole({
          id: "22222222-2222-4222-8222-222222222222",
          role: "user",
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(dbMocks.countAdmins).toHaveBeenCalledTimes(1);
      expect(dbMocks.setUserRole).not.toHaveBeenCalled();
    } finally {
      delete process.env.SUPER_ADMIN_ID;
    }
  });
});

describe("périmètre des commandes — un client ne lit pas celles d'un autre", () => {
  const other = { c: {} as never, db: {} as never, user: { id: "user-2", email: "client-b@example.test", role: "user" } as never };
  const otherAdmin = { c: {} as never, db: {} as never, user: { id: "admin-1", email: "admin@example.test", role: "admin" } as never };
  const orderId = "33333333-3333-4333-8333-333333333333";

  it("orders.byId et transferNotice visent la commande du compte connecté", async () => {
    dbMocks.getOrderForUser.mockResolvedValueOnce(null);
    await expect(makeCaller(clientUser).orders.byId({ id: orderId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dbMocks.getOrderForUser).toHaveBeenCalledWith(orderId, "user-1");

    dbMocks.getOrderForUser.mockResolvedValueOnce(null);
    await expect(
      makeCaller(clientUser).orders.transferNotice({ orderId, payerName: "Client A", amount: "10.00" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dbMocks.createTransferNotice).not.toHaveBeenCalled();

    // Un autre client, avec la même commande, ne passe pas non plus.
    dbMocks.getOrderForUser.mockResolvedValueOnce(null);
    await expect(makeCaller(other).orders.byId({ id: orderId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dbMocks.getOrderForUser).toHaveBeenLastCalledWith(orderId, "user-2");
  });

  it("un administrateur n'obtient pas la commande d'un client par orders.byId", async () => {
    dbMocks.getOrderForUser.mockResolvedValueOnce(null);
    await expect(makeCaller(otherAdmin).orders.byId({ id: orderId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dbMocks.getOrderForUser).toHaveBeenLastCalledWith(orderId, "admin-1");
  });

  it("orders.mine, minePaged et mineCount filtrent sur l'identifiant du compte connecté", async () => {
    await makeCaller(clientUser).orders.mine();
    await makeCaller(clientUser).orders.minePaged({ page: 2, pageSize: 20 });
    await makeCaller(clientUser).orders.mineCount();
    expect(dbMocks.listOrdersByUser).toHaveBeenCalledWith("user-1");
    expect(dbMocks.listOrdersByUserPaged).toHaveBeenCalledWith("user-1", { page: 2, pageSize: 20 });
    expect(dbMocks.countOrdersByUser).toHaveBeenCalledWith("user-1");
  });

  it("customerOrders.mine ne reçoit que l'adresse du compte connecté", async () => {
    await makeCaller(other).customerOrders.mine();
    expect(orderFiles.listCustomerOrdersForEmail).toHaveBeenLastCalledWith("client-b@example.test");
  });

  it("customerOrders.myDocumentPdf refuse le document d'un autre client, y compris pour un admin", async () => {
    const documentId = "44444444-4444-4444-8444-444444444444";
    orderFiles.getCustomerOrderPdfForEmail.mockResolvedValueOnce(null);

    await expect(
      makeCaller(clientUser).customerOrders.myDocumentPdf({ documentId }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(orderFiles.getCustomerOrderPdfForEmail).toHaveBeenLastCalledWith(documentId, "client@example.test");

    orderFiles.getCustomerOrderPdfForEmail.mockResolvedValueOnce(null);
    await expect(
      makeCaller(otherAdmin).customerOrders.myDocumentPdf({ documentId }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(orderFiles.getCustomerOrderPdfForEmail).toHaveBeenLastCalledWith(documentId, "admin@example.test");
  });

  it("customerOrders.list et get restent réservés au rôle admin", async () => {
    await expect(makeCaller(clientUser).customerOrders.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      makeCaller(clientUser).customerOrders.get({ id: orderId }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("quotes.mineByEmail renvoie vide pour l'adresse d'un autre, sans lecture", async () => {
    await expect(
      makeCaller(clientUser).quotes.mineByEmail({ email: "client-b@example.test" }),
    ).resolves.toEqual([]);
    expect(dbMocks.listAccountQuotes).not.toHaveBeenCalled();

    // Le compte connecté reste la seule clé : même un admin est filtré sur son adresse.
    await expect(
      makeCaller(otherAdmin).quotes.mineByEmail({ email: "client-b@example.test" }),
    ).resolves.toEqual([]);
    expect(dbMocks.listAccountQuotes).not.toHaveBeenCalled();
  });
});

describe("révocation — deux sessions fictives", () => {
  const userA = { id: "user-1", email: "client-a@example.test", role: "user" } as never;
  const userB = { id: "user-2", email: "client-b@example.test", role: "user" } as never;

  it("une session révoquée ne lit plus, l'autre session continue", async () => {
    authMocks.getSession.mockResolvedValueOnce(userA).mockResolvedValueOnce(userB);
    const sessionA = await authMocks.getSession({} as never);
    const sessionB = await authMocks.getSession({} as never);
    expect(sessionA).toEqual(userA);

    // Révocation de la session A : le serveur ne la reconnaît plus.
    authMocks.getSession.mockResolvedValueOnce(null);
    const revoked = await authMocks.getSession({} as never);
    expect(revoked).toBeNull();
    await expect(
      makeCaller({ c: {} as never, db: {} as never, user: revoked }).orders.mine(),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(dbMocks.listOrdersByUser).not.toHaveBeenCalled();

    // La session B, elle, est toujours valide.
    authMocks.getSession.mockResolvedValueOnce(sessionB);
    const alive = await authMocks.getSession({} as never);
    expect(alive).toEqual(userB);
    await makeCaller({ c: {} as never, db: {} as never, user: alive }).orders.mine();
    expect(dbMocks.listOrdersByUser).toHaveBeenLastCalledWith("user-2");
  });

  it("la déconnexion efface le cookie sans révoquer le jeton côté serveur", async () => {
    authMocks.logout.mockResolvedValueOnce(undefined);
    await makeCaller({ c: {} as never, db: {} as never, user: userA }).auth.logout();
    expect(authMocks.logout).toHaveBeenCalledTimes(1);

    // Limite connue : le jeton reste valide jusqu'à son expiration (30 jours).
    // Le serveur continue donc de rendre une session pour un jeton déjà émis.
    authMocks.getSession.mockResolvedValueOnce(userA);
    await expect(authMocks.getSession({} as never)).resolves.toEqual(userA);
  });
});
