// Recette 128 — lot D · Droits et révocation (#128, P0).
//
// Deux sessions actives sont simulées (session A : administratrice ; session B :
// cliente). On révoque le rôle administrateur de A puis son droit magasin, et on
// vérifie qu'une requête suivante ne rend plus aucune donnée privée : ni liste
// d'utilisateurs, ni statistiques, ni journal d'audit, ni stock, ni
// autorisations magasin, ni commande d'un client.
//
// Le contexte de requête est reconstruit à chaque appel comme le fait
// `createContext` (server/_core/context.ts) : `authProvider().getSession(c)`
// relit la ligne `users` à chaque requête (le JWT ne porte pas le rôle). Le
// fournisseur de session est simulé ici ; aucune base réelle, aucun compte réel,
// aucun secret, aucune donnée de production.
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
// « dernier administrateur » : lecture simulée, sans base réelle.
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

const drizzleSelect = vi.hoisted(() => ({
  target: [{ id: "admin-1", role: "admin" }] as { id: string; role: string }[],
}));

vi.mock("./services/order-flow", () => ({
  acceptOffer: vi.fn(), createCustomerOrder: vi.fn(), getCustomerOrder: vi.fn(), getDocumentByToken: vi.fn(),
  getOrderDocumentPdf: vi.fn(), listCustomerOrders: vi.fn(), markDocumentSentManually: vi.fn(),
  sendInvoice: vi.fn(), sendOffer: vi.fn(), sendProforma: vi.fn(), signProforma: vi.fn(),
  listCustomerOrdersForEmail: vi.fn(async () => []),
  getCustomerOrderPdfForEmail: vi.fn(async () => null),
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
  countAdmins: vi.fn(async () => 2),
  setUserRole: vi.fn(async (id: string, role: string) => ({ id, role, email: "admin@example.test" })),
  writeAudit: vi.fn(async () => undefined),
  recordUserActivity: vi.fn(async () => undefined),
  listInventoryAccessForUser: vi.fn(async () => null),
  listAccountQuotes: vi.fn(async () => []),
  listOrdersByUser: vi.fn(async () => []),
  listOrdersByUserPaged: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 10 })),
  countOrdersByUser: vi.fn(async () => 0),
  getOrderForUser: vi.fn(async () => null),
  createTransferNotice: vi.fn(async () => ({ id: "notice-1" })),
  getAdminAnalytics: vi.fn(async () => ({ users: 0 })),
  listAudit: vi.fn(async () => []),
  revokeInventoryAccess: vi.fn(async () => true),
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

// ── Deux sessions actives, simulées ─────────────────────────────────────────
// A : administratrice (`users.role = admin`). B : cliente (`users.role = user`).
const sessionA = { id: "admin-1", email: "admin@example.test", name: "Admin Test", locale: "fr", role: "admin" };
const sessionB = { id: "client-2", email: "client-b@example.test", name: "Client B", locale: "fr", role: "user" };

/** Contexte d'une requête : le fournisseur de session est relu, comme
 *  `createContext` le fait pour chaque appel HTTP. */
async function requestContext() {
  const user = await authMocks.getSession({} as never);
  return { c: {} as never, db: {} as never, user };
}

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

describe("128 lot D — révocation du rôle administrateur (session A)", () => {
  it("preuve — avant révocation, l'administratrice lit les données privées d'administration", async () => {
    authMocks.getSession.mockResolvedValue(sessionA);
    const ctx = await requestContext();
    expect(ctx.user).toEqual(sessionA);

    const api = makeCaller(ctx);
    await expect(api.admin.users()).resolves.toEqual([]);
    await expect(api.admin.privileges()).resolves.toMatchObject({ superAdmin: false });
    await expect(api.admin.analytics()).resolves.toEqual({ users: 0 });
    await expect(api.admin.audit()).resolves.toEqual([]);
    expect(dbMocks.listUsersAdmin).toHaveBeenCalledTimes(1);
    expect(dbMocks.getAdminAnalytics).toHaveBeenCalledTimes(1);
    expect(dbMocks.listAudit).toHaveBeenCalledTimes(1);
  });

  it("preuve — après révocation du rôle administrateur, la requête suivante ne renvoie plus aucune donnée privée", async () => {
    // Révocation : la ligne `users` de A n'est plus `admin`. `getSession` relit
    // cette ligne à chaque requête ; le JWT ne porte pas le rôle.
    authMocks.getSession.mockResolvedValue({ ...sessionA, role: "user" });
    const ctx = await requestContext();
    expect(ctx.user).toMatchObject({ id: "admin-1", role: "user" });

    const api = makeCaller(ctx);
    // Aucune donnée d'administration n'est servie, et aucune lecture n'a lieu.
    await expect(api.admin.users()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.admin.privileges()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.admin.analytics()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.admin.audit()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.listUsersAdmin).not.toHaveBeenCalled();
    expect(dbMocks.getAdminAnalytics).not.toHaveBeenCalled();
    expect(dbMocks.listAudit).not.toHaveBeenCalled();
  });

  it("preuve — le rôle magasin implicite tombe avec le rôle administrateur", async () => {
    // Sans rôle administrateur ni ligne `inventory_access`, l'ex-admin n'a plus
    // aucun accès au magasin : le `manager` implicite venait du rôle `admin`.
    inventoryRole.mockResolvedValue(null);
    authMocks.getSession.mockResolvedValue({ ...sessionA, role: "user" });
    const api = makeCaller(await requestContext()).inventory;

    await expect(api.me()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.balances({})).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.access()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.record(movement)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.listInventoryBalances).not.toHaveBeenCalled();
    expect(dbMocks.listInventoryAccess).not.toHaveBeenCalled();
    expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
  });

  it("preuve — un rétrogradage ne laisse pas non plus passer l'inscription d'un appareil Stock", async () => {
    authMocks.getSession.mockResolvedValue({ ...sessionA, role: "user" });
    await expect(
      makeCaller(await requestContext()).auth.registerPushDevice({ token: "token-de-test-1234", app: "stock" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.registerPushDevice).not.toHaveBeenCalled();
  });

  it("preuve — la révocation n'atteint pas l'autre session : B reste cliente et valide", async () => {
    authMocks.getSession.mockResolvedValueOnce(sessionB);
    const ctxB = await requestContext();
    expect(ctxB.user).toEqual(sessionB);

    const api = makeCaller(ctxB);
    await api.orders.mine();
    expect(dbMocks.listOrdersByUser).toHaveBeenCalledWith("client-2");
    await expect(api.admin.users()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("128 lot D — révocation du droit magasin (session A puis session B)", () => {
  it("preuve — avant révocation, la responsable magasin (admin) lit le stock et les autorisations", async () => {
    authMocks.getSession.mockResolvedValue(sessionA);
    const api = makeCaller(await requestContext()).inventory;

    await expect(api.balances({ offset: 200 })).resolves.toEqual([]);
    expect(dbMocks.listInventoryBalances).toHaveBeenCalledWith(undefined, 150, 200);
    await expect(api.access()).resolves.toEqual([]);
    await expect(api.record(movement)).resolves.toHaveProperty("movementId");
    expect(dbMocks.applyInventoryOperation).toHaveBeenCalledTimes(1);
  });

  it("preuve — droit magasin révoqué pour A : la requête suivante ne rend plus aucune donnée de stock", async () => {
    // Révocation du droit : `inventory_access` ne porte plus de rôle pour A,
    // et A n'est plus administratrice. `inventoryRoleForUser` relit à chaque appel.
    inventoryRole.mockResolvedValue(null);
    authMocks.getSession.mockResolvedValue({ ...sessionA, role: "user" });
    const api = makeCaller(await requestContext()).inventory;

    await expect(api.balances({})).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.movements({ limit: 50 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.access()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.grantAccess({ email: "client-b@example.test", role: "viewer" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(api.revokeAccess({ id: "55555555-5555-4555-8555-555555555555" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(dbMocks.listInventoryBalances).not.toHaveBeenCalled();
    expect(dbMocks.listInventoryAccess).not.toHaveBeenCalled();
    expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
    expect(dbMocks.revokeInventoryAccess).not.toHaveBeenCalled();
  });

  it("preuve — un droit magasin retiré à B entre deux requêtes coupe l'accès sans toucher au rôle de compte", async () => {
    // B est `operator`, puis son droit est retiré : son compte reste `user`,
    // mais le magasin refuse la requête suivante.
    inventoryRole.mockResolvedValueOnce("operator").mockResolvedValue(null);
    authMocks.getSession.mockResolvedValue(sessionB);
    const api = makeCaller(await requestContext()).inventory;

    await expect(api.me()).resolves.toMatchObject({ role: "operator" });
    await expect(api.balances({})).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.listInventoryBalances).not.toHaveBeenCalled();
  });

  it("preuve — la cliente B ne lit jamais les données privées d'administration, avec ou sans droit magasin", async () => {
    authMocks.getSession.mockResolvedValue(sessionB);
    const api = makeCaller(await requestContext());
    await expect(api.admin.users()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.admin.analytics()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.admin.audit()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.listUsersAdmin).not.toHaveBeenCalled();
    expect(dbMocks.getAdminAnalytics).not.toHaveBeenCalled();
    expect(dbMocks.listAudit).not.toHaveBeenCalled();
  });

  it("preuve — une session dont le jeton n'est plus reconnu ne lit plus rien", async () => {
    authMocks.getSession.mockResolvedValue(null);
    const ctx = await requestContext();
    expect(ctx.user).toBeNull();
    const api = makeCaller(ctx);

    await expect(api.orders.mine()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.admin.users()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(api.inventory.balances({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(dbMocks.listOrdersByUser).not.toHaveBeenCalled();
    expect(dbMocks.listUsersAdmin).not.toHaveBeenCalled();
    expect(dbMocks.listInventoryBalances).not.toHaveBeenCalled();
  });
});
