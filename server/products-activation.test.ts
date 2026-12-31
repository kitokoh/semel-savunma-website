// Recette #186 — la règle d'activation des fiches (« au moins un couple
// nom + description dans une même langue, plus une référence ») ne vit plus
// seulement dans l'écran admin : le routeur la fait respecter aussi.
// Données fictives, aucun accès base : `./db` est remplacé par des espions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeCaller } from "./_core/test-caller";

const dbMocks = vi.hoisted(() => ({
  getProductById: vi.fn(),
  getProductsForActivation: vi.fn(),
  updateProduct: vi.fn(),
  createProduct: vi.fn(),
  bulkUpdateProducts: vi.fn(),
  writeAudit: vi.fn(),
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
  storageCommit: vi.fn(),
  storageDeleteOwned: vi.fn(),
  storageListByOwner: vi.fn(),
  storagePutUrl: vi.fn(),
  StorageError: class StorageError extends Error {},
}));

vi.mock("./services/email", () => ({
  sendCustomerQuotation: vi.fn(async () => ({ sent: false, detail: "offline" })),
  emailConfigured: () => false,
  emailDeliveryStatus: vi.fn(async () => ({ configured: true })),
  quoteRecipient: () => "info@example.invalid",
  sendQuoteNotification: vi.fn(async () => ({ sent: false })),
  sendOrderStatusEmail: vi.fn(async () => ({ sent: false })),
}));

vi.mock("./db", () => ({
  ...dbMocks,
  getProductById: dbMocks.getProductById,
  updateProduct: dbMocks.updateProduct,
  createProduct: dbMocks.createProduct,
  bulkUpdateProducts: dbMocks.bulkUpdateProducts,
  writeAudit: dbMocks.writeAudit,
  DuplicateCodeError: class DuplicateCodeError extends Error {},
  inventoryRoleForUser: vi.fn(async () => "operator"),
  ORDER_STATUSES: [],
}));

const admin = { c: {} as never, db: {} as never, user: { id: "admin-1", email: "admin@example.test", role: "admin" } as never };
const operator = { c: {} as never, db: {} as never, user: { id: "op-1", email: "op@example.test", role: "user" } as never };

/** Fiche fictive complète (une seule langue complète : fr). */
const complete = {
  id: "11111111-1111-4111-8111-111111111111",
  code: "REC-186-0001",
  nsn: "9999-00-111-2222",
  nameFr: "Filtre fictif",
  specFr: "Description fictive",
  imageKey: "/images/products/exemple.jpg",
  active: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  dbMocks.getProductById.mockResolvedValue(complete);
  dbMocks.updateProduct.mockResolvedValue({ ...complete, active: true });
  dbMocks.createProduct.mockResolvedValue({ ...complete, active: true });
  dbMocks.bulkUpdateProducts.mockResolvedValue(1);
});

describe("#186 — activation refusée hors de l'interface admin", () => {
  it("refuse products.update(active:true) sur une fiche sans description", async () => {
    dbMocks.getProductById.mockResolvedValue({ ...complete, specFr: null });
    await expect(makeCaller(admin).products.update({ id: complete.id, patch: { active: true } }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(dbMocks.updateProduct).not.toHaveBeenCalled();
  });

  it("refuse products.update(active:true) quand nom et description ne sont pas dans la même langue", async () => {
    dbMocks.getProductById.mockResolvedValue({ ...complete, nameFr: "Nom", specFr: null, specEn: "Desc" });
    await expect(makeCaller(admin).products.update({ id: complete.id, patch: { active: true } }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(dbMocks.updateProduct).not.toHaveBeenCalled();
  });

  it("laisse passer l'activation d'une fiche complète et les mises à jour sans activation", async () => {
    await expect(makeCaller(admin).products.update({ id: complete.id, patch: { active: true } })).resolves.toBeTruthy();
    await expect(makeCaller(admin).products.update({ id: complete.id, patch: { sortOrder: 2 } })).resolves.toBeTruthy();
    expect(dbMocks.updateProduct).toHaveBeenCalledTimes(2);
  });

  it("ne laisse pas supprimer la dernière description active en omettant active", async () => {
    dbMocks.getProductById.mockResolvedValue({ ...complete, active: true });
    await expect(makeCaller(admin).products.update({ id: complete.id, patch: { specFr: "  " } }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(dbMocks.updateProduct).not.toHaveBeenCalled();
    await makeCaller(admin).products.update({ id: complete.id, patch: { active: false, specFr: null } });
    expect(dbMocks.updateProduct).toHaveBeenCalledOnce();
  });

  it("refuse products.create(active) sans paire nom + description", async () => {
    await expect(makeCaller(admin).products.create({
      code: "REC-186-0002", nsn: "9999-00-111-2223", category: "mecanique",
      platform: "M113", nameFr: "Filtre", nameTr: "Filtre", nameAr: "مرشح", active: true,
    })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(dbMocks.createProduct).not.toHaveBeenCalled();
  });

  it("refuse bulkUpdate(active:true) si une seule fiche est incomplète", async () => {
    const other = { ...complete, id: "22222222-2222-4222-8222-222222222222", code: "REC-186-0003", specFr: null };
    dbMocks.getProductsForActivation.mockResolvedValue([complete, other]);
    await expect(makeCaller(admin).products.bulkUpdate({ ids: [complete.id, other.id], active: true }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(dbMocks.bulkUpdateProducts).not.toHaveBeenCalled();
  });

  it("refuse l'activation par le Stock mobile (inventory.saveProduct) sur fiche incomplète", async () => {
    dbMocks.getProductById.mockResolvedValue({ ...complete, specFr: null });
    await expect(makeCaller(operator).inventory.saveProduct({ id: complete.id, product: {
      code: "REC-186-0001", nsn: "9999-00-111-2222", category: "mecanique", platform: "M113",
      nameFr: "Filtre", nameTr: "Filtre", nameAr: "مرشح", active: true,
    } })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(dbMocks.updateProduct).not.toHaveBeenCalled();
  });
});
