import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AppContext } from "./_core/context";
import { appRouter } from "./routers";

// Les deux procédures `products.kkairisComparer` / `products.kkairisBrouillon`
// lisent kkairis.com par le réseau et notre catalogue en base : on isole le
// module de parité et on vérifie ce que le routeur ajoute par-dessus, à savoir
// les droits, la validation d'entrée et la traduction des échecs.

vi.mock("./kkairis-parite", () => ({
  comparerAvecKkairis: vi.fn(async () => ({
    total: 2,
    presents: 1,
    absents: [],
    absentsAvecNsn: 0,
    absentsSansNsn: 0,
    ignorees: 0,
    luLe: "2026-12-22T09:00:00.000Z",
  })),
  brouillonDepuisKkairis: vi.fn(async () => null),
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

const inventoryRole = vi.hoisted(() => vi.fn<() => Promise<string | null>>(async () => "manager"));

vi.mock("./db", () => ({
  inventoryRoleForUser: inventoryRole,
  listInventoryBalances: vi.fn(async () => []),
  listInventoryAccess: vi.fn(async () => []),
  getInventorySettings: vi.fn(async () => ({})),
  writeAudit: vi.fn(async () => undefined),
  ORDER_STATUSES: ["new", "confirmed", "in_production", "shipped", "delivered", "cancelled"],
  listProductsPaged: vi.fn(async () => ({ rows: [], total: 0 })),
  countProductsByCategorySlug: vi.fn(async () => ({})),
  countProductsByFamily: vi.fn(async () => ({})),
  searchActiveProducts: vi.fn(async () => []),
  getProductByCode: vi.fn(async () => null),
  listRelatedProducts: vi.fn(async () => []),
  listProductReviews: vi.fn(async () => []),
  createProductReview: vi.fn(async () => ({ id: "r-1" })),
}));

const anonymous = { c: {} as never, db: {} as never, user: null };
const customer = { c: {} as never, db: {} as never, user: { id: "user-1", role: "user" } as never };
const admin = { c: {} as never, db: {} as never, user: { id: "admin-1", role: "admin" } as never };

const caller = (context: Partial<AppContext>) => appRouter.createCaller(context as AppContext);

beforeEach(() => {
  vi.clearAllMocks();
  inventoryRole.mockResolvedValue("manager");
});
afterEach(() => vi.unstubAllEnvs());

test("la comparaison et le brouillon restent réservés aux administrateurs", async () => {
  const parite = await import("./kkairis-parite");

  for (const [context, code] of [
    [anonymous, "UNAUTHORIZED"],
    [customer, "FORBIDDEN"],
  ] as const) {
    await expect(caller(context).products.kkairisComparer({ limite: 1 })).rejects.toMatchObject({ code });
    await expect(
      caller(context).products.kkairisBrouillon({ url: "https://kkairis.com/product/body-valve-2530-00-735-4233/" }),
    ).rejects.toMatchObject({ code });
  }
  expect(parite.comparerAvecKkairis).not.toHaveBeenCalled();
  expect(parite.brouillonDepuisKkairis).not.toHaveBeenCalled();

  await expect(caller(admin).products.kkairisComparer({ limite: 1 })).resolves.toMatchObject({ total: 2 });
  expect(parite.comparerAvecKkairis).toHaveBeenCalledWith(1);
  // limite absente → lecture complète (0 = toutes les pages)
  await caller(admin).products.kkairisComparer({});
  expect(parite.comparerAvecKkairis).toHaveBeenLastCalledWith(0);
});

test("seule une page produit kkairis est acceptée, avant toute lecture réseau", async () => {
  const parite = await import("./kkairis-parite");
  const api = caller(admin).products;

  for (const url of [
    "https://kkairis.com/product-category/leo-1a5/",
    "https://kkairis.com/",
    "https://example.org/product/x/",
    "http://kkairis.com/product/x/",
    "pas une url",
  ]) {
    await expect(api.kkairisBrouillon({ url })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  }
  expect(parite.brouillonDepuisKkairis).not.toHaveBeenCalled();

  await expect(api.kkairisComparer({ limite: -1 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  await expect(api.kkairisComparer({ limite: 5001 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  expect(parite.comparerAvecKkairis).not.toHaveBeenCalled();

  // Une URL acceptée déclenche la lecture ; ici le module mocké renvoie null.
  await expect(
    api.kkairisBrouillon({ url: "https://kkairis.com/product/body-valve-2530-00-735-4233/" }),
  ).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect(parite.brouillonDepuisKkairis).toHaveBeenCalledWith(
    "https://kkairis.com/product/body-valve-2530-00-735-4233/",
  );
});

// Chemin qui satisfait le filtre d'URL mais sort du dossier produit : la lecture
// échoue, et c'est le NOT_FOUND du routeur qui remonte — pas une 500 opaque.
test("une page kkairis illisible est un NOT_FOUND explicite, pas une erreur serveur", async () => {
  const parite = await import("./kkairis-parite");
  vi.mocked(parite.brouillonDepuisKkairis).mockResolvedValueOnce(null);

  await expect(
    caller(admin).products.kkairisBrouillon({ url: "https://kkairis.com/product/../admin" }),
  ).rejects.toMatchObject({ code: "NOT_FOUND", message: "Page kkairis illisible." });
});

test("le brouillon renvoie la fiche pré-remplie sans rien écrire en base", async () => {
  const parite = await import("./kkairis-parite");
  const db = await import("./db");
  const brouillon = {
    produit: {
      url: "https://kkairis.com/product/body-valve-2530-00-735-4233/",
      nsn: "2530-00-735-4233",
      sku: null,
      name: "BODY, VALVE",
      partNumber: "8351694",
      categories: ["M109 A1, A2 / M110 A1, A2"],
      image: null,
    },
    brouillon: {
      code: "2530007354233",
      nsn: "2530-00-735-4233",
      partNumber: "8351694",
      stockCode: "2530007354233",
      category: "mecanique",
      platform: "M109 A1, A2 / M110 A1, A2",
      categorySlugs: ["m109-a1-a2-m110-a1-a2"],
      nameTr: "BODY, VALVE",
      nameFr: "BODY, VALVE",
      nameEn: "BODY, VALVE",
      nameAr: "BODY, VALVE",
      imageKey: null,
    },
  };
  vi.mocked(parite.brouillonDepuisKkairis).mockResolvedValueOnce(brouillon);

  await expect(
    caller(admin).products.kkairisBrouillon({ url: brouillon.produit.url }),
  ).resolves.toEqual(brouillon);
  expect(db.writeAudit).not.toHaveBeenCalled();
});
