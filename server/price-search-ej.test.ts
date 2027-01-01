// Recette EJ #160 — recherche de pièces pour le tarif.
//
// Le sélecteur de l'éditeur de tarif cherchait dans `listProductPriceHistory`,
// qui part de `product_prices` : une pièce jamais tarifée n'était donc jamais
// proposée. La recherche part maintenant du catalogue (`products`) et reste
// bornée côté serveur (8 fiches). Aucune base réelle, aucun secret, aucune
// donnée réelle : les lectures de `products` sont simulées, le SQL est relu
// par PgDialect.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";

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

// `db` simulé : `where` garde la condition construite par Drizzle (relue plus
// loin par PgDialect) et la chaîne rend les lignes fictives. Aucune connexion.
const dbMock = vi.hoisted(() => ({
  where: vi.fn(),
  limit: vi.fn(),
  rows: [] as unknown[],
}));
vi.mock("./_core/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: (condition: unknown) => {
          dbMock.where(condition);
          return {
            orderBy: () => ({ limit: (n: number) => dbMock.limit(n).then(() => dbMock.rows) }),
          };
        },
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
  priceCandidates: vi.fn(async () => []),
  listProductPriceHistory: vi.fn(async () => []),
  createProductPrice: vi.fn(async () => null),
  updateProductPrice: vi.fn(async () => null),
  listActiveProducts: vi.fn(async () => []),
  updateUserProfile: vi.fn(async () => ({ id: "client-1", name: "Client fictif" })),
  listAudit: vi.fn(async () => []),
  getAdminAnalytics: vi.fn(async () => ({})),
  ORDER_STATUSES: [],
  inventoryRoleForUser: vi.fn(async () => null),
}));

// Les procédures de tarif sont simulées ; `searchPriceProducts` reste la vraie
// fonction (relue par PgDialect, sans jamais joindre la base) : elle lit
// `dbMock.rows` et `dbMock.limit`. La borne du sélecteur est vérifiée sur
// `dbMock.limit` (8), pas sur une constante.
vi.mock("./db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db")>();
  return { ...dbMocks, searchPriceProducts: actual.searchPriceProducts };
});

const { makeCaller } = await import("./_core/test-caller");
const { searchPriceProducts } = await import("./db");

const anonymous = { c: {} as never, db: {} as never, user: null };
const clientUser = { c: {} as never, db: {} as never, user: { id: "client-1", email: "client@example.test", role: "user" } as never };
const adminUser = { c: {} as never, db: {} as never, user: { id: "admin-1", email: "admin@example.test", role: "admin" } as never };

// Fiche fictive : jamais tarifée (aucune ligne `product_prices`).
const neverPriced = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  code: "EJ-REF-01",
  nsn: "2530-01-412-7788",
  partNumber: "EJ-PN-01",
  name: "Pièce fictive jamais tarifée",
  imageKey: "/images/fixture-ej.jpg",
  category: "mecanique",
  active: true,
};

// Deux fiches partagent le même NSN : cas d'ambiguïté, à trancher explicitement.
const ambiguousRows = [
  { ...neverPriced, id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", code: "EJ-REF-02", partNumber: "EJ-PN-02", name: "Pièce fictive ambiguë A" },
  { ...neverPriced, id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", code: "EJ-REF-03", partNumber: "EJ-PN-03", name: "Pièce fictive ambiguë B" },
];

beforeEach(() => {
  vi.clearAllMocks();
  dbMock.rows = [neverPriced];
  dbMock.limit.mockResolvedValue(undefined);
});

describe("EJ #160 — recherche de pièces pour le tarif", () => {
  it("propose une pièce jamais tarifée par code, NSN, référence et nom", async () => {
    const caller = makeCaller(adminUser);
    for (const term of ["EJ-REF-01", "2530-01-412-7788", "EJ-PN-01", "fictive jamais tarifée"]) {
      await expect(caller.priceSearch.search({ term })).resolves.toEqual([neverPriced]);
    }
    // La recherche ne lit aucun tarif : `list` (partant de product_prices) n'est pas appelé.
    expect(dbMocks.listProductPriceHistory).not.toHaveBeenCalled();
    expect(dbMocks.priceCandidates).not.toHaveBeenCalled();
    expect(dbMocks.createProductPrice).not.toHaveBeenCalled();
  });

  it("borne les résultats côté serveur à 8 fiches", async () => {
    const caller = makeCaller(adminUser);
    await caller.priceSearch.search({ term: "EJ-REF" });
    // Le routeur appelle la vraie requête, qui borne la lecture à 8 lignes.
    expect(dbMock.limit).toHaveBeenLastCalledWith(8);
    expect(dbMock.where).toHaveBeenLastCalledWith(expect.anything());
  });

  it("une ambiguïté renvoie plusieurs fiches et le choix explicite les distingue", async () => {
    dbMock.rows = ambiguousRows;
    const rows = await makeCaller(adminUser).priceSearch.search({ term: "2530-01-412-7788" });
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((row: { id: string }) => row.id)).size).toBe(2);
    // Les deux fiches sont distinguables par leur code et leur P/N : le
    // sélecteur peut imposer un choix explicite au lieu du seul NSN partagé.
    expect(rows.map((row: { code: string; partNumber: string | null }) => `${row.code} · ${row.partNumber}`))
      .toEqual(["EJ-REF-02 · EJ-PN-02", "EJ-REF-03 · EJ-PN-03"]);
    // `candidates` reste la porte de résolution du serveur pour trancher.
    await makeCaller(adminUser).commercialPrices.candidates({ term: "2530-01-412-7788" });
    expect(dbMocks.priceCandidates).toHaveBeenCalledWith("2530-01-412-7788");
  });

  it("une recherche vide ne lit pas tout le catalogue et reste bornée", async () => {
    dbMock.rows = [];
    const caller = makeCaller(adminUser);
    await expect(caller.priceSearch.search()).resolves.toEqual([]);
    await expect(caller.priceSearch.search({ term: "   " })).resolves.toEqual([]);
    // Terme vide : aucune condition de filtrage (pas de balayage avec joker),
    // et la lecture reste bornée à 8 lignes.
    expect(dbMock.where).toHaveBeenLastCalledWith(undefined);
    expect(dbMock.limit).toHaveBeenLastCalledWith(8);
    expect(dbMocks.listProductPriceHistory).not.toHaveBeenCalled();
  });

  it("refuse la recherche à un client et à un visiteur", async () => {
    await expect(makeCaller(clientUser).priceSearch.search({ term: "EJ-REF-01" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(makeCaller(anonymous).priceSearch.search({ term: "EJ-REF-01" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("EJ #160 — requête catalogue réelle, sans base", () => {
  it("filtre littéralement la fiche (code, code stock, NSN, P/N, nom) et limite à 8", async () => {
    dbMock.rows = [neverPriced];
    await expect(searchPriceProducts("EJ-REF-01")).resolves.toEqual([neverPriced]);
    const condition = new PgDialect().sqlToQuery(dbMock.where.mock.lastCall![0]);
    for (const column of ['"products"."code"', '"products"."stock_code"', '"products"."nsn"', '"products"."part_number"', '"products"."name_fr"']) {
      expect(condition.sql).toContain(column);
    }
    expect(condition.sql.toLowerCase()).toContain("ilike");
    expect(condition.params).toContain("%EJ-REF-01%");
    // Le terme est littéral : les jokers LIKE sont échappés.
    dbMock.where.mockClear();
    await searchPriceProducts("EJ_%");
    const escaped = new PgDialect().sqlToQuery(dbMock.where.mock.lastCall![0]);
    expect(escaped.params).toContain("%EJ\\_\\%%");
    // Le serveur borne le nombre de lignes, même pour un terme vide.
    dbMock.limit.mockClear();
    await searchPriceProducts("");
    expect(dbMock.limit).toHaveBeenLastCalledWith(8);
    expect(dbMock.where).toHaveBeenLastCalledWith(undefined);
    await searchPriceProducts("EJ", 999);
    expect(dbMock.limit).toHaveBeenLastCalledWith(8);
  });

  it("la requête ne lit aucune colonne de tarif (prix privé, minimum, période)", async () => {
    dbMock.rows = [neverPriced];
    // Le résultat ne porte que des champs de fiche : ni montant, ni devise, ni
    // période, ni minimum, ni visibilité. Rien d'un prix privé ne peut sortir
    // du sélecteur.
    const [row] = await searchPriceProducts("EJ-REF-01");
    expect(Object.keys(row as object).sort()).toEqual(
      ["active", "category", "code", "id", "imageKey", "name", "nsn", "partNumber"],
    );
    expect(JSON.stringify(row)).not.toMatch(/amount|currency|validFrom|validUntil|minQty|publicVisible|note/i);
  });
});
