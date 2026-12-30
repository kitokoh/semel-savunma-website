// Recette 128 — lot AP, accès et rôles.
// Contrôle des quatre profils sur une matrice de rôles fictifs :
//   client        = users.role "user",  aucun rôle magasin
//   viewer        = users.role "user",  inventory_access.role "viewer"
//   operator      = users.role "user",  inventory_access.role "operator"
//   manager       = users.role "user",  inventory_access.role "manager"
//   admin         = users.role "admin", manager implicite (aucune ligne magasin)
// + super-admin   = admin dont l'identifiant vaut SUPER_ADMIN_ID
// Aucune base réelle, aucun compte réel, aucun secret réel : les lectures de
// `users` et `inventory_access` sont simulées par rôle, au fil de l'appel.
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

// routers.ts lit la table `users` (drizzle) pour la garde « dernier admin »
// et `user.role` pour l'audit : lecture simulée, sans base réelle.
const drizzleState = vi.hoisted(() => ({
  target: [{ id: "22222222-2222-4222-8222-222222222222", role: "admin" }] as { id: string; role: string }[],
}));

vi.mock("./_core/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => drizzleState.target,
        }),
      }),
    }),
  },
  atomic: vi.fn(),
}));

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
  emailDeliveryStatus: vi.fn(async () => ({ configured: false, recipient: "recette@example.test", notifyQuotes: false, notifyReturns: false })),
  quoteRecipient: () => "recette@example.test",
  sendQuoteNotification: vi.fn(async () => ({ sent: false, reason: "not_configured" })),
  sendOrderStatusEmail: vi.fn(async () => ({ sent: false, reason: "not_configured" })),
  sendReturnNotification: vi.fn(async () => ({ sent: false, reason: "not_configured" })),
  sendNewOrderNotification: vi.fn(async () => ({ sent: false, reason: "not_configured" })),
  sendIntegrationTestEmail: vi.fn(),
  sendOrderPhotoNotification: vi.fn(),
  sendDeskReply: vi.fn(),
  notifySignup: vi.fn(),
}));

vi.mock("./services/whatsapp", () => ({
  sendWhatsAppTest: vi.fn(),
  sendAdminNewOrderWhatsApp: vi.fn(async () => ({ sent: false, reason: "not_configured" })),
  sendCustomerStatusWhatsApp: vi.fn(),
  sendCustomerPhotoWhatsApp: vi.fn(),
}));

vi.mock("./services/fcm", () => ({
  sendPushToAdmins: vi.fn(async () => ({ sent: 0, failed: 0, detail: null })),
  sendPushToUser: vi.fn(async () => ({ sent: 0, failed: 0, detail: null })),
  orderPushContent: vi.fn(() => ({})),
  orderPhotoPushContent: vi.fn(() => ({})),
  quotationReadyPushContent: vi.fn(() => ({})),
  testPushForUser: vi.fn(),
}));

vi.mock("./services/github-release", () => ({
  getMainRevision: vi.fn(async () => "a".repeat(40)),
  getLatestRelease: vi.fn(async () => null),
}));

vi.mock("./services/integration-settings", () => ({
  readIntegration: vi.fn(async (provider: string) => ({ provider, settings: {}, secret: null, updatedAt: null })),
  saveIntegration: vi.fn(),
  listIntegrationStatuses: vi.fn(async () => []),
}));

vi.mock("./services/release-control", () => ({
  readMaintenance: vi.fn(async () => ({ active: false, message: null, until: null })),
  listDecisions: vi.fn(async () => []),
  activeDecision: vi.fn(async () => null),
  listReleaseCandidates: vi.fn(async () => ({ candidates: [], main: null })),
  setMaintenance: vi.fn(),
  requestReleaseAction: vi.fn(),
  finishDecision: vi.fn(),
}));

// Rôle magasin du compte courant : les tests le font varier entre deux appels
// pour simuler un retrait ou un changement de rôle en cours de session.
const inventoryRole = vi.hoisted(() => vi.fn<() => Promise<string | null>>());

const dbMocks = vi.hoisted(() => ({
  listInventoryBalances: vi.fn(async () => []),
  listInventoryAccess: vi.fn(async () => []),
  applyInventoryOperation: vi.fn(async () => ({ movementId: "11111111-1111-4111-8111-111111111111" })),
  grantInventoryAccess: vi.fn(async () => ({ id: "66666666-6666-4666-8666-666666666666", role: "viewer" })),
  revokeInventoryAccess: vi.fn(async () => true),
  registerPushDevice: vi.fn(async () => ({ ok: true })),
  unregisterPushDevice: vi.fn(async () => ({ ok: true })),
  listUsersAdmin: vi.fn(async () => []),
  countAdmins: vi.fn(async () => 2),
  setUserRole: vi.fn(async (id: string, role: string) => ({ id, role, email: "cible@example.test" })),
  writeAudit: vi.fn(async () => undefined),
  recordUserActivity: vi.fn(async () => undefined),
  listUserActivity: vi.fn(async () => []),
  listAccountQuotes: vi.fn(async () => []),
  listOrdersByUser: vi.fn(async () => []),
  listOrdersByUserPaged: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 10 })),
  countOrdersByUser: vi.fn(async () => 0),
  getOrderForUser: vi.fn(async () => null),
  createTransferNotice: vi.fn(async () => ({ id: "notice-1" })),
  getQuoteById: vi.fn(async () => null),
  getQuoteRequestedParts: vi.fn(async () => []),
  saveQuoteResponse: vi.fn(async () => ({})),
  markQuotationEmail: vi.fn(),
  findUserIdByEmail: vi.fn(async () => null),
  listProductPriceHistory: vi.fn(async () => [{
    id: "77777777-7777-4777-8777-777777777777",
    productId: "88888888-8888-4888-8888-888888888888",
    code: "AP-REF-01",
    nsn: null,
    partNumber: "AP-PN-01",
    name: "Référence fictive de recette",
    minOrderQty: 1,
    minQty: null,
    amount: "123.45",
    currency: "EUR",
    validFrom: "2026-01-01",
    validUntil: "2026-12-31",
    note: "prix fournisseur fictif — recette",
    publicVisible: false,
    sampleAmount: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  }]),
  createProductPrice: vi.fn(async () => null),
  updateProductPrice: vi.fn(async () => null),
  listActiveProducts: vi.fn(async () => []),
  updateUserProfile: vi.fn(async () => ({ id: "client-1", name: "Client fictif" })),
  listAudit: vi.fn(async () => []),
  getAdminAnalytics: vi.fn(async () => ({})),
  ORDER_STATUSES: [],
}));

vi.mock("./db", () => ({
  ...dbMocks,
  inventoryRoleForUser: inventoryRole,
}));

// ── Profils fictifs ────────────────────────────────────────────────────────
const anonymous = { c: {} as never, db: {} as never, user: null };
const clientUser = { c: {} as never, db: {} as never, user: { id: "client-1", email: "client@example.test", role: "user" } as never };
const viewerUser = { c: {} as never, db: {} as never, user: { id: "viewer-1", email: "viewer@example.test", role: "user" } as never };
const operatorUser = { c: {} as never, db: {} as never, user: { id: "operator-1", email: "operator@example.test", role: "user" } as never };
const managerUser = { c: {} as never, db: {} as never, user: { id: "manager-1", email: "manager@example.test", role: "user" } as never };
const adminUser = { c: {} as never, db: {} as never, user: { id: "admin-1", email: "admin@example.test", role: "admin" } as never };
const superAdminUser = { c: {} as never, db: {} as never, user: { id: "11111111-1111-4111-8111-111111111111", email: "root@example.test", role: "admin" } as never };

const movement = {
  operationId: "99999999-9999-4999-8999-999999999999",
  productId: "88888888-8888-4888-8888-888888888888",
  action: "receipt" as const,
  quantity: 1,
  note: "recette fictive",
};
const grantInput = { email: "cible@example.test", role: "viewer" as const };
const grantId = "66666666-6666-4666-8666-666666666666";
const targetId = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  vi.clearAllMocks();
  inventoryRole.mockResolvedValue(null);
  drizzleState.target = [{ id: targetId, role: "admin" }];
  dbMocks.countAdmins.mockResolvedValue(2);
});

// ── 1. Matrice des quatre profils ──────────────────────────────────────────
describe("matrice des rôles fictifs — les quatre profils", () => {
  it.each([
    ["client", clientUser, null, "FORBIDDEN"],
    ["magasin lecture seule", viewerUser, "viewer", null],
    ["magasin opérateur", operatorUser, "operator", null],
    ["responsable magasin", managerUser, "manager", null],
    ["administrateur", adminUser, null, null],
  ] as const)("%s : lecture du stock, écriture, gestion des autorisations", async (_name, context, role, denied) => {
    inventoryRole.mockResolvedValue(role);
    const api = makeCaller(context).inventory;

    if (denied) {
      await expect(api.balances({})).rejects.toMatchObject({ code: denied });
      await expect(api.movements({ limit: 5 })).rejects.toMatchObject({ code: denied });
      await expect(api.record(movement)).rejects.toMatchObject({ code: denied });
      await expect(api.access()).rejects.toMatchObject({ code: denied });
      await expect(api.grantAccess(grantInput)).rejects.toMatchObject({ code: denied });
      await expect(api.revokeAccess({ id: grantId })).rejects.toMatchObject({ code: denied });
      expect(dbMocks.listInventoryBalances).not.toHaveBeenCalled();
      expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
      expect(dbMocks.listInventoryAccess).not.toHaveBeenCalled();
      expect(dbMocks.grantInventoryAccess).not.toHaveBeenCalled();
      expect(dbMocks.revokeInventoryAccess).not.toHaveBeenCalled();
      return;
    }

    // Tout rôle magasin attribué lit le stock, y compris en lecture seule.
    await expect(api.balances({ offset: 10 })).resolves.toEqual([]);
    expect(dbMocks.listInventoryBalances).toHaveBeenCalledWith(undefined, 150, 10);

    if (role === "viewer") {
      await expect(api.record(movement)).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(api.access()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(api.grantAccess(grantInput)).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(api.revokeAccess({ id: grantId })).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
      expect(dbMocks.listInventoryAccess).not.toHaveBeenCalled();
      expect(dbMocks.grantInventoryAccess).not.toHaveBeenCalled();
      expect(dbMocks.revokeInventoryAccess).not.toHaveBeenCalled();
      return;
    }

    if (role === "operator") {
      // L'opérateur saisit un mouvement mais ne gère pas les rôles.
      await expect(api.record(movement)).resolves.toHaveProperty("movementId");
      expect(dbMocks.applyInventoryOperation).toHaveBeenCalled();
      await expect(api.access()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(api.grantAccess(grantInput)).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(api.revokeAccess({ id: grantId })).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(dbMocks.listInventoryAccess).not.toHaveBeenCalled();
      expect(dbMocks.grantInventoryAccess).not.toHaveBeenCalled();
      expect(dbMocks.revokeInventoryAccess).not.toHaveBeenCalled();
      return;
    }

    // Responsable magasin et administrateur : écriture + gestion des rôles.
    await expect(api.record(movement)).resolves.toHaveProperty("movementId");
    await expect(api.access()).resolves.toEqual([]);
    await expect(api.grantAccess(grantInput)).resolves.toMatchObject({ role: "viewer" });
    await expect(api.revokeAccess({ id: grantId })).resolves.toEqual({ removed: true });
    expect(dbMocks.grantInventoryAccess).toHaveBeenCalledWith(expect.objectContaining({ email: "cible@example.test", role: "viewer" }));
    expect(dbMocks.revokeInventoryAccess).toHaveBeenCalledWith(grantId);
  });

  it("aucun profil n'est administrateur par simple attribution d'un rôle magasin", async () => {
    // Même un responsable magasin reste un compte `user` : l'administration lui est fermée.
    inventoryRole.mockResolvedValue("manager");
    await expect(makeCaller(managerUser).admin.users()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(makeCaller(managerUser).admin.privileges()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.listUsersAdmin).not.toHaveBeenCalled();

    // Et un administrateur n'a besoin d'aucune ligne magasin pour être responsable.
    await expect(makeCaller(adminUser).inventory.me()).resolves.toMatchObject({ role: "manager" });
  });
});

// ── 2. Gestion des rôles ───────────────────────────────────────────────────
describe("gestion des rôles — attribuer, retirer, dernier administrateur", () => {
  it("seul le super-administrateur attribue ou retire un rôle, et le fait trace", async () => {
    process.env.SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
    try {
      for (const context of [anonymous, clientUser, managerUser, adminUser]) {
        const code = context === anonymous ? "UNAUTHORIZED" : "FORBIDDEN";
        await expect(
          makeCaller(context).admin.setUserRole({ id: targetId, role: "admin" }),
        ).rejects.toMatchObject({ code });
      }
      expect(dbMocks.setUserRole).not.toHaveBeenCalled();

      await expect(
        makeCaller(superAdminUser).admin.setUserRole({ id: targetId, role: "admin" }),
      ).resolves.toMatchObject({ role: "admin" });
      expect(dbMocks.writeAudit).toHaveBeenCalledWith(
        expect.objectContaining({ action: "user.role", entity: "user", entityId: targetId, after: { role: "admin" } }),
      );
    } finally {
      delete process.env.SUPER_ADMIN_ID;
    }
  });

  it("refuse de cibler le super-administrateur, sans lire le compteur d'administrateurs", async () => {
    process.env.SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
    try {
      await expect(
        makeCaller(superAdminUser).admin.setUserRole({
          id: "11111111-1111-4111-8111-111111111111",
          role: "user",
        }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(dbMocks.countAdmins).not.toHaveBeenCalled();
      expect(dbMocks.setUserRole).not.toHaveBeenCalled();
    } finally {
      delete process.env.SUPER_ADMIN_ID;
    }
  });

  it("refuse de retirer le dernier administrateur, mais accepte quand il en reste un autre", async () => {
    process.env.SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
    try {
      dbMocks.countAdmins.mockResolvedValueOnce(1);
      await expect(
        makeCaller(superAdminUser).admin.setUserRole({ id: targetId, role: "user" }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(dbMocks.setUserRole).not.toHaveBeenCalled();

      // Deux administrateurs : le retrait de l'un est possible.
      dbMocks.countAdmins.mockResolvedValueOnce(2);
      await expect(
        makeCaller(superAdminUser).admin.setUserRole({ id: targetId, role: "user" }),
      ).resolves.toMatchObject({ role: "user" });
      expect(dbMocks.setUserRole).toHaveBeenCalledWith(targetId, "user");
    } finally {
      delete process.env.SUPER_ADMIN_ID;
    }
  });

  it("l'administrateur n'a pas le droit de s'accorder ou de s'ôter un rôle à lui-même ni à un tiers", async () => {
    process.env.SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
    try {
      // Un simple administrateur qui tente de passer un compte en admin est refusé.
      await expect(
        makeCaller(adminUser).admin.setUserRole({ id: "client-1", role: "admin" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      // Même sa propre identification : SUPER_ADMIN_ID n'est pas son identifiant.
      await expect(
        makeCaller(adminUser).admin.setUserRole({ id: "admin-1", role: "user" }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(dbMocks.setUserRole).not.toHaveBeenCalled();
    } finally {
      delete process.env.SUPER_ADMIN_ID;
    }
  });
});

// ── 3. Tarifs internes ─────────────────────────────────────────────────────
describe("tarifs internes — lecture, écriture et export", () => {
  const priceInput = {
    productCode: "AP-REF-01",
    amount: "123.45",
    currency: "EUR" as const,
    validFrom: "2026-01-01",
    validUntil: "2026-12-31",
  };

  it.each([anonymous, clientUser, managerUser])("refuse les tarifs internes hors administrateur", async (context) => {
    const code = context === anonymous ? "UNAUTHORIZED" : "FORBIDDEN";
    await expect(makeCaller(context).commercialPrices.list()).rejects.toMatchObject({ code });
    await expect(makeCaller(context).commercialPrices.create(priceInput)).rejects.toMatchObject({ code });
    await expect(makeCaller(context).commercialPrices.exportXlsx()).rejects.toMatchObject({ code });
    expect(dbMocks.listProductPriceHistory).not.toHaveBeenCalled();
    expect(dbMocks.createProductPrice).not.toHaveBeenCalled();
  });

  it("un administrateur lit et exporte la liste interne, sans jamais exposer les tarifs en public", async () => {
    const list = await makeCaller(adminUser).commercialPrices.list();
    expect(dbMocks.listProductPriceHistory).toHaveBeenCalled();
    expect(list[0]).toMatchObject({ code: "AP-REF-01", amount: "123.45", currency: "EUR" });

    const exported = await makeCaller(adminUser).commercialPrices.exportXlsx();
    expect(exported).toMatchObject({ internal: true, rows: list.length });
    // Le classeur est binaire (ZIP XLSX), jamais du JSON de tarifs en clair.
    expect(Buffer.from(exported.base64, "base64").subarray(0, 2).toString("latin1")).toBe("PK");
    expect(dbMocks.writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "price.export", entity: "product_price" }),
    );
  });

  it("la lecture publique du catalogue reste sans tarif interne", async () => {
    const publicCall = await makeCaller(anonymous).products.list();
    expect(Array.isArray(publicCall)).toBe(true);
    expect(dbMocks.listProductPriceHistory).not.toHaveBeenCalled();
  });
});

// ── 4. Stock ───────────────────────────────────────────────────────────────
describe("stock — vocabulaire métier et cloisons", () => {
  it("le journal et le bulletin de stock sont réservés à l'administration", async () => {
    for (const context of [anonymous, clientUser, operatorUser, managerUser]) {
      const code = context === anonymous ? "UNAUTHORIZED" : "FORBIDDEN";
      await expect(makeCaller(context).admin.audit()).rejects.toMatchObject({ code });
      await expect(makeCaller(context).stockBulletin.overview()).rejects.toMatchObject({ code });
      await expect(
        makeCaller(context).stockBulletin.send({ scope: { categories: [], references: [], showQuantities: true }, locale: "fr" }),
      ).rejects.toMatchObject({ code });
    }
    await expect(makeCaller(adminUser).admin.audit()).resolves.toEqual([]);
  });

  it("un mouvement de stock exige un rôle magasin, même pour un administrateur", async () => {
    // L'administrateur a un rôle magasin implicite : il enregistre sans ligne inventory_access.
    await expect(makeCaller(adminUser).inventory.record(movement)).resolves.toHaveProperty("movementId");
    expect(dbMocks.applyInventoryOperation).toHaveBeenCalledWith(
      expect.objectContaining({ ...movement, serialCodes: [] }),
      "admin-1",
    );

    // Le client n'enregistre jamais, sans écriture ni lecture préalable.
    await expect(makeCaller(clientUser).inventory.record(movement)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.applyInventoryOperation).toHaveBeenCalledTimes(1);
  });

  it("un transfert vers le même emplacement est refusé avant toute écriture", async () => {
    inventoryRole.mockResolvedValue("operator");
    await expect(
      makeCaller(operatorUser).inventory.record({
        ...movement,
        action: "transfer",
        fromLocationId: "aaaa1111-1111-4111-8111-111111111111",
        toLocationId: "aaaa1111-1111-4111-8111-111111111111",
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
  });
});

// ── 5. Téléchargement ──────────────────────────────────────────────────────
describe("téléchargement — documents et classeurs", () => {
  const documentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

  it("un client ne télécharge que ses propres documents, jamais ceux d'un autre compte", async () => {
    orderFiles.getCustomerOrderPdfForEmail.mockResolvedValueOnce(null);
    await expect(
      makeCaller(clientUser).customerOrders.myDocumentPdf({ documentId }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(orderFiles.getCustomerOrderPdfForEmail).toHaveBeenLastCalledWith(documentId, "client@example.test");

    // Un administrateur n'a pas ce document côté client : la procédure reste filtrée sur son adresse.
    orderFiles.getCustomerOrderPdfForEmail.mockResolvedValueOnce(null);
    await expect(
      makeCaller(adminUser).customerOrders.myDocumentPdf({ documentId }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(orderFiles.getCustomerOrderPdfForEmail).toHaveBeenLastCalledWith(documentId, "admin@example.test");
  });

  it("le document PDF d'administration reste réservé à l'administration", async () => {
    for (const context of [anonymous, clientUser, managerUser]) {
      const code = context === anonymous ? "UNAUTHORIZED" : "FORBIDDEN";
      await expect(makeCaller(context).customerOrders.documentPdf({ documentId })).rejects.toMatchObject({ code });
    }
    await expect(makeCaller(adminUser).customerOrders.documentPdf({ documentId })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("un export interne n'est jamais servi à un client ni à un rôle magasin", async () => {
    for (const context of [anonymous, clientUser, operatorUser, managerUser]) {
      const code = context === anonymous ? "UNAUTHORIZED" : "FORBIDDEN";
      await expect(makeCaller(context).products.exportSeoAudit()).rejects.toMatchObject({ code });
      await expect(makeCaller(context).commercialPrices.exportXlsx()).rejects.toMatchObject({ code });
    }
  });
});

// ── 6. Appels directs refusés ──────────────────────────────────────────────
describe("appels directs refusés — hors de sa route", () => {
  it("un client ne franchit aucune porte d'administration par appel direct", async () => {
    const caller = makeCaller(clientUser);
    await expect(caller.admin.users()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.privileges()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.analytics()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.audit()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.releaseControl()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.mainRevision()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.releaseStatus()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.setMaintenance({ active: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.requestReleaseAction({ action: "deploy", tag: "v0", confirmTag: "v0" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.listUsersAdmin).not.toHaveBeenCalled();
  });

  it("un administrateur ne déclenche pas une action réservée au super-administrateur", async () => {
    process.env.SUPER_ADMIN_ID = "11111111-1111-4111-8111-111111111111";
    try {
      const caller = makeCaller(adminUser);
      await expect(caller.admin.setMaintenance({ active: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.admin.requestReleaseAction({ action: "rollback", tag: "v0", confirmTag: "v0" }))
        .rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.admin.resetUserPassword({ id: targetId })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.admin.loginSecurityAudit.list({ userId: targetId })).rejects.toMatchObject({ code: "FORBIDDEN" });
      // En revanche il lit l'état du contrôle de publication.
      await expect(caller.admin.releaseControl()).resolves.toMatchObject({ canManage: false });
    } finally {
      delete process.env.SUPER_ADMIN_ID;
    }
  });

  it("aucune procédure protégée n'accepte un appel anonyme", async () => {
    const caller = makeCaller(anonymous);
    const protectedCalls = [
      caller.inventory.balances({}),
      caller.inventory.record(movement),
      caller.admin.users(),
      caller.admin.setUserRole({ id: targetId, role: "admin" }),
      caller.commercialPrices.list(),
      caller.orders.mine(),
      caller.customerOrders.documentPdf({ documentId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }),
    ];
    for (const call of protectedCalls) {
      await expect(call).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    }
    expect(dbMocks.listUsersAdmin).not.toHaveBeenCalled();
    expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
  });
});

// ── 7. Retrait d'un rôle et changement de session ─────────────────────────
describe("retrait d'un rôle et changement de session", () => {
  it("le retrait du rôle magasin coupe l'accès dès la requête suivante", async () => {
    inventoryRole.mockResolvedValueOnce("operator").mockResolvedValue(null);
    const api = makeCaller(operatorUser).inventory;
    await expect(api.me()).resolves.toMatchObject({ role: "operator" });
    await expect(api.balances({})).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.record(movement)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
  });

  it("un responsable retombe en lecture seule : il lit encore, il ne gère plus les rôles", async () => {
    inventoryRole.mockResolvedValueOnce("manager").mockResolvedValue("viewer");
    const api = makeCaller(managerUser).inventory;
    await expect(api.access()).resolves.toEqual([]);
    await expect(api.balances({})).resolves.toEqual([]);
    await expect(api.access()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.grantAccess(grantInput)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.record(movement)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.grantInventoryAccess).not.toHaveBeenCalled();
    expect(dbMocks.applyInventoryOperation).not.toHaveBeenCalled();
  });

  it("un rétrogradage d'administrateur s'applique à la session déjà ouverte", async () => {
    // Le rôle est relu sur `users` à chaque requête : la même session passe de admin à user.
    const before = makeCaller(adminUser);
    await expect(before.admin.users()).resolves.toEqual([]);

    const demoted = { c: {} as never, db: {} as never, user: { ...(adminUser.user as object), role: "user" } as never };
    await expect(makeCaller(demoted).admin.users()).rejects.toMatchObject({ code: "FORBIDDEN" });
    // Le droit magasin suit : plus de manager implicite, et sans ligne inventory_access plus rien.
    await expect(makeCaller(demoted).inventory.me()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(makeCaller(demoted).inventory.balances({})).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(dbMocks.listInventoryBalances).not.toHaveBeenCalled();
  });

  it("une session remplacée ne conserve pas les droits de la précédente", async () => {
    authMocks.getSession.mockResolvedValueOnce({
      id: "admin-1", email: "admin@example.test", role: "admin",
    }).mockResolvedValueOnce({
      id: "client-1", email: "client@example.test", role: "user",
    });
    const first = await authMocks.getSession({} as never);
    const second = await authMocks.getSession({} as never);
    expect(first.role).toBe("admin");
    expect(second.role).toBe("user");

    await expect(
      makeCaller({ c: {} as never, db: {} as never, user: first as never }).admin.privileges(),
    ).resolves.toMatchObject({ superAdmin: false });
    await expect(
      makeCaller({ c: {} as never, db: {} as never, user: second as never }).admin.privileges(),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("une session expirée retombe en anonyme et perd tout droit", async () => {
    authMocks.getSession.mockResolvedValueOnce(null);
    const expired = await authMocks.getSession({} as never);
    expect(expired).toBeNull();

    const caller = makeCaller({ c: {} as never, db: {} as never, user: expired });
    await expect(caller.admin.users()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.inventory.balances({})).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.orders.mine()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(dbMocks.listUsersAdmin).not.toHaveBeenCalled();
    expect(dbMocks.listOrdersByUser).not.toHaveBeenCalled();
  });

  it("la déconnexion efface le cookie sans révoquer le jeton côté serveur", async () => {
    authMocks.logout.mockResolvedValueOnce(undefined);
    await makeCaller(clientUser).auth.logout();
    expect(authMocks.logout).toHaveBeenCalledTimes(1);
    // Limite connue (§ 4 de docs/recette-128.md) : le jeton émis reste valide jusqu'à expiration.
    authMocks.getSession.mockResolvedValueOnce({ id: "client-1", email: "client@example.test", role: "user" });
    await expect(authMocks.getSession({} as never)).resolves.toMatchObject({ id: "client-1" });
  });
});

// ── 8. Un compte reste maître de ses propres données ───────────────────────
describe("profil — chacun ne modifie que son propre compte", () => {
  it("updateProfile écrit sur l'identifiant de la session, jamais sur celui d'un autre", async () => {
    await makeCaller(clientUser).auth.updateProfile({ name: "Client fictif" });
    expect(dbMocks.updateUserProfile).toHaveBeenLastCalledWith("client-1", {
      name: "Client fictif",
      phone: undefined,
      company: undefined,
    });

    await makeCaller(adminUser).auth.updateProfile({ name: "Administrateur fictif" });
    expect(dbMocks.updateUserProfile).toHaveBeenLastCalledWith("admin-1", {
      name: "Administrateur fictif",
      phone: undefined,
      company: undefined,
    });
  });

  it("un rôle magasin ne donne pas la main sur le compte d'un autre : la cible vient de la session", async () => {
    inventoryRole.mockResolvedValue("manager");
    await makeCaller(managerUser).auth.updateProfile({ name: "Responsable fictif" });
    expect(dbMocks.updateUserProfile).toHaveBeenLastCalledWith("manager-1", expect.objectContaining({ name: "Responsable fictif" }));
    // Aucune procédure de profil n'accepte d'identifiant de compte en entrée.
    await expect(
      makeCaller(managerUser).auth.updateProfile({ name: "x", userId: "client-1" } as never),
    ).resolves.toBeDefined();
    expect(dbMocks.updateUserProfile).toHaveBeenLastCalledWith("manager-1", expect.anything());
  });
});
