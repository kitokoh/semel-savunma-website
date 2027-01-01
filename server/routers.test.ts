import { beforeEach, describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { makeCaller } from "./_core/test-caller";
import { trustedActivityIp } from "./routers";

describe("trusted login activity IP", () => {
  it("accepts a single forwarded IP only from the configured proxy peer", () => {
    expect(trustedActivityIp("192.0.2.2", "198.51.100.7", "192.0.2.2")).toBe("198.51.100.7");
    expect(trustedActivityIp("203.0.113.8", "198.51.100.7", "192.0.2.2")).toBeNull();
    expect(trustedActivityIp("192.0.2.2", "198.51.100.7, 203.0.113.8", "192.0.2.2")).toBeNull();
    expect(trustedActivityIp("192.0.2.2", "198.51.100.7", undefined)).toBeNull();
  });
});

// Mock every _core module routers.ts touches (see _core/test-caller.ts).
vi.mock("./_core/auth", () => {
  class AuthError extends Error {}
  return {
    // `auth.login` enregistre l'événement d'activité avec l'identité renvoyée
    // par le fournisseur : ce compte fictif est le seul compte utilisé ici.
    authProvider: () => ({
      login: vi.fn(async () => ({ id: "admin-1", email: "fixture@example.invalid", role: "admin" })),
      logout: vi.fn(),
      getSession: vi.fn(),
    }),
    registerLocalUser: vi.fn(),
    AuthError,
    EmailTakenError: class EmailTakenError extends AuthError {},
  };
});

vi.mock("./services/email", () => ({
  sendCustomerQuotation: vi.fn(async () => ({ sent: false, detail: "offline" })),
  emailConfigured: () => false,
  emailDeliveryStatus: vi.fn(async () => ({
    configured: true,
    recipient: "private-inbox@semelsavunma.com.tr",
    notifyQuotes: true,
    notifyReturns: true,
  })),
  quoteRecipient: () => "info@semelsavunma.com",
  sendQuoteNotification: vi.fn(async () => ({
    sent: false,
    reason: "not_configured",
    detail: "Messagerie VDS inactive.",
  })),
  sendOrderStatusEmail: vi.fn(async () => ({
    sent: false,
    reason: "not_configured",
    detail: "Messagerie VDS inactive.",
  })),
}));

const orderFiles = vi.hoisted(() => ({
  listCustomerOrdersForEmail: vi.fn(),
  getCustomerOrderPdfForEmail: vi.fn(),
}));
vi.mock("./services/order-flow", () => ({
  acceptOffer: vi.fn(), createCustomerOrder: vi.fn(), getCustomerOrder: vi.fn(), getDocumentByToken: vi.fn(),
  getOrderDocumentPdf: vi.fn(), listCustomerOrders: vi.fn(), markDocumentSentManually: vi.fn(),
  sendInvoice: vi.fn(), sendOffer: vi.fn(), sendProforma: vi.fn(), signProforma: vi.fn(),
  listCustomerOrdersForEmail: orderFiles.listCustomerOrdersForEmail,
  getCustomerOrderPdfForEmail: orderFiles.getCustomerOrderPdfForEmail,
}));

const inventoryRole = vi.hoisted(() => vi.fn<() => Promise<string | null>>());
const accountRequests = vi.hoisted(() => vi.fn());

// A full mock (no importActual): the real ./db pulls in _core/env, which
// validates DATABASE_URL at module load and would break the suite.
vi.mock("./db", () => ({
  setUserRole: vi.fn(async (id: string, role: string) => ({ id, role })),
  inventoryRoleForUser: inventoryRole,
  listAccountQuotes: accountRequests,
  listInventoryBalances: vi.fn(async () => []),
  listInventoryAccess: vi.fn(async () => []),
  applyInventoryOperation: vi.fn(async () => ({movementId: "11111111-1111-4111-8111-111111111111"})),
  getQuoteById: vi.fn(async (id:string) => ({id,email:"buyer@example.org",fullName:"Buyer",productCode:"REF-01"})),
  getQuoteRequestedParts: vi.fn(async () => [] as { id: string; code: string; name: string; quantity: number }[]),
  saveQuoteResponse: vi.fn(async () => ({quotationSentAt:new Date()})),
  markQuotationEmail: vi.fn(),
  findUserIdByEmail: vi.fn(async () => null),
  registerPushDevice: vi.fn(async () => ({ ok: true })),
  unregisterPushDevice: vi.fn(async () => ({ ok: true })),
  writeAudit: vi.fn(),
  recordUserActivity: vi.fn(),
  listUserActivity: vi.fn(async () => []),
  ORDER_STATUSES: ["new", "confirmed", "in_production", "shipped", "delivered", "cancelled"],
  catalogueQuoteParts: vi.fn(async (items: {productCode:string; quantity:number}[]) =>
    items.map(item => ({...item, code:item.productCode, name:"Référence test", id:"test"}))),
  replayQuote: vi.fn(async () => null),
  createQuote: vi.fn(async () => ({ id: "11111111-1111-4111-8111-111111111111" })),
    markQuoteEmail: vi.fn(async () => undefined),
    recentQuoteCount: vi.fn(async () => 0),
    listQuotes: vi.fn(async () => []),
    quoteStats: vi.fn(async () => ({ new: 0, read: 0, quoted: 0, closed: 0 })),
    listOrdersByUser: vi.fn(async () => []),
    countOrdersByUser: vi.fn(async () => 0),
    listAllOrders: vi.fn(async () => []),
    orderStats: vi.fn(async () => ({})),
    listActiveProducts: vi.fn(async () => []),
    listAllProducts: vi.fn(async () => []),
    listProductsAdminPaged: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 25 })),
    productTranslationStats: vi.fn(async () => ({ total: 0, tr: 0, fr: 0, en: 0, ar: 0, ru: 0, uk: 0, descriptions: { tr: 0, fr: 0, en: 0, ar: 0, ru: 0, uk: 0 } })),
    productSeoAudit: vi.fn(async () => ({ totalActive: 0, counts: {}, totalWithIssues: 0, total: 0, page: 1, pageSize: 50, items: [] })),
    productImageAudit: vi.fn(async () => ({ totalActive: 0, counts: {}, total: 0, page: 1, pageSize: 50, items: [] })),
    listProductPriceHistory: vi.fn(async () => []),
    updateProductPrice: vi.fn(async () => null),
    searchActiveProducts: vi.fn(async () => []),
    searchGlobalProducts: vi.fn(async () => []),
    getOrderCustomerEmail: vi.fn(async () => null),
    getOrderById: vi.fn(async () => null),
    createOrder: vi.fn(async () => ({ id: "o-1", reference: "SS-2026-0001" })),
    updateOrderStatus: vi.fn(async () => undefined),
    addOrderEvent: vi.fn(async () => undefined),
    listOrderEvents: vi.fn(async () => []),
    updateQuoteStatus: vi.fn(async () => undefined),
    createProduct: vi.fn(async () => ({ id: "p-1" })),
    updateProduct: vi.fn(async () => undefined),
    deleteProduct: vi.fn(async () => undefined),
    listProductCategories: vi.fn(async () => [
      {
        id: "c-1",
        slug: "m-1117-serisi",
        nameTr: "M-1117 Serisi",
        nameFr: "M-1117 Series",
        nameEn: "M-1117 Series",
        nameAr: "M-1117",
        nameRu: null,
        nameUk: null,
        imageKey: null,
        sortOrder: 0,
      },
    ]),
    countProductsByCategorySlug: vi.fn(async () => ({ "m-1117-serisi": 3 })),
    createProductCategory: vi.fn(async (input: Record<string, unknown>) => ({ id: "c-2", ...input })),
    updateProductCategory: vi.fn(async (id: string, patch: Record<string, unknown>) => ({
      id,
      slug: patch.slug ?? "m-1117-serisi",
      nameTr: patch.nameTr ?? "M-1117 Serisi",
      nameFr: patch.nameFr ?? "M-1117 Series",
      nameEn: patch.nameEn ?? "M-1117 Series",
      nameAr: patch.nameAr ?? "M-1117",
    })),
    deleteProductCategory: vi.fn(async (id: string) => ({ id, slug: "m-1117-serisi", nameTr: "M-1117 Serisi" })),
    DuplicateCategorySlugError: class DuplicateCategorySlugError extends Error {},
    CategoryInUseError: class CategoryInUseError extends Error {},
  }));

vi.mock("./services/integration-settings", () => ({
  readIntegration: vi.fn(async (provider) => ({ provider, settings: {}, secret: null, updatedAt: null })),
  saveIntegration: vi.fn(),
  listIntegrationStatuses: vi.fn(),
}));

const { readIntegration, saveIntegration } = await import("./services/integration-settings");
const { recentQuoteCount, createQuote } = await import("./db");
const { sendQuoteNotification } = await import("./services/email");

const anonymous = { c: {} as never, db: {} as never, user: null };
const client = { c: {} as never, db: {} as never, user: { id: "user-1", role: "user" } as never };
const admin = { c: {} as never, db: {} as never, user: { id: "admin-1", role: "admin" } as never };

vi.mock("./services/github-release", () => ({
  getMainRevision: vi.fn(async () => "a".repeat(40)),
  getLatestRelease: vi.fn(async () => null),
}));

it("restricts catalogue labels, photos and settings to authorized roles", async () => {
  for (const context of [anonymous, client]) {
    const studio = makeCaller(context).catalogueStudio;
    const code = context.user ? "FORBIDDEN" : "UNAUTHORIZED";
    await expect(studio.labels()).rejects.toMatchObject({ code });
    await expect(studio.lookup(["2520010615766"])).rejects.toMatchObject({ code });
    await expect(studio.status()).rejects.toMatchObject({ code });
    await expect(studio.prepare({image:"A".repeat(80),codes:["2520010615766"],labels:false,mode:"ai"})).rejects.toMatchObject({code});
  }
  await expect(makeCaller(admin).catalogueStudio.configure({model:"gpt-image-2",remove:true})).rejects.toMatchObject({ code: "FORBIDDEN" });
});

// AZ #181 — l'en-tête x-forwarded-for est fourni par le client : il ne doit
// être retenu que si le pair socket est exactement le proxy configuré, et
// l'écriture du journal ne doit jamais conserver une adresse forgée.
describe("activity journal IP", () => {
  it("ignores a forged forwarded header: loopback, unset peer, spoofed peer or unusable configured value", () => {
    const cases = [
      ["192.0.2.2", "198.51.100.7", "192.0.2.2", "198.51.100.7"],
      ["192.0.2.2", "not-an-ip", "192.0.2.2", null],
      ["192.0.2.2", "198.51.100.7, 203.0.113.8", "192.0.2.2", null],
      ["192.0.2.2", undefined, "192.0.2.2", null],
      ["127.0.0.1", "198.51.100.7", "127.0.0.1", null],
      ["::1", "198.51.100.7", "::1", null],
      [undefined, "198.51.100.7", "192.0.2.2", null],
      ["192.0.2.2", "198.51.100.7", "192.0.2.99", null],
      ["192.0.2.2", "198.51.100.7", "192.0.2.0/24", null],
      ["192.0.2.2", "198.51.100.7", "proxy.fixture.invalid", null],
      ["192.0.2.2", "198.51.100.7", "", null],
    ] as const;
    for (const [peer, forwarded, configured, expected] of cases) {
      expect(trustedActivityIp(peer, forwarded, configured)).toBe(expected);
    }
    // IPv6 littéral accepté seulement derrière le pair exact, jamais avec une zone.
    expect(trustedActivityIp("2001:db8::2", "2001:db8::1", "2001:db8::2")).toBe("2001:db8::1");
    expect(trustedActivityIp("2001:db8::2", "2001:db8::1%eth0", "2001:db8::2")).toBeNull();
  });

  it("writes a null address when the login comes from another peer, and the forwarded one from the configured proxy", async () => {
    const db = await import("./db");
    const previous = process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER;
    process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER = "192.0.2.2";
    const request = (peer: string) => ({
      env: { incoming: { socket: { remoteAddress: peer, remoteFamily: "IPv4" } } },
      req: { header: (name: string) => (name === "x-forwarded-for" ? "198.51.100.7" : undefined) },
    });
    try {
      await makeCaller({ c: request("203.0.113.8") as never, db: {} as never, user: null })
        .auth.login({ email: "fixture@example.invalid", password: "fixture-password" });
      expect(db.recordUserActivity).toHaveBeenLastCalledWith({
        event: "login", userId: "admin-1", email: "fixture@example.invalid", ip: null,
        method: "password", userAgent: null,
      });
      await makeCaller({ c: request("192.0.2.2") as never, db: {} as never, user: null })
        .auth.login({ email: "fixture@example.invalid", password: "fixture-password" });
      expect(db.recordUserActivity).toHaveBeenLastCalledWith({
        event: "login", userId: "admin-1", email: "fixture@example.invalid", ip: "198.51.100.7",
        method: "password", userAgent: null,
      });
    } finally {
      if (previous === undefined) delete process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER;
      else process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER = previous;
    }
  });
});

it("reads public version metadata only for authenticated administrators", async () => {
  const { getMainRevision, getLatestRelease } = await import("./services/github-release");
  for (const context of [anonymous, client]) {
    const caller = makeCaller(context);
    const code = context.user ? "FORBIDDEN" : "UNAUTHORIZED";
    await expect(caller.admin.mainRevision()).rejects.toMatchObject({ code });
    await expect(caller.admin.releaseStatus()).rejects.toMatchObject({ code });
  }
  expect(getMainRevision).not.toHaveBeenCalled();
  expect(getLatestRelease).not.toHaveBeenCalled();
  await expect(makeCaller(admin).admin.mainRevision()).resolves.toBe("a".repeat(40));
  await expect(makeCaller(admin).admin.releaseStatus()).resolves.toBeNull();
});

describe("inventory permissions on mobile", () => {
  const movement = {
    operationId: "55555555-5555-4555-8555-555555555555",
    productId: "66666666-6666-4666-8666-666666666666",
    action: "receipt" as const, quantity: 10,
  };

  it.each([
    ["anonymous", anonymous, null, "UNAUTHORIZED"],
    ["customer", client, null, "FORBIDDEN"],
    ["viewer", client, "viewer", null],
    ["operator", client, "operator", null],
    ["manager", client, "manager", null],
    ["admin", admin, null, null],
  ] as const)("checks access to balances, movements and grants for %s", async (name, context, role, denied) => {
    const db = await import("./db");
    inventoryRole.mockResolvedValue(role);
    const api = makeCaller(context).inventory;
    if (denied) {
      await expect(api.balances({})).rejects.toMatchObject({code:denied});
      expect(db.listInventoryBalances).not.toHaveBeenCalled();
    } else {
      await expect(api.balances({offset:200})).resolves.toEqual([]);
      expect(db.listInventoryBalances).toHaveBeenCalledWith(undefined, 150, 200);
    }
    if (denied || role === "viewer") {
      await expect(api.record(movement)).rejects.toMatchObject({code:denied ?? "FORBIDDEN"});
      expect(db.applyInventoryOperation).not.toHaveBeenCalled();
    } else {
      await expect(api.record(movement)).resolves.toHaveProperty("movementId");
      expect(db.applyInventoryOperation).toHaveBeenCalledWith({...movement,serialCodes:[]}, name === "admin" ? "admin-1" : "user-1");
    }
    if (role === "manager" || name === "admin") {
      await expect(api.access()).resolves.toEqual([]);
    } else {
      await expect(api.access()).rejects.toMatchObject({code:denied ?? "FORBIDDEN"});
      expect(db.listInventoryAccess).not.toHaveBeenCalled();
    }
  });

  it("checks the current role again before replaying a movement", async () => {
    const db = await import("./db");
    inventoryRole.mockResolvedValueOnce("operator").mockResolvedValue(null);
    const api = makeCaller(client).inventory;
    await expect(api.me()).resolves.toMatchObject({role:"operator"});
    await expect(api.record(movement)).rejects.toMatchObject({code:"FORBIDDEN"});
    expect(db.applyInventoryOperation).not.toHaveBeenCalled();
  });
});

describe("customer quote history", () => {
  const email = "buyer@example.org";
  const owner = { ...client, user: { id: "customer", email, role: "user" } as never };
  const basic = {
    id: "11111111-1111-4111-8111-111111111111",
    createdAt: new Date("2026-02-01T12:00:00Z"), status: "new",
    productCode: null, quantity: null, quotationSentAt: null,
    quotationUnitPrice: "12.00", quotationCurrency: "EUR", quotationValidUntil: "2000-01-01",
    quotationAdminNote: "Private draft",
  };

  it("returns every requested line without unpublished offer data or internal ids", async () => {
    accountRequests.mockResolvedValueOnce([{...basic, items: [
      {id:"internal-a",code:"A",name:"First",quantity:3,price:"12.00"},
      {id:"internal-b",code:"B",name:"Second",quantity:2},
    ]}]);
    const result = await makeCaller(owner).quotes.mineByEmail({email:email.toUpperCase()});
    expect(accountRequests).toHaveBeenCalledWith("customer");
    expect(result).toHaveLength(1);
    expect(result[0].items).toEqual([
      {productCode:"A",name:"First",quantity:3},
      {productCode:"B",name:"Second",quantity:2},
    ]);
    expect(result[0]).toMatchObject({
      productCode:null, quantity:null, quotationUnitPrice:null, quotationCurrency:null,
      quotationValidUntil:null, quotationNote:null, expired:false,
    });
  });

  it("retains free-form requests and legacy published single-line offers", async () => {
    accountRequests.mockResolvedValueOnce([
      {...basic, items:null},
      {...basic, items:null, productCode:"OLD-1", quantity:"4", quotationSentAt:new Date(), quotationAdminNote:"Published"},
    ]);
    const [contact,offer] = await makeCaller(owner).quotes.mineByEmail({email});
    expect(contact.items).toEqual([]);
    expect(offer.items).toEqual([{productCode:"OLD-1",name:null,quantity:"4"}]);
    expect(offer).toMatchObject({quotationNote:"Published", quotationUnitPrice:"12.00", expired:true});
  });

  it("does not query another customer's requests or allow access without a session", async () => {
    await expect(makeCaller(owner).quotes.mineByEmail({email:"other@example.org"})).resolves.toEqual([]);
    await expect(makeCaller(anonymous).quotes.mineByEmail({email})).rejects.toMatchObject({code:"UNAUTHORIZED"});
    expect(accountRequests).not.toHaveBeenCalled();
  });
});

describe("customer commercial files", () => {
  const owner = { ...client, user: { id: "customer", email: "Client@Example.org", role: "user" } as never };
  it("lists only the logged-in email commercial files", async () => {
    orderFiles.listCustomerOrdersForEmail.mockResolvedValueOnce([{ id: "c1", reference: "CMD-2026-001" }]);
    const rows = await makeCaller(owner).customerOrders.mine();
    expect(rows).toEqual([{ id: "c1", reference: "CMD-2026-001" }]);
    expect(orderFiles.listCustomerOrdersForEmail).toHaveBeenCalledWith("Client@Example.org");
    await expect(makeCaller(anonymous).customerOrders.mine()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
  it("serves a document PDF only to the matching email", async () => {
    const documentId = "11111111-1111-4111-8111-111111111111";
    orderFiles.getCustomerOrderPdfForEmail.mockResolvedValueOnce("JVBERi0=");
    await expect(makeCaller(owner).customerOrders.myDocumentPdf({ documentId })).resolves.toEqual({ pdf: "JVBERi0=" });
    expect(orderFiles.getCustomerOrderPdfForEmail).toHaveBeenCalledWith(documentId, "Client@Example.org");
    orderFiles.getCustomerOrderPdfForEmail.mockResolvedValueOnce(null);
    await expect(makeCaller(owner).customerOrders.myDocumentPdf({ documentId })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

const VALID_QUOTE = {
  fullName: "Mehmet Yılmaz",
  email: "mehmet@example.com",
  message: "Nous cherchons 20 vérins de direction pour M113 A2.",
  locale: "fr" as const,
};

// Mock call counts must not leak between tests.
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(recentQuoteCount).mockResolvedValue(0);
});

it("publishes the quotation in the account even when email fails", async () => {
  const {saveQuoteResponse}=await import("./db");
  const offer={id:"11111111-1111-4111-8111-111111111111",amount:"25.00",currency:"EUR" as const,validUntil:"2099-01-01"};
  const result=await makeCaller(admin).quotes.sendQuotation(offer);
  expect(saveQuoteResponse).toHaveBeenCalledWith(expect.objectContaining(offer));
  expect(result).toMatchObject({published:true,sent:false});
});

it("does not send a single-price quotation for a multi-reference request", async () => {
  const { getQuoteRequestedParts, saveQuoteResponse } = await import("./db");
  vi.mocked(getQuoteRequestedParts).mockResolvedValue([
    { id: "a", code: "REF-01", name: "Part one", quantity: 1 },
    { id: "b", code: "REF-02", name: "Part two", quantity: 2 },
  ]);
  const result = await makeCaller(admin).quotes.sendQuotation({
    id: "11111111-1111-4111-8111-111111111111", amount: "25.00", currency: "EUR", validUntil: "2099-01-01",
  });
  expect(result).toMatchObject({ sent: false });
  expect(result.detail).toContain("plusieurs références");
  expect(saveQuoteResponse).not.toHaveBeenCalled();
  vi.mocked(getQuoteRequestedParts).mockResolvedValue([]);
});

describe("quotes.submit", () => {
  it("stores the request and reports that no e-mail went out when the key is absent", async () => {
    const caller = makeCaller(anonymous);
    const res = await caller.quotes.submit(VALID_QUOTE);

    expect(createQuote).toHaveBeenCalledOnce();
    expect(sendQuoteNotification).toHaveBeenCalledOnce();
    // The UI relies on this to avoid claiming "e-mail sent" when it was not.
    expect(res.emailSent).toBe(false);
    expect(res.emailReason).toBe("not_configured");
    expect(res.emailDetail).toBeNull();
    expect(res.reference).toMatch(/^DEV-\d{4}-/);
  });

  it("rejects a message that is too short before touching the database", async () => {
    const caller = makeCaller(anonymous);
    // Input validation runs before the resolver, so the caller rejects with
    // BAD_REQUEST and the database is never touched.
    const err = await caller.quotes.submit({ ...VALID_QUOTE, message: "court" }).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
    expect(createQuote).not.toHaveBeenCalled();
  });

  it("lists the selected references in the message so a batch request is readable", async () => {
    const caller = makeCaller(anonymous);
    await caller.quotes.submit({
      ...VALID_QUOTE,
      items: [
        { productCode: "REF-01", quantity: 4 },
        { productCode: "REF-02", quantity: 2 },
      ],
    });
    const sent = vi.mocked(createQuote).mock.calls.at(-1)?.[0];
    expect(sent?.message).toContain("REF-01 x 4");
    expect(sent?.message).toContain("REF-02 x 2");
    // Two lines: no single reference is singled out in its own column.
    expect(sent?.productCode).toBeNull();
    expect(sent?.quantity).toBeNull();
  });

  it("keeps reference and quantity in their columns for a single-line selection", async () => {
    const caller = makeCaller(anonymous);
    await caller.quotes.submit({ ...VALID_QUOTE, items: [{ productCode: "REF-01", quantity: 7 }] });
    const sent = vi.mocked(createQuote).mock.calls.at(-1)?.[0];
    expect(sent?.productCode).toBe("REF-01");
    expect(sent?.quantity).toBe("7");
    expect(sent?.message).toContain("REF-01 x 7");
  });

  it("accepts name and email alone with validated lines and ignores client pricing", async () => {
    const result = await makeCaller(anonymous).quotes.submit({
      fullName:"Test Buyer", email:"test@example.org",
      items:[{productCode:"REF-01", quantity:3, amount:"0.01"} as {productCode:string; quantity:number}],
    });
    expect(result).not.toHaveProperty("amount");
    const [request, parts] = vi.mocked(createQuote).mock.calls[0];
    expect(request.message).toContain("REF-01 x 3");
    expect(parts?.[0]).not.toHaveProperty("amount");
  });

  it("refuses invalid selections before saving or notifying", async () => {
    const { catalogueQuoteParts } = await import("./db");
    vi.mocked(catalogueQuoteParts).mockResolvedValueOnce([]);
    await expect(makeCaller(anonymous).quotes.submit({...VALID_QUOTE,
      items:[{productCode:"invalid", quantity:1}]})).rejects.toMatchObject({code:"BAD_REQUEST"});
    expect(createQuote).not.toHaveBeenCalled();
    expect(sendQuoteNotification).not.toHaveBeenCalled();
  });

  it("refuses more than 50 lines in one request", async () => {
    const caller = makeCaller(anonymous);
    const items = Array.from({ length: 51 }, (_, i) => ({ productCode: `REF-${i}`, quantity: 1 }));
    const err = await caller.quotes.submit({ ...VALID_QUOTE, items }).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });

  it("throttles repeated submissions from the same address", async () => {
    vi.mocked(recentQuoteCount).mockResolvedValueOnce(3);
    const caller = makeCaller(anonymous);
    const err = await caller.quotes.submit(VALID_QUOTE).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("TOO_MANY_REQUESTS");
  });

  it("allows only an identical replay after the third request", async () => {
    const { replayQuote } = await import("./db");
    const caller = makeCaller(anonymous);
    const input = { ...VALID_QUOTE, submissionId: "33333333-3333-4333-8333-333333333333", contactReceipt: true };
    vi.mocked(recentQuoteCount).mockResolvedValue(3);
    vi.mocked(replayQuote).mockResolvedValueOnce({
      id: "22222222-2222-4222-8222-222222222222", emailSent: true, duplicate: true,
    } as never);
    expect(await caller.quotes.submit(input)).toMatchObject({ emailSent: true });
    await expect(caller.quotes.submit({ ...input, message: "A different request" }))
      .rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(createQuote).not.toHaveBeenCalled();
    expect(sendQuoteNotification).not.toHaveBeenCalled();
  });

  it("stores once and notifies once when the same submission is replayed", async () => {
    const submissionId = "33333333-3333-4333-8333-333333333333";
    const stored = {
      id: "22222222-2222-4222-8222-222222222222",
      emailSent: false,
      createdAt: new Date("2026-12-29T00:00:00Z"),
    };
    const caller = makeCaller(anonymous);
    vi.mocked(createQuote).mockResolvedValueOnce(stored as never);
    const first = await caller.quotes.submit({ ...VALID_QUOTE, submissionId });
    vi.mocked(createQuote).mockResolvedValueOnce({ ...stored, duplicate: true } as never);
    const second = await caller.quotes.submit({ ...VALID_QUOTE, submissionId });
    expect(createQuote).toHaveBeenLastCalledWith(expect.objectContaining({ submissionId }), [], false);
    expect(sendQuoteNotification).toHaveBeenCalledOnce();
    expect(second.reference).toBe(first.reference);
    expect(second.emailSent).toBe(false);
  });
});

describe("admin procedures", () => {
  it("refuses an anonymous caller", async () => {
    const caller = makeCaller(anonymous);
    const err = await caller.admin.stats().catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("refuses a signed-in client without the admin role", async () => {
    const caller = makeCaller(client);
    const err = await caller.admin.orders({}).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });

  it("lets an admin read the dashboard stats", async () => {
    const caller = makeCaller(admin);
    const res = await caller.admin.stats();
    expect(res.quotes).toHaveProperty("new");
    expect(res.orders).toBeTypeOf("object");
  });
});

describe("orders", () => {
  it("refuses an anonymous caller on the client area", async () => {
    const caller = makeCaller(anonymous);
    const err = await caller.orders.mine().catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("UNAUTHORIZED");
  });

  it("returns only the caller's own orders", async () => {
    const caller = makeCaller(client);
    const res = await caller.orders.mine();
    expect(Array.isArray(res)).toBe(true);
  });
});

describe("products", () => {
  it("exposes the public catalogue without authentication", async () => {
    const caller = makeCaller(anonymous);
    const res = await caller.products.list();
    expect(Array.isArray(res)).toBe(true);
  });

  it("keeps the admin catalogue behind the admin role", async () => {
    const caller = makeCaller(client);
    const err = await caller.products.adminList().catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });
});

describe("products.globalSearch", () => {
  it("is open to visitors and only searches active references", async () => {
    const { searchGlobalProducts } = await import("./db");
    const res = await makeCaller(anonymous).products.globalSearch({ term: "5945" });
    expect(res.includeInactive).toBe(false);
    expect(searchGlobalProducts).toHaveBeenCalledWith("5945", { limit: undefined, includeInactive: false });
  });

  it("lets an administrator include inactive references", async () => {
    const { searchGlobalProducts } = await import("./db");
    const res = await makeCaller(admin).products.globalSearch({ term: "filtre", limit: 10 });
    expect(res.includeInactive).toBe(true);
    expect(searchGlobalProducts).toHaveBeenCalledWith("filtre", { limit: 10, includeInactive: true });
  });

  it("rejects an empty term", async () => {
    await expect(makeCaller(anonymous).products.globalSearch({ term: "   " })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("products.categories (admin)", () => {
  const CATEGORY = {
    slug: "m-113",
    nameTr: "M113 Serisi",
    nameFr: "Série M113",
    nameEn: "M113 Series",
    nameAr: "سلسلة M113",
  };

  it("refuses a non-admin caller", async () => {
    const err = await makeCaller(client).products.categoriesAdmin().catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("FORBIDDEN");
  });

  it("lists categories with their product count", async () => {
    const rows = await makeCaller(admin).products.categoriesAdmin();
    expect(rows[0]).toMatchObject({ slug: "m-1117-serisi", productCount: 3 });
  });

  it("rejects a slug that is not lowercase-with-hyphens", async () => {
    const err = await makeCaller(admin)
      .products.createCategory({ ...CATEGORY, slug: "M 113 Series!" })
      .catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });

  it("maps a duplicate slug to CONFLICT", async () => {
    const q = await import("./db");
    vi.mocked(q.createProductCategory).mockRejectedValueOnce(new q.DuplicateCategorySlugError("déjà pris"));
    const err = await makeCaller(admin).products.createCategory(CATEGORY).catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
  });

  it("maps a category that still holds products to CONFLICT", async () => {
    const q = await import("./db");
    vi.mocked(q.deleteProductCategory).mockRejectedValueOnce(new q.CategoryInUseError(12));
    const err = await makeCaller(admin)
      .products.deleteCategory({ id: "11111111-1111-4111-8111-111111111111" })
      .catch((e) => e);
    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
  });

  it("saves an edited category and writes an audit line", async () => {
    const q = await import("./db");
    const row = await makeCaller(admin)
      .products.updateCategory({ id: "11111111-1111-4111-8111-111111111111", patch: { nameFr: "Série M113" } })
      .catch((e) => e);
    expect(row).toMatchObject({ nameFr: "Série M113" });
    expect(q.writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "category.update", entity: "product_category" }),
    );
  });
});

describe("catalogue audits and internal price export", () => {
  const priceRows = [{
    id: "p-1", productId: "product-1", code: "STK-1", nsn: "2530-01-412-7788", partNumber: "P-1",
    name: "Filtre à huile", amount: "12.50", currency: "EUR",
    validFrom: "2026-12-01", validUntil: null, note: "Prix usine",
    publicVisible: false, sampleAmount: "3.00", createdAt: new Date("2026-12-01T10:00:00Z"),
  }];
  const seoReport = {
    totalActive: 2, counts: { nameUk: 1, photo: 1 }, totalWithIssues: 1, total: 1,
    page: 1, pageSize: 6000,
    items: [{ code: "STK-2", nsn: null, partNumber: null, nameFr: "Joint", issues: ["nameUk", "photo"] }],
  };

  it("keeps audits and internal exports behind the admin role", async () => {
    const db = await import("./db");
    for (const context of [anonymous, client]) {
      const caller = makeCaller(context);
      const code = context.user ? "FORBIDDEN" : "UNAUTHORIZED";
      await expect(caller.products.imageAudit({})).rejects.toMatchObject({ code });
      await expect(caller.products.seoAudit({})).rejects.toMatchObject({ code });
      await expect(caller.products.exportSeoAudit()).rejects.toMatchObject({ code });
      await expect(caller.commercialPrices.exportXlsx({})).rejects.toMatchObject({ code });
      await expect(caller.commercialPrices.update({ id: "3fa85f64-5717-4562-b3fc-2c963f66afa6", publicVisible: true })).rejects.toMatchObject({ code });
    }
    expect(db.productImageAudit).not.toHaveBeenCalled();
    expect(db.productSeoAudit).not.toHaveBeenCalled();
    expect(db.listProductPriceHistory).not.toHaveBeenCalled();
    expect(db.updateProductPrice).not.toHaveBeenCalled();
  });

  it("exports a filtered internal price workbook and writes an audit line", async () => {
    const db = await import("./db");
    vi.mocked(db.listProductPriceHistory).mockResolvedValueOnce(priceRows as never);
    const result = await makeCaller(admin).commercialPrices.exportXlsx({ term: "STK-1" });
    expect(db.listProductPriceHistory).toHaveBeenCalledWith("STK-1", 5000);
    expect(result.filename).toMatch(/^semel-tarifs-internes-\d+\.xlsx$/);
    expect(result.internal).toBe(true);
    expect(result.rows).toBe(1);
    expect(Buffer.from(result.base64, "base64").subarray(0, 2).toString("latin1")).toBe("PK");
    expect(db.writeAudit).toHaveBeenCalledWith(expect.objectContaining({
      action: "price.export", entity: "product_price", after: { term: "STK-1", rows: 1 },
    }));
  });

  it("updates a price line and audits the explicit publication (#186)", async () => {
    const db = await import("./db");
    const priceId = "3fa85f64-5717-4562-b3fc-2c963f66afa6";
    vi.mocked(db.updateProductPrice).mockResolvedValueOnce({ id: priceId, productId: "product-1", productCode: "STK-1", publicVisible: true, minQty: 5 } as never);
    const result = await makeCaller(admin).commercialPrices.update({ id: priceId, publicVisible: true, minQty: 5 });
    expect(db.updateProductPrice).toHaveBeenCalledWith(priceId, { publicVisible: true, minQty: 5 });
    expect(db.writeAudit).toHaveBeenCalledWith(expect.objectContaining({
      action: "price.update", entity: "product_price", entityId: priceId,
      after: expect.objectContaining({ productCode: "STK-1", publicVisible: true, minQty: 5 }),
    }));
    expect(result).toMatchObject({ productCode: "STK-1" });
  });

  it("rejects an update on an unknown price line", async () => {
    const db = await import("./db");
    vi.mocked(db.updateProductPrice).mockResolvedValueOnce(null as never);
    await expect(makeCaller(admin).commercialPrices.update({ id: "3fa85f64-5717-4562-b3fc-2c963f66afa6", note: null }))
      .rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("exports the full SEO audit report and passes missing-field filters", async () => {
    const db = await import("./db");
    vi.mocked(db.productSeoAudit).mockResolvedValueOnce(seoReport as never);
    const result = await makeCaller(admin).products.exportSeoAudit();
    expect(db.productSeoAudit).toHaveBeenCalledWith({ page: 1, pageSize: 6000 });
    expect(result.filename).toMatch(/^semel-audit-seo-\d+\.xlsx$/);
    expect(result.rows).toBe(1);
    expect(Buffer.from(result.base64, "base64").subarray(0, 2).toString("latin1")).toBe("PK");
    expect(db.writeAudit).toHaveBeenCalledWith(expect.objectContaining({ action: "catalogue.seoExport" }));

    await makeCaller(admin).products.adminPaged({ missing: "uk", missingField: "description" });
    expect(db.listProductsAdminPaged).toHaveBeenCalledWith(expect.objectContaining({
      missing: "uk", missingField: "description",
    }));
  });
});

describe("Dedicated administrator",()=>{
  const ownerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const owner = { ...admin, user: { id: ownerId, role: "admin", email: "owner@example.org" } as never };
  const promotion = { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", role: "admin" } as const;

  it("rejects anonymous, client, inventory and ordinary admin role changes before writing", async () => {
    const q = await import("./db");
    vi.stubEnv("SUPER_ADMIN_ID", ownerId);
    try {
      await expect(makeCaller(anonymous).admin.setUserRole(promotion)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(makeCaller(admin).admin.setUserRole(promotion)).rejects.toMatchObject({ code: "FORBIDDEN" });
      for (const role of [null, "viewer", "operator", "manager"]) {
        inventoryRole.mockResolvedValueOnce(role);
        const api = makeCaller(client);
        if (role) await expect(api.inventory.me()).resolves.toMatchObject({ role });
        else await expect(api.inventory.me()).rejects.toMatchObject({ code: "FORBIDDEN" });
        await expect(api.admin.setUserRole(promotion)).rejects.toMatchObject({ code: "FORBIDDEN" });
      }
      vi.stubEnv("SUPER_ADMIN_ID", "user-1");
      await expect(makeCaller(client).admin.setUserRole(promotion)).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(q.setUserRole).not.toHaveBeenCalled();
      expect(q.writeAudit).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("protects the owner, audits one promotion and checks revocation on the next request", async () => {
    const q = await import("./db");
    vi.stubEnv("SUPER_ADMIN_ID", ownerId);
    try {
      const api = makeCaller(owner).admin;
      await expect(api.setUserRole({ id: ownerId, role: "user" })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(api.setUserRole(promotion)).resolves.toEqual(promotion);
      vi.stubEnv("SUPER_ADMIN_ID", "");
      await expect(api.setUserRole(promotion)).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(q.setUserRole).toHaveBeenCalledTimes(1);
      expect(q.setUserRole).toHaveBeenCalledWith(promotion.id, "admin");
      expect(q.writeAudit).toHaveBeenCalledTimes(1);
      expect(q.writeAudit).toHaveBeenCalledWith(expect.objectContaining({
        actorId: ownerId, action: "user.role", entity: "user",
        entityId: promotion.id, after: { role: "admin" },
      }));
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("requires both the admin role and the configured id",async()=>{
    vi.stubEnv("SUPER_ADMIN_ID","admin-1");
    try{
      await expect(makeCaller(client).admin.privileges()).rejects.toMatchObject({code:"FORBIDDEN"});
      expect(await makeCaller(admin).admin.privileges()).toEqual({superAdmin:true});
      vi.stubEnv("SUPER_ADMIN_ID","");
      expect(await makeCaller(admin).admin.privileges()).toEqual({superAdmin:false});
      await expect(makeCaller(admin).admin.setUserRole({id:"11111111-1111-4111-8111-111111111111",role:"admin"})).rejects.toMatchObject({code:"FORBIDDEN"});
    }finally{vi.unstubAllEnvs()}
  });
});

describe("statut public de la messagerie", () => {
  it("n'expose l'adresse de réception configurée qu'aux administrateurs", async () => {
    for (const caller of [makeCaller(anonymous), makeCaller(client)]) {
      expect(await caller.quotes.deliveryStatus()).toEqual({
        configured: true, recipient: null, enabled: true,
      });
      expect(await caller.returns.deliveryStatus()).toEqual({
        configured: true, recipient: null, enabled: true,
      });
    }
    expect(await makeCaller(admin).quotes.deliveryStatus()).toEqual({
      configured: true, recipient: "private-inbox@semelsavunma.com.tr", enabled: true,
    });
    expect(await makeCaller(admin).returns.deliveryStatus()).toEqual({
      configured: true, recipient: "private-inbox@semelsavunma.com.tr", enabled: true,
    });
  });
});

describe("Blog permissions", () => {
  it("requires an authenticated session for the editorial dashboard", async () => {
    await expect(makeCaller(anonymous).blog.adminList()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
  it("denies editorial access to a customer", async () => {
    await expect(makeCaller(client).blog.adminList()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});



vi.mock("./services/production-backups", () => ({
  productionBackupStatus: vi.fn(async (canManage: boolean) => ({ canManage })),
  setProductionBackupEnabled: vi.fn(async (enabled: boolean) => ({ enabled })),
}));

describe("Production backup integration permissions", () => {
  it("does not expose history to anonymous users or customers", async () => {
    await expect(makeCaller(anonymous).integrations.productionBackupStatus()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(makeCaller(client).integrations.productionBackupStatus()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("lets admins view status and restricts changes to the designated super administrator", async () => {
    vi.stubEnv("SUPER_ADMIN_ID", "");
    try {
      expect(await makeCaller(admin).integrations.productionBackupStatus()).toMatchObject({ canManage: false });
      await expect(makeCaller(admin).integrations.setProductionBackupEnabled({ enabled: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
      vi.stubEnv("SUPER_ADMIN_ID", "admin-1");
      expect(await makeCaller(admin).integrations.productionBackupStatus()).toMatchObject({ canManage: true });
      expect(await makeCaller(admin).integrations.setProductionBackupEnabled({ enabled: true })).toEqual({ enabled: true });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
describe("communication boundaries",()=>{
  it("requires a session to read activity",async()=>{
    await expect(makeCaller(anonymous).activity()).rejects.toMatchObject({code:"UNAUTHORIZED"});
  });
  it("does not allow clients to send desk mail",async()=>{
    await expect(makeCaller(client).quotes.reply({id:"11111111-1111-4111-8111-111111111111",message:"test"})).rejects.toMatchObject({code:"FORBIDDEN"});
  });
  it("rejects a recipient override even for admins",async()=>{
    await expect(makeCaller(admin).quotes.reply({id:"11111111-1111-4111-8111-111111111111",message:"test",...{to:"x@example.org"}})).rejects.toMatchObject({code:"BAD_REQUEST"});
  });
  it("blocks customer campaign drafts",async()=>{
    await expect(makeCaller(client).campaignDraft({template:"news"})).rejects.toMatchObject({code:"FORBIDDEN"});
  });
});

describe("local email draft entry point", () => {
  it("keeps both generation and deployment status restricted to administrators", async () => {
    await expect(makeCaller(anonymous).integrations.localMailDraftStatus()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(makeCaller(client).integrations.localMailDraftStatus()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(makeCaller(client).integrations.localMailDraft({ notes: "Synthetic test", locale: "en" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("is fail-closed when the local worker is not explicitly enabled", async () => {
    vi.stubEnv("SEMEL_LOCAL_MAIL_DRAFTS_ENABLED", "false");
    try {
      await expect(makeCaller(admin).integrations.localMailDraftStatus()).resolves.toEqual({ configured: false });
      await expect(makeCaller(admin).integrations.localMailDraft({ notes: "Synthetic test", locale: "en" }))
        .rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("external Mailbox drafts", () => {
  const input = { provider: "openrouter", locale: "fr", notes: "Confirmer la réception.", externalConsent: true } as const;

  it("keeps configuration status and draft actions for admins only", async () => {
    await expect(makeCaller(anonymous).integrations.cloudMailDraftStatus()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(makeCaller(client).integrations.cloudMailDraft(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("fails without configured opt-in and rejects addresses before any external request", async () => {
    vi.stubEnv("SEMEL_MAIL_DRAFT_OPENROUTER_FREE_ZDR", "false");
    try {
      const caller = makeCaller(admin);
      await expect(caller.integrations.cloudMailDraftStatus()).resolves.toHaveProperty("openrouter", false);
      await expect(caller.integrations.cloudMailDraft(input)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
      await expect(caller.integrations.cloudMailDraft({ ...input, notes: "quelquun@example.test" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("administrative API-key settings", () => {
  const action = { provider: "groq", action: "enable", key: "gsk_fake_only_router_test", freeOnly: true, zeroRetention: true } as const;

  it("allows only the configured super-admin to write, and never returns the secret", async () => {
    vi.stubEnv("SUPER_ADMIN_ID", "other-id");
    try {
      const caller = makeCaller(admin);
      await expect(makeCaller(client).integrations.cloudMailProviderSettings()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.integrations.cloudMailProviderSettings()).resolves.toMatchObject({ canManage: false });
      await expect(caller.integrations.updateCloudMailProvider(action)).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(saveIntegration).not.toHaveBeenCalled();

      vi.stubEnv("SUPER_ADMIN_ID", "admin-1");
      const row = { provider: "maildraft.groq" as const, settings: { enabled: "true", freeOnly: "true", zeroRetention: "true" }, secret: action.key, updatedAt: new Date(0) };
      vi.mocked(readIntegration).mockResolvedValueOnce(row);
      await expect(caller.integrations.updateCloudMailProvider(action))
        .resolves.toEqual({ enabled: true, configured: true, source: "admin" });
      expect(saveIntegration).toHaveBeenCalledWith({ provider: "maildraft.groq", secret: action.key, settings: row.settings, updatedBy: "admin-1" });
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("redacts storage errors and never silently falls back to an environment key on storage failure", async () => {
    vi.stubEnv("SUPER_ADMIN_ID", "admin-1");
    vi.stubEnv("SEMEL_MAIL_DRAFT_GROQ_FREE_ZDR", "true");
    vi.stubEnv("SEMEL_MAIL_DRAFT_GROQ_KEY", "gsk_fake_only_environment");
    try {
      const caller = makeCaller(admin);
      vi.mocked(saveIntegration).mockRejectedValueOnce(new Error("db failure with private query details"));
      const error = await caller.integrations.updateCloudMailProvider(action).catch(e=>e) as TRPCError;
      expect(error.code).toBe("SERVICE_UNAVAILABLE");
      expect(error.message).not.toContain("private query");
      vi.mocked(readIntegration).mockRejectedValueOnce(new Error("DB unavailable"));
      await expect(caller.integrations.cloudMailDraft({ provider: "groq", locale: "fr", notes: "Confirmer la réception.", externalConsent: true }))
        .rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("mail draft editorial preferences", () => {
  const preferences = { tone: "formal", length: "standard", structure: "bullets", language: "tr", localGuideline: "Terminer par une prochaine étape." } as const;
  it("gives admin readers safe defaults and reserves writing for the super-admin", async () => {
    vi.stubEnv("SUPER_ADMIN_ID","other-id");
    try {
      const caller = makeCaller(admin);
      await expect(caller.integrations.mailDraftPreferences()).resolves.toEqual({
        canManage: false, preferences: { tone: "professional", length: "short", structure: "paragraphs", language: "current", localGuideline: "" },
      });
      await expect(caller.integrations.saveMailDraftPreferences(preferences)).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(saveIntegration).not.toHaveBeenCalled();

      vi.stubEnv("SUPER_ADMIN_ID", "admin-1");
      await expect(caller.integrations.saveMailDraftPreferences({
        ...preferences, baseInstructions: "arbitrary system prompt",
      } as typeof preferences)).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(caller.integrations.saveMailDraftPreferences({
        ...preferences, localGuideline: "Écrire à contact@example.test",
      })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(caller.integrations.saveMailDraftPreferences(preferences)).resolves.toEqual(preferences);
      expect(saveIntegration).toHaveBeenCalledWith({ provider: "maildraft.editorial", settings: preferences, clearSecret: true, updatedBy: "admin-1" });
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

vi.mock("./services/release-dispatch", () => ({
  dispatchConfigured: () => true,
  verifyReleaseSelection: vi.fn(async () => undefined),
  dispatchRelease: vi.fn(async () => ({ status: "running", detail: "github-run:1" })),
  readDispatchResult: vi.fn(async () => null),
}));
vi.mock("./services/release-control", () => ({
  readMaintenance: vi.fn(async () => ({ active: false, message: null, until: null, updatedAt: null })),
  setMaintenance: vi.fn(async (input: { active: boolean; message?: string | null }) => ({
    active: input.active, message: input.message ?? null, until: null, updatedAt: new Date(),
  })),
  listDecisions: vi.fn(async () => []),
  activeDecision: vi.fn(async () => null),
  listReleaseCandidates: vi.fn(async () => ({
    main: "a".repeat(40),
    candidates: [{ tag: "v2026.12.26-1", url: "https://example.test/r", commit: "a".repeat(40), publishedAt: null, eligible: true, reason: "eligible" }],
  })),
  requestReleaseAction: vi.fn(async (input: { action: string; tag: string }) => ({
    decision: { id: "11111111-1111-4111-8111-111111111111", action: input.action, tag: input.tag, commitSha: "a".repeat(40), status: "requested", createdAt: new Date() },
    candidate: { tag: input.tag, url: "https://example.test/r", commit: "a".repeat(40), publishedAt: null, eligible: true, reason: "eligible" },
  })),
  finishDecision: vi.fn(async (input: { id: string; status: string }) => ({ id: input.id, status: input.status })),
}));

describe("release control permissions", () => {
  it("keeps the release control screen for administrators only", async () => {
    await expect(makeCaller(anonymous).admin.releaseControl()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(makeCaller(client).admin.releaseControl()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("restricts maintenance and deployment decisions to the super administrator", async () => {
    vi.stubEnv("SUPER_ADMIN_ID", "");
    try {
      await expect(makeCaller(admin).admin.setMaintenance({ active: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(makeCaller(admin).admin.requestReleaseAction({
        action: "deploy", tag: "v2026.12.26-1", confirmTag: "v2026.12.26-1",
      })).rejects.toMatchObject({ code: "FORBIDDEN" });
      vi.stubEnv("SUPER_ADMIN_ID", "admin-1");
      await expect(makeCaller(admin).admin.setMaintenance({ active: true, message: "Mise à jour" }))
        .resolves.toMatchObject({ active: true, message: "Mise à jour" });
      await expect(makeCaller(admin).admin.requestReleaseAction({
        action: "deploy", tag: "v2026.12.26-1", confirmTag: "v2026.12.26-1",
      })).rejects.toMatchObject({code:"PRECONDITION_FAILED"});
      await expect(makeCaller(admin).admin.requestReleaseAction({
        action: "deploy", tag: "v2026.12.26-1", confirmTag: "v2026.12.26-1", expectedCommit: "a".repeat(40),
      })).resolves.toMatchObject({ decision: { status: "running", tag: "v2026.12.26-1" } });
      const service = await import("./services/release-dispatch");
      expect(service.dispatchRelease).toHaveBeenCalledTimes(1);
      expect(service.dispatchRelease).toHaveBeenCalledWith({tag:"v2026.12.26-1", commit:"a".repeat(40)});
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("exposes the maintenance state and candidates to admins", async () => {
    const result = await makeCaller(admin).admin.releaseControl();
    expect(result).toMatchObject({ maintenance: { active: false }, candidates: [{ tag: "v2026.12.26-1" }] });
  });
});

describe("push device registration isolation (#75)", () => {
  const token = "fid-abcdefghijklmnopqrstuvwxyz0123456789";

  it("refuses a Stock device for a customer without store access", async () => {
    inventoryRole.mockResolvedValue(null);
    await expect(makeCaller(client).auth.registerPushDevice({ token, app: "stock" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    inventoryRole.mockResolvedValue("viewer");
    await expect(makeCaller(client).auth.registerPushDevice({ token, app: "stock" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("accepts a Stock device for a store operator or manager and for an admin", async () => {
    const db = await import("./db");
    for (const role of ["operator", "manager"]) {
      inventoryRole.mockResolvedValue(role);
      await expect(makeCaller(client).auth.registerPushDevice({ token, app: "stock" }))
        .resolves.toEqual({ ok: true });
      expect(db.registerPushDevice).toHaveBeenLastCalledWith({ userId: "user-1", token, app: "stock" });
    }
    await expect(makeCaller(admin).auth.registerPushDevice({ token, app: "stock" }))
      .resolves.toEqual({ ok: true });
  });

  it("accepts a Client device only for a customer account", async () => {
    const db = await import("./db");
    await expect(makeCaller(client).auth.registerPushDevice({ token, app: "client" }))
      .resolves.toEqual({ ok: true });
    expect(db.registerPushDevice).toHaveBeenLastCalledWith({ userId: "user-1", token, app: "client" });
    await expect(makeCaller(admin).auth.registerPushDevice({ token, app: "client" }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("carrier packing list access", () => {
  const shipmentId = "3ae5d21b-e2ab-4fe2-8c4d-611139b720bd";
  const delivery = { shipmentId, recipient: "delivery@example.invalid", carrier: "Test", confirmed: true as const };
  it("keeps dispatch and the carrier address private", async () => {
    for (const context of [anonymous, client]) {
      const code = context.user ? "FORBIDDEN" : "UNAUTHORIZED";
      const api = makeCaller(context).commercialFlow;
      await expect(api.carrierDelivery({ shipmentId })).rejects.toMatchObject({ code });
      await expect(api.sendCarrierPacking(delivery)).rejects.toMatchObject({ code });
    }
  });
  it("rejects missing consent, multiple recipients and injected attachments before any query", async () => {
    const api = makeCaller(admin).commercialFlow;
    for (const patch of [{ confirmed: false }, { recipient: "a@example.org,b@example.org" },
      { recipient: "a@example.org\r\nCc: b@example.org" }, { pdf: "not-from-archive" }]) {
      const payload = { ...delivery, ...patch };
      await expect(api.sendCarrierPacking(payload as typeof delivery)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
  });
});
