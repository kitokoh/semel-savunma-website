import { createHash } from "node:crypto";
import { describeProduct } from "./catalogue-descriptions";
import { detailPhotos, displayPhoto } from "./catalogue-photos";
import {
  classifyImageProvenance,
  emptyImageStatusCounts,
  emptySeoIssueCounts,
  seoIssues,
  type ImageAuditStatus,
  type SeoIssue,
} from "../shared/catalogue-audit";
import { containsPattern, prefixPattern, searchTerms } from "../shared/catalogue-search";
import { purchaseStatuses } from "../shared/mobile";
import { normalizeActivityUserAgent, USER_ACTIVITY_ACTION_PREFIX, USER_ACTIVITY_EVENTS, USER_ACTIVITY_METHODS, USER_ACTIVITY_RETENTION_DAYS, userActivityEventFromAction, type UserActivityEvent, type UserActivityMethod } from "../shared/userActivity";
// ── AGENT-OWNED: business data-access ────────────────────────────────────────
// All SQL lives here so the tRPC procedures stay thin. Every user-scoped query
// is filtered by the owner id passed in from `ctx.user.id`.
import { and, asc, desc, eq, gte, lt, lte, isNull, ilike, inArray, notExists, or, sql, type AnyColumn } from "drizzle-orm";
import { atomic, db, isUniqueViolation } from "./_core/db";
import {
  auditLog,
  emailChangeRequests,
  favorites,
  inventoryAccess,
  inventoryBalances,
  inventoryLocations,
  inventoryMovements,
  inventorySettings,
  newsletterSubscribers,
  orderEvents,
  orderItems,
  orders,
  orderDocuments,
  productCategories,
  productReviews,
  products,
  productPrices,
  quoteRequests,
  quoteMailQueue,
  quoteProformaArchive,
  type RequestedPart,
  returnRequests,
  passwordResets,
  pushDevices,
  transferNotices,
  userNotificationPreferences,
  users,
} from "../drizzle/schema";

// ── Typed business errors (mapped to TRPCError in routers.ts) ────────────────
export class DuplicateCodeError extends Error {}
export class EmptyOrderError extends Error {}
export class UnknownProductError extends Error {}
export class OrderNotFoundError extends Error {}
export class OrderStatusTransitionError extends Error {}
export class InventoryUserNotFoundError extends Error {}
export class DuplicateInventoryLocationError extends Error {}
export class ProductPriceOverlapError extends Error {}

// ── Stock mobile ──────────────────────────────────────────────────────────
export async function getInventorySettings() {
  const [current] = await db.select().from(inventorySettings).where(eq(inventorySettings.id, 1)).limit(1);
  if (current) return current;
  const [created] = await db.insert(inventorySettings).values({ id: 1 }).onConflictDoNothing().returning();
  if (created) return created;
  const [raced] = await db.select().from(inventorySettings).where(eq(inventorySettings.id, 1)).limit(1);
  return raced!;
}

export async function saveInventorySettings(input: {
  lotsEnabled: boolean; serialsEnabled: boolean; locationsEnabled: boolean; enabledCodeTypes: string[]; updatedBy: string;
}) {
  const [row] = await db.insert(inventorySettings).values({ id: 1, ...input })
    .onConflictDoUpdate({
      target: inventorySettings.id,
      set: { lotsEnabled: input.lotsEnabled, serialsEnabled: input.serialsEnabled, locationsEnabled: input.locationsEnabled,
        enabledCodeTypes: input.enabledCodeTypes, updatedBy: input.updatedBy, updatedAt: new Date() },
    }).returning();
  return row;
}

function inventorySearch(term?: string) {
  const value = term?.trim();
  if (!value) return undefined;
  // A barcode can contain an underscore or a percent. Match them literally.
  const literal = value.replace(/[\\%_]/g, "\\$&");
  const like = "%" + literal + "%";
  const identifier = (pattern: string) => or(
    ilike(products.code, pattern), ilike(products.stockCode, pattern), ilike(products.nsn, pattern),
    ilike(products.partNumber, pattern), ilike(products.barcode, pattern),
    sql`exists (select 1 from unnest(${products.alternates}) as a(ref) where a.ref ilike ${pattern})`,
  )!;
  return {
    like,
    exactFirst: sql`case when ${identifier(literal)} then 0 else 1 end`,
    filter: or(identifier(like), ilike(products.nameTr, like), ilike(products.nameFr, like),
      ilike(products.nameEn, like), ilike(products.nameUk, like)),
  };
}

export async function listInventoryProducts(term?: string, limit = 50, offset = 0) {
  const search = inventorySearch(term);
  const rows = await db.select({ id: products.id, code: products.code, stockCode: products.stockCode, nsn: products.nsn,
    barcode: products.barcode, partNumber: products.partNumber, alternates: products.alternates,
    nameTr: products.nameTr, nameFr: products.nameFr, nameEn: products.nameEn, nameUk: products.nameUk, imageKey: products.imageKey,
    category: products.category })
    .from(products).where(and(eq(products.active, true), search?.filter))
    .orderBy(...(search ? [search.exactFirst] : []), asc(products.code)).limit(limit).offset(offset);
  return rows.map(displayPhoto);
}

export async function listInventoryBalances(term?: string, limit = 150, offset = 0) {
  const search = inventorySearch(term);
  const filters = search ? or(search.filter,
    ilike(inventoryBalances.lotCode, search.like), ilike(inventoryBalances.serialCode, search.like),
    ilike(inventoryLocations.code, search.like), ilike(inventoryLocations.name, search.like)) : undefined;
  const rows = await db.select({ id: inventoryBalances.id, productId: inventoryBalances.productId, code: products.code,
    barcode: products.barcode, nameUk: products.nameUk, specUk: products.specUk,
    stockCode: products.stockCode, nsn: products.nsn, partNumber: products.partNumber, imageKey: products.imageKey,
    category: products.category, platform: products.platform, material: products.material,
    specFr: products.specFr, specEn: products.specEn, specTr: products.specTr,
    alternates: products.alternates, attributes: products.attributes,
    name: products.nameTr, nameFr: products.nameFr, nameEn: products.nameEn, lotCode: inventoryBalances.lotCode, serialCode: inventoryBalances.serialCode,
    locationId: inventoryBalances.locationId, locationCode: inventoryLocations.code, locationName: inventoryLocations.name,
    quantity: inventoryBalances.quantity, updatedAt: inventoryBalances.updatedAt })
    .from(inventoryBalances).innerJoin(products, eq(products.id, inventoryBalances.productId))
    .leftJoin(inventoryLocations, eq(inventoryLocations.id, inventoryBalances.locationId))
    .where(filters).orderBy(...(search ? [search.exactFirst] : []),
      desc(inventoryBalances.updatedAt), asc(inventoryBalances.id)).limit(limit).offset(offset);
  return rows.map(displayPhoto);
}

export async function getInventorySummary() {
  const [totals] = await db.select({
    quantity: sql<number>`coalesce(sum(${inventoryBalances.quantity}), 0)::int`,
    references: sql<number>`count(distinct ${inventoryBalances.productId})::int`,
    serials: sql<number>`count(*) filter (where ${inventoryBalances.serialCode} is not null)::int`,
    lots: sql<number>`count(distinct ${inventoryBalances.lotCode}) filter (where ${inventoryBalances.lotCode} is not null)::int`,
  }).from(inventoryBalances);
  const [locationCount] = await db.select({ count: sql<number>`count(*)::int` }).from(inventoryLocations).where(eq(inventoryLocations.active, true));
  return { ...totals, locations: locationCount?.count ?? 0 };
}

export async function listInventoryMovements(limit = 50) {
  return db.select({ id: inventoryMovements.id, action: inventoryMovements.action, quantity: inventoryMovements.quantity,
    code: products.code, name: products.nameTr, nameFr: products.nameFr, nameEn: products.nameEn, lotCode: inventoryMovements.lotCode, lotCodes: inventoryMovements.lotCodes,
    serialCodes: inventoryMovements.serialCodes, reference: inventoryMovements.reference, note: inventoryMovements.note,
    fromLocationId: inventoryMovements.fromLocationId, toLocationId: inventoryMovements.toLocationId,
    actor: users.name, actorEmail: users.email, createdAt: inventoryMovements.createdAt })
    .from(inventoryMovements).innerJoin(products, eq(products.id, inventoryMovements.productId))
    .innerJoin(users, eq(users.id, inventoryMovements.actorId)).orderBy(desc(inventoryMovements.createdAt)).limit(limit);
}

export async function listInventoryLocations(includeInactive = false) {
  return db.select().from(inventoryLocations)
    .where(includeInactive ? undefined : eq(inventoryLocations.active, true)).orderBy(asc(inventoryLocations.code));
}

export async function createInventoryLocation(input: { code: string; name: string; createdBy: string }) {
  try {
    const [row] = await db.insert(inventoryLocations).values({ code: input.code.trim().toUpperCase(), name: input.name.trim(), createdBy: input.createdBy }).returning();
    return row;
  } catch (error) {
    if (isUniqueViolation(error, "inventory_locations_code_uq")) throw new DuplicateInventoryLocationError();
    throw error;
  }
}

export async function setInventoryLocationActive(id: string, active: boolean) {
  const [row] = await db.update(inventoryLocations).set({ active, updatedAt: new Date() }).where(eq(inventoryLocations.id, id)).returning();
  return row ?? null;
}

export async function inventoryRoleForUser(userId: string) {
  const [row] = await db.select({ role: inventoryAccess.role }).from(inventoryAccess).where(eq(inventoryAccess.userId, userId)).limit(1);
  return row?.role ?? null;
}

export async function listInventoryAccess() {
  return db.select({ id: inventoryAccess.id, userId: inventoryAccess.userId, email: users.email, name: users.name,
    role: inventoryAccess.role, createdAt: inventoryAccess.createdAt })
    .from(inventoryAccess).innerJoin(users, eq(users.id, inventoryAccess.userId)).orderBy(asc(users.email));
}

export async function grantInventoryAccess(input: { email: string; role: "viewer" | "operator" | "manager"; grantedBy: string }) {
  const [account] = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email.trim().toLowerCase())).limit(1);
  if (!account) throw new InventoryUserNotFoundError();
  const [row] = await db.insert(inventoryAccess).values({ userId: account.id, role: input.role, grantedBy: input.grantedBy })
    .onConflictDoUpdate({ target: inventoryAccess.userId, set: { role: input.role, grantedBy: input.grantedBy } }).returning();
  return row;
}

export async function revokeInventoryAccess(id: string) {
  const rows = await db.delete(inventoryAccess).where(eq(inventoryAccess.id, id)).returning({ id: inventoryAccess.id });
  return rows.length > 0;
}

export async function applyInventoryOperation(payload: Record<string, unknown>, actorId: string) {
  const result = await db.execute(sql`select apply_inventory_operation(${JSON.stringify(payload)}::jsonb, ${actorId}::uuid) as result`);
  const rows = (result as { rows?: { result?: unknown }[] }).rows ?? [];
  const value = rows[0]?.result;
  return typeof value === "string" ? JSON.parse(value) as Record<string, unknown> : (value ?? {}) as Record<string, unknown>;
}

// ── Products ────────────────────────────────────────────────────────────────
export type ProductInput = {
  code: string;
  barcode?: string | null;
  nsn?: string | null;
  partNumber?: string | null;
  stockCode?: string | null;
  category: string;
  platform: string;
  categorySlugs?: string[];
  material?: string | null;
  nameFr: string;
  nameTr: string;
  nameEn?: string | null;
  nameAr: string;
  nameRu?: string | null;
  nameUk?: string | null;
  specFr?: string | null;
  specTr?: string | null;
  specEn?: string | null;
  specAr?: string | null;
  specRu?: string | null;
  specUk?: string | null;
  imageKey?: string | null;
  active?: boolean;
  minOrderQty?: number;
  sortOrder?: number;
};

/**
 * Le catalogue compte 3 479 références : on ne renvoie jamais tout d'un coup.
 * `listActiveProducts` reste borné pour les usages qui n'ont pas besoin du
 * catalogue entier (accueil, sélection), la page catalogue utilise la
 * version paginée ci-dessous.
 */
export async function listActiveProducts(limit = 200) {
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.sortOrder), asc(products.code))
    .limit(limit);
  return rows.map(displayPhoto);
}

export async function listAllProducts() {
  return db.select().from(products).orderBy(asc(products.sortOrder), asc(products.code));
}

/**
 * Codes des références actives, pour le sitemap. On ne charge que les deux
 * colonnes qui composent l'URL : les 3 500 fiches complètes seraient inutiles.
 */
export async function listProductSitemapEntries() {
  return db
    .select({ code: products.code, stockCode: products.stockCode, updatedAt: products.updatedAt })
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.code));
}

/**
 * Même liste, par tranches : un fichier sitemap se plafonne à 50 000 URL, et
 * 3 564 références × 6 langues (21 384) doivent rester découpables quand le
 * catalogue grandira.
 */
export async function listProductSitemapChunk(offset: number, limit: number) {
  return db
    .select({ code: products.code, stockCode: products.stockCode, updatedAt: products.updatedAt })
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.code))
    .offset(offset)
    .limit(limit);
}

/** Nombre de fiches actives : dimensionne les morceaux du sitemap. */
export async function countActiveProducts(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(products)
    .where(eq(products.active, true));
  return row?.n ?? 0;
}

/** Les 20 rameaux du catalogue, dans l'ordre d'affichage du site d'origine. */
export async function listProductCategories() {
  return db.select().from(productCategories).orderBy(asc(productCategories.sortOrder));
}

export class DuplicateCategorySlugError extends Error {}
export class CategoryInUseError extends Error {
  constructor(readonly productCount: number) {
    super(`Cette catégorie contient encore ${productCount} référence(s). Déplacez-les avant de la supprimer.`);
    this.name = "CategoryInUseError";
  }
}

export type ProductCategoryInput = {
  slug: string;
  nameTr: string;
  nameFr: string;
  nameEn: string;
  nameAr: string;
  nameRu?: string | null;
  nameUk?: string | null;
  imageKey?: string | null;
  sortOrder?: number;
};

export async function createProductCategory(input: ProductCategoryInput) {
  try {
    const [row] = await db
      .insert(productCategories)
      .values({
        slug: input.slug,
        nameTr: input.nameTr,
        nameFr: input.nameFr,
        nameEn: input.nameEn,
        nameAr: input.nameAr,
        nameRu: input.nameRu ?? null,
        nameUk: input.nameUk ?? null,
        imageKey: input.imageKey ?? null,
        sortOrder: input.sortOrder ?? 0,
      })
      .returning();
    return row;
  } catch (e) {
    if (isUniqueViolation(e)) throw new DuplicateCategorySlugError("Cet identifiant de catégorie existe déjà.");
    throw e;
  }
}

export async function updateProductCategory(id: string, patch: Partial<ProductCategoryInput>) {
  const [existing] = await db.select().from(productCategories).where(eq(productCategories.id, id)).limit(1);
  if (!existing) return null;
  const values: Record<string, unknown> = {};
  if (patch.slug !== undefined) values.slug = patch.slug;
  if (patch.nameTr !== undefined) values.nameTr = patch.nameTr;
  if (patch.nameFr !== undefined) values.nameFr = patch.nameFr;
  if (patch.nameEn !== undefined) values.nameEn = patch.nameEn;
  if (patch.nameAr !== undefined) values.nameAr = patch.nameAr;
  if (patch.nameRu !== undefined) values.nameRu = patch.nameRu;
  if (patch.nameUk !== undefined) values.nameUk = patch.nameUk;
  if (patch.imageKey !== undefined) values.imageKey = patch.imageKey;
  if (patch.sortOrder !== undefined) values.sortOrder = patch.sortOrder;
  if (Object.keys(values).length === 0) return existing;
  try {
    const slugChanged = patch.slug !== undefined && patch.slug !== existing.slug;
    if (slugChanged) {
      // Le renommage du slug répercute la catégorie sur les fiches qui la portent.
      const [row] = await atomic((d) => [
        d.update(productCategories).set(values).where(eq(productCategories.id, id)).returning(),
        d
          .update(products)
          .set({ categorySlugs: sql`array_replace(${products.categorySlugs}, ${existing.slug}, ${patch.slug})` })
          .where(sql`${products.categorySlugs} @> ARRAY[${existing.slug}]::text[]`),
      ]);
      return row.at(0) ?? null;
    }
    const [row] = await db.update(productCategories).set(values).where(eq(productCategories.id, id)).returning();
    return row ?? null;
  } catch (e) {
    if (isUniqueViolation(e)) throw new DuplicateCategorySlugError("Cet identifiant de catégorie existe déjà.");
    throw e;
  }
}

export async function deleteProductCategory(id: string) {
  const [existing] = await db.select().from(productCategories).where(eq(productCategories.id, id)).limit(1);
  if (!existing) return null;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(products)
    .where(sql`${products.categorySlugs} @> ARRAY[${existing.slug}]::text[]`);
  const count = row?.n ?? 0;
  if (count > 0) throw new CategoryInUseError(count);
  await db.delete(productCategories).where(eq(productCategories.id, id));
  return existing;
}

export type ProductQuery = {
  /** Slug de rameau (`m-1117-serisi`) ; absent = tout le catalogue. */
  categorySlug?: string | null;
  /** Recherche libre : NSN, P/N, code stock, désignation. */
  term?: string | null;
  /** Famille technique (`hydraulique`, `mecanique`…). */
  family?: string | null;
  /** Tri de la liste. `pertinence` n'a de sens qu'avec un terme de recherche. */
  sort?: "pertinence" | "code" | "recent" | null;
  page?: number;
  pageSize?: number;
};

// All four catalogue lookups match the same fields. Extra NSN spellings
// are confined to references so they cannot match unrelated descriptions.
function catalogueMatch(term: string) {
  const [literal, ...aliases] = searchTerms(term);
  const pattern = containsPattern(literal);
  const ids = [products.code, products.nsn, products.partNumber, products.stockCode];
  const other = [products.platform, products.nameFr, products.nameTr, products.nameAr,
    products.nameEn, products.nameRu, products.nameUk];
  return or(
    ...[...ids, ...other].map(field => ilike(field, pattern)),
    ...aliases.flatMap(alias => ids.map(field => ilike(field, containsPattern(alias)))),
  )!;
}

function catalogueRank(term: string) {
  const ids = [products.code, products.nsn, products.partNumber, products.stockCode];
  const terms = searchTerms(term);
  const exact = or(...terms.flatMap(value => ids.map(field => eq(field, value))));
  const prefix = or(...terms.flatMap(value => ids.map(field => ilike(field, prefixPattern(value)))));
  // NULL identifiers must never sort ahead of an exact identifier.
  return sql`CASE WHEN ${exact} THEN 0 WHEN ${prefix} THEN 1 ELSE 2 END`;
}

/**
 * Page de catalogue filtrée par rameau et/ou recherche libre.
 * Renvoie aussi le total, pour que l'interface affiche « 94 références »
 * et calcule la pagination sans requête supplémentaire.
 */
export async function listProductsPaged(query: ProductQuery) {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(6000, Math.max(1, query.pageSize ?? 24));
  const term = query.term?.trim();

  const filters = [eq(products.active, true)];
  if (query.categorySlug) {
    filters.push(sql`${products.categorySlugs} @> ARRAY[${query.categorySlug}]::text[]`);
  }
  if (query.family) {
    filters.push(eq(products.category, query.family));
  }
  if (term) {
    filters.push(catalogueMatch(term));
  }
  const where = and(...filters);

  // Tri : par défaut l'ordre éditorial du catalogue. En recherche, la
  // « pertinence » remonte d'abord les codes qui commencent par le terme, puis
  // ceux qui le contiennent, avant l'ordre éditorial — sans index
  // supplémentaire, le catalogue restant de l'ordre de quelques milliers de
  // lignes.
  const order = (() => {
    if (term && (query.sort ?? "pertinence") === "pertinence") {
      return [
        catalogueRank(term),
        asc(products.sortOrder),
        asc(products.code),
      ];
    }
    if (query.sort === "code") return [asc(products.code)];
    if (query.sort === "recent") return [desc(products.updatedAt), asc(products.code)];
    return [asc(products.sortOrder), asc(products.code)];
  })();

  const [items, [counted]] = await Promise.all([
    db
      .select()
      .from(products)
      .where(where)
      .orderBy(...order)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ n: sql<number>`count(*)::int` }).from(products).where(where),
  ]);

  const described = items.map(row => displayPhoto(describeProduct(row)));
  return { items: await withPublicPrices(described), total: counted?.n ?? 0, page, pageSize };
}

/**
 * Nombre de références actives par rameau de plateforme.
 *
 * Une référence peut appartenir à plusieurs rameaux : le compteur additionne
 * donc les appartenances, et ne prétend pas que la somme des rameaux égale le
 * total du catalogue. Il sert à afficher les facettes avec leur poids réel.
 */
export async function countProductsByCategorySlug(): Promise<Record<string, number>> {
  const rows = await db.execute<{ slug: string; n: number }>(sql`
    SELECT slug, count(*)::int AS n
      FROM (
        SELECT unnest(${products.categorySlugs}) AS slug
          FROM ${products}
         WHERE ${products.active} = true
      ) s
     GROUP BY slug
  `);
  const list = Array.isArray(rows) ? rows : ((rows as { rows?: { slug: string; n: number }[] }).rows ?? []);
  return Object.fromEntries(list.map((r) => [r.slug, Number(r.n)]));
}

/** Nombre de références actives par famille technique. */
export async function countProductsByFamily(): Promise<Record<string, number>> {
  const rows = await db
    .select({ family: products.category, n: sql<number>`count(*)::int` })
    .from(products)
    .where(eq(products.active, true))
    .groupBy(products.category);
  return Object.fromEntries(rows.map((r) => [r.family, Number(r.n)]));
}

export async function searchActiveProducts(term: string, limit = 100) {
  const cleaned = term.trim();
  if (!cleaned) return [];
  const rows = await db
    .select()
    .from(products)
    .where(and(eq(products.active, true), catalogueMatch(cleaned)))
    .orderBy(catalogueRank(cleaned), asc(products.sortOrder), asc(products.code))
    .limit(limit);
  return rows.map(displayPhoto);
}

/**
 * Recherche globale produit / NSN (vitrine, espace client, administration).
 *
 * Même périmètre de champs que `searchActiveProducts`, mais la fiche renvoyée
 * porte tout ce qu'il faut pour afficher un résultat sans requête
 * supplémentaire : photo d'affichage, famille, plateforme, statut et prix
 * public. Les administrateurs voient aussi les références désactivées, pour
 * pouvoir les retrouver et les réactiver depuis la recherche.
 */
export async function searchGlobalProducts(
  term: string,
  options: { limit?: number; includeInactive?: boolean } = {},
) {
  const limit = Math.min(50, Math.max(1, options.limit ?? 20));
  const cleaned = term.trim();
  if (!cleaned) return [];
  const filters = [catalogueMatch(cleaned)];
  if (!options.includeInactive) filters.push(eq(products.active, true));
  const rows = await db
    .select()
    .from(products)
    .where(and(...filters))
    .orderBy(
      catalogueRank(cleaned),
      asc(products.sortOrder),
      asc(products.code),
    )
    .limit(limit);
  const described = rows.map((row) => displayPhoto(describeProduct(row)));
  return withPublicPrices(described);
}

/**
 * Fiche produit d'une référence du catalogue.
 *
 * Le site d'origine publie une page par référence (`/urun/<slug>`), avec le
 * NSN, le P/N, le code stock et la plateforme. On retrouve la fiche par son
 * code stock (clé naturelle du catalogue) ou par son NSN, ce qui permet de
 * garder les adresses d'origine en redirection.
 */
export async function getProductByCode(code: string) {
  const [row] = await db
    .select()
    .from(products)
    .where(and(eq(products.active, true), or(eq(products.code, code), eq(products.stockCode, code), eq(products.nsn, code))))
    .limit(1);
  if (row) return attachPublicPrice(detailPhotos(describeProduct(row)));

  // Ne jamais sélectionner une variante au hasard pour un NSN reformatté.
  // La résolution littérale ci-dessus conserve la priorité des codes existants.
  if (/^(?:\d{13}|\d{4}[-\s]+\d{2}[-\s]+\d{3}[-\s]+\d{4})$/.test(code.trim())) {
    const candidates = await db.select().from(products)
      .where(and(eq(products.active, true), or(...searchTerms(code).map(value => eq(products.nsn, value)))))
      .limit(2);
    if (candidates.length !== 1) return null;
    return attachPublicPrice(detailPhotos(describeProduct(candidates[0])));
  }

  // Adresses d'origine : le site publiait `/urun/<nom-du-produit>-nsn-<NSN>`
  // (ex. `muhafaza-ve-vana-grubu-nsn-1015-00-566-3825`). On extrait le NSN du
  // slug pour que ces 2 700+ liens historiques continuent de résoudre.
  const nsn = code.match(/(\d{4})-(\d{2})-(\d{3})-(\d{4})/);
  if (nsn) {
    const [legacy] = await db
      .select()
      .from(products)
      .where(and(eq(products.active, true), eq(products.nsn, nsn[0])))
      .limit(1);
    if (legacy) return attachPublicPrice(detailPhotos(describeProduct(legacy)));
  }
  // Adresses d'origine de la forme `/urun/<nom>-pn-<P/N>-<id>` : le P/N est
  // publié dans `part_number` (souvent une liste « 3912004, 12713754 »).
  const pnPart = code.split(/-pn-/i)[1];
  if (pnPart) {
    const tokens = pnPart
      .split("-")
      .map((s) => s.trim())
      .filter((s) => s.length >= 3 && !/^\d{1,2}$/.test(s));
    if (tokens.length > 0) {
      const [legacy] = await db
        .select()
        .from(products)
        .where(
          and(
            eq(products.active, true),
            or(...tokens.map((tok) => sql`${products.partNumber} ILIKE ${"%" + tok + "%"}`)),
          ),
        )
        .limit(1);
      if (legacy) return attachPublicPrice(detailPhotos(describeProduct(legacy)));
    }
  }

  const digits = code.match(/(?<!\d)(\d{13})(?!\d)/);
  if (digits) {
    const [legacy] = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.active, true),
          or(eq(products.code, digits[1]), eq(products.stockCode, digits[1]), eq(products.nsn, digits[1])),
        ),
      )
      .limit(1);
    if (legacy) return attachPublicPrice(detailPhotos(describeProduct(legacy)));
  }
  return null;
}

/** Références voisines (même rameau), pour la navigation de fiche en fiche. */
export async function listRelatedProducts(categorySlug: string | null, excludeCode: string, limit = 4) {
  const filters = [eq(products.active, true), sql`${products.code} <> ${excludeCode}`];
  if (categorySlug) filters.push(sql`${products.categorySlugs} @> ARRAY[${categorySlug}]::text[]`);
  const rows = await db
    .select()
    .from(products)
    .where(and(...filters))
    .orderBy(asc(products.sortOrder), asc(products.code))
    .limit(limit);
  return rows.map(displayPhoto);
}

export async function createProduct(input: ProductInput) {
  try {
    const [row] = await db
      .insert(products)
      .values({
        code: input.code,
        barcode: input.barcode ?? null,
        nsn: input.nsn ?? null,
        partNumber: input.partNumber ?? null,
        stockCode: input.stockCode ?? null,
        category: input.category,
        platform: input.platform,
        categorySlugs: input.categorySlugs ?? [],
        material: input.material ?? null,
        nameFr: input.nameFr,
        nameTr: input.nameTr,
        nameEn: input.nameEn ?? null,
        nameAr: input.nameAr,
        nameRu: input.nameRu ?? null,
        nameUk: input.nameUk ?? null,
        specFr: input.specFr ?? null,
        specTr: input.specTr ?? null,
        specEn: input.specEn ?? null,
        specAr: input.specAr ?? null,
        specRu: input.specRu ?? null,
        specUk: input.specUk ?? null,
        imageKey: input.imageKey ?? null,
        active: input.active ?? true,
        minOrderQty: input.minOrderQty ?? 1,
        sortOrder: input.sortOrder ?? 0,
      })
      .returning();
    return row;
  } catch (e) {
    if (isUniqueViolation(e)) throw new DuplicateCodeError("Ce code référence existe déjà.");
    throw e;
  }
}

export async function updateProduct(id: string, patch: Partial<ProductInput>) {
  try {
    const [row] = await db
      .update(products)
      .set({
        ...(patch.code !== undefined ? { code: patch.code } : {}),
        ...(patch.barcode !== undefined ? { barcode: patch.barcode } : {}),
        ...(patch.nsn !== undefined ? { nsn: patch.nsn } : {}),
        ...(patch.partNumber !== undefined ? { partNumber: patch.partNumber } : {}),
        ...(patch.stockCode !== undefined ? { stockCode: patch.stockCode } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.platform !== undefined ? { platform: patch.platform } : {}),
        ...(patch.categorySlugs !== undefined ? { categorySlugs: patch.categorySlugs } : {}),
        ...(patch.material !== undefined ? { material: patch.material } : {}),
        ...(patch.nameFr !== undefined ? { nameFr: patch.nameFr } : {}),
        ...(patch.nameTr !== undefined ? { nameTr: patch.nameTr } : {}),
        ...(patch.nameEn !== undefined ? { nameEn: patch.nameEn } : {}),
        ...(patch.nameAr !== undefined ? { nameAr: patch.nameAr } : {}),
        ...(patch.nameRu !== undefined ? { nameRu: patch.nameRu } : {}),
        ...(patch.nameUk !== undefined ? { nameUk: patch.nameUk } : {}),
        ...(patch.specFr !== undefined ? { specFr: patch.specFr } : {}),
        ...(patch.specTr !== undefined ? { specTr: patch.specTr } : {}),
        ...(patch.specEn !== undefined ? { specEn: patch.specEn } : {}),
        ...(patch.specAr !== undefined ? { specAr: patch.specAr } : {}),
        ...(patch.specRu !== undefined ? { specRu: patch.specRu } : {}),
        ...(patch.specUk !== undefined ? { specUk: patch.specUk } : {}),
        ...(patch.imageKey !== undefined ? { imageKey: patch.imageKey } : {}),
        ...(patch.active !== undefined ? { active: patch.active } : {}),
        ...(patch.minOrderQty !== undefined ? { minOrderQty: patch.minOrderQty } : {}),
        ...(patch.sortOrder !== undefined ? { sortOrder: patch.sortOrder } : {}),
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();
    return row ?? null;
  } catch (e) {
    if (isUniqueViolation(e)) throw new DuplicateCodeError("Ce code référence existe déjà.");
    throw e;
  }
}

// ── Quote requests ──────────────────────────────────────────────────────────
export type QuoteInput = {
  fullName: string;
  company?: string | null;
  email: string;
  phone?: string | null;
  country?: string | null;
  productCode?: string | null;
  quantity?: string | null;
  message: string;
  locale: string;
  /** Identifiant d'envoi du formulaire : un rejeu ne crée qu'une demande. */
  submissionId?: string | null;
};

/** Only canonical public references can trigger an automatic customer email. */
export async function catalogueQuoteParts(
  items: { productCode: string; quantity: number }[], locale: string,
): Promise<RequestedPart[]> {
  const codes = items.map(item => item.productCode);
  if (new Set(codes).size !== codes.length) return [];
  const names: Record<string, AnyColumn> = {
    fr: products.nameFr, tr: products.nameTr, en: products.nameEn,
    ar: products.nameAr, ru: products.nameRu, uk: products.nameUk,
  };
  const rows = await db.select({ id:products.id, code:products.code,
    name:sql<string>`coalesce(nullif(${names[locale] ?? products.nameFr}, ''), ${products.nameFr})`,
    minOrderQty: products.minOrderQty,
  }).from(products).where(and(eq(products.active, true), inArray(products.code, codes)));
  if (rows.length !== items.length) return [];
  const byCode = new Map(rows.map(row => [row.code, row]));
  return items.map(item => ({ ...byCode.get(item.productCode)!, quantity:item.quantity }));
}

// Bind a retry to the original address, message, receipt choice and line items.
// A new payload with a reused browser token must never reveal another request.
function submissionKey(input: QuoteInput, parts: RequestedPart[], receipt: boolean) {
  if (!input.submissionId) return null;
  return createHash("sha256").update(JSON.stringify([
    input.submissionId, input.email.toLowerCase(), input.fullName, input.company,
    input.phone, input.country, input.productCode, input.quantity, input.message,
    input.locale, receipt, parts.map(p => [p.code, p.quantity]),
  ])).digest("hex");
}

async function priorQuote(key: string) {
  const [row] = await db.select().from(quoteRequests)
    .where(eq(quoteRequests.submissionKey, key)).limit(1);
  return row ? { ...row, duplicate: true as const } : null;
}

export async function replayQuote(input: QuoteInput, parts: RequestedPart[], receipt: boolean) {
  const key = submissionKey(input, parts, receipt);
  return key ? priorQuote(key) : null;
}

export async function createQuote(input: QuoteInput, parts: RequestedPart[] = [], contactReceipt = false, ownerId?: string):
  Promise<(typeof quoteRequests.$inferSelect) & { duplicate?: boolean }> {
  const id = crypto.randomUUID();
  const key = submissionKey(input, parts, contactReceipt);
  const values = {
    id, ownerId, fullName: input.fullName, company: input.company ?? null,
    email: input.email.toLowerCase(), phone: input.phone ?? null, country: input.country ?? null,
    productCode: input.productCode ?? null, quantity: input.quantity ?? null,
    message: input.message, locale: input.locale, submissionKey: key,
  };
  try {
    if (!parts.length && !contactReceipt) {
      const [row] = await db.insert(quoteRequests).values(values).returning();
      return row;
    }
    // Insert and enqueue in one transaction, including when requests race.
    const [[row]] = await atomic(d => [
      d.insert(quoteRequests).values(values).returning(),
      d.insert(quoteMailQueue).values({ quoteId: id, items: parts }),
    ]);
    return row;
  } catch (error) {
    if (key && isUniqueViolation(error, "quote_requests_submission_key_uq")) {
      const replay = await priorQuote(key);
      if (replay) return replay;
    }
    throw error;
  }
}

/** Anti-spam: how many submissions this address made in the last `minutes`. */
export async function recentQuoteCount(email: string, minutes = 10) {
  const since = new Date(Date.now() - minutes * 60_000);
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(quoteRequests)
    .where(and(eq(quoteRequests.email, email.toLowerCase()), gte(quoteRequests.createdAt, since)));
  return row?.n ?? 0;
}

export async function listQuotes(status?: string) {
  const base = db.select().from(quoteRequests);
  const rows = status
    ? await base.where(eq(quoteRequests.status, status)).orderBy(desc(quoteRequests.createdAt))
    : await base.orderBy(desc(quoteRequests.createdAt));
  return rows;
}

export async function setQuoteStatus(id: string, status: string) {
  const [row] = await db
    .update(quoteRequests)
    .set({ status })
    .where(eq(quoteRequests.id, id))
    .returning();
  return row ?? null;
}

export async function markQuoteEmail(id: string, sent: boolean, error?: string | null) {
  await db
    .update(quoteRequests)
    .set({ emailSent: sent, emailError: error ?? null })
    .where(eq(quoteRequests.id, id));
}

// ── Demandes de retour / annulation ──────────────────────────────────────────
export type ReturnInput = {
  email: string;
  orderReference: string;
  kind: string;
  message?: string | null;
  locale: string;
};

export async function createReturnRequest(input: ReturnInput) {
  const [row] = await db
    .insert(returnRequests)
    .values({
      email: input.email.toLowerCase(),
      orderReference: input.orderReference,
      kind: input.kind,
      message: input.message ?? null,
      locale: input.locale,
    })
    .returning();
  return row;
}

/** Anti-spam: combien de demandes cette adresse a envoyées en `minutes`. */
export async function recentReturnCount(email: string, minutes = 10) {
  const since = new Date(Date.now() - minutes * 60_000);
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(returnRequests)
    .where(and(eq(returnRequests.email, email.toLowerCase()), gte(returnRequests.createdAt, since)));
  return row?.n ?? 0;
}

export async function markReturnEmail(id: string, sent: boolean, error?: string | null) {
  await db
    .update(returnRequests)
    .set({ emailSent: sent, emailError: error ?? null })
    .where(eq(returnRequests.id, id));
}

export async function quoteStats() {
  const rows = await db
    .select({ status: quoteRequests.status, n: sql<number>`count(*)::int` })
    .from(quoteRequests)
    .groupBy(quoteRequests.status);
  const out: Record<string, number> = { new: 0, read: 0, quoted: 0, closed: 0 };
  for (const r of rows) out[r.status] = r.n;
  return out;
}

// ── Orders ──────────────────────────────────────────────────────────────────
export const ORDER_STATUSES = [
  "submitted",
  "review",
  "production",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** SS-2026-0001 — next free number for the current year. */
async function nextOrderReference(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `SS-${year}-`;
  const rows = await db
    .select({ ref: orders.reference })
    .from(orders)
    .where(ilike(orders.reference, `${prefix}%`));
  let max = 0;
  for (const r of rows) {
    const n = Number(r.ref.slice(prefix.length));
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

export type NewOrderItem = { productId: string; quantity: number };

/**
 * Creates an order with its lines and its first tracking event.
 * Product code/name are resolved SERVER-SIDE from the catalogue, so a client
 * cannot inject arbitrary text into an order line.
 */
export async function createOrder(input: {
  userId: string;
  items: NewOrderItem[];
  customerNote?: string | null;
}) {
  if (input.items.length === 0) throw new EmptyOrderError("La commande ne contient aucune référence.");

  const ids = [...new Set(input.items.map((i) => i.productId))];
  const found = await db.select().from(products).where(inArray(products.id, ids));
  const byId = new Map(found.map((p) => [p.id, p]));
  for (const id of ids) {
    const p = byId.get(id);
    if (!p || !p.active) throw new UnknownProductError("Une référence de la commande n'est plus disponible.");
  }

  const lines = input.items.map((i) => {
    const p = byId.get(i.productId)!;
    return {
      productId: p.id,
      productCode: p.code,
      productName: p.nameFr,
      quantity: Math.max(1, Math.min(9999, Math.trunc(i.quantity))),
    };
  });

  // The reference is derived from a read, so two concurrent orders can compute
  // the same number. The UNIQUE index is the real guard: retry on collision.
  for (let attempt = 0; attempt < 6; attempt++) {
    const reference = await nextOrderReference();
    const orderId = crypto.randomUUID();
    try {
      const [orderRows] = await atomic((d) => [
        d
          .insert(orders)
          .values({
            id: orderId,
            userId: input.userId,
            reference,
            status: "submitted",
            customerNote: input.customerNote ?? null,
          })
          .returning(customerOrderColumns),
        d.insert(orderItems).values(lines.map((l) => ({ orderId, ...l }))).returning(),
        d.insert(orderEvents).values({ orderId, status: "submitted", note: null }).returning(),
      ]);
      return orderRows[0];
    } catch (e) {
      if (isUniqueViolation(e)) continue;
      throw e;
    }
  }
  throw new Error("Impossible d'attribuer une référence de commande, réessayez.");
}

async function attachItems<T extends { id: string }>(rows: T[]) {
  if (rows.length === 0) return rows.map((r) => ({ ...r, items: [] as (typeof orderItems.$inferSelect)[] }));
  const ids = rows.map((r) => r.id);
  const items = await db.select().from(orderItems).where(inArray(orderItems.orderId, ids));
  const byOrder = new Map<string, (typeof orderItems.$inferSelect)[]>();
  for (const it of items) {
    const arr = byOrder.get(it.orderId) ?? [];
    arr.push(it);
    byOrder.set(it.orderId, arr);
  }
  return rows.map((r) => ({ ...r, items: byOrder.get(r.id) ?? [] }));
}

export async function hasClientPurchase(userId: string) {
  const rows = await db.select({ id: orders.id }).from(orders)
    .where(and(eq(orders.userId, userId), inArray(orders.status, purchaseStatuses))).limit(1);
  return rows.length > 0;
}

// The client sees the public event notes. Keep the internal admin note and
// any future back-office fields out of every customer-facing order query.
const customerOrderColumns = {
  id: orders.id,
  reference: orders.reference,
  status: orders.status,
  customerNote: orders.customerNote,
  createdAt: orders.createdAt,
  updatedAt: orders.updatedAt,
};

export async function listOrdersByUser(userId: string) {
  const rows = await db
    .select(customerOrderColumns)
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt));
  const withItems = await attachItems(rows);
  // Documents lisibles par le client (photos d'expedition, PDF joints) :
  // uniquement le lien et le titre, jamais la cle de stockage brute.
  return Promise.all(withItems.map(async (order) => ({ ...order, documents: await listOrderDocuments(order.id) })));
}

export async function getOrderForUser(id: string, userId: string) {
  const [row] = await db
    .select(customerOrderColumns)
    .from(orders)
    .where(and(eq(orders.id, id), eq(orders.userId, userId)))
    .limit(1);
  if (!row) return null;
  const [withItems] = await attachItems([row]);
  const events = await db
    .select()
    .from(orderEvents)
    .where(eq(orderEvents.orderId, id))
    .orderBy(asc(orderEvents.createdAt));
  const documents = await listOrderDocuments(id);
  return { ...withItems, events, documents };
}

// A path alone cannot prove ownership. Check both the exact indexed object
// and the owning order in one query, including for administrator downloads.
export async function canReadOrderFile(key: string, user: { id: string; role: string }) {
  const parts = /^orders\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\/[a-z0-9][a-z0-9._-]{0,180}$/i.exec(key);
  if (!parts || parts[0] !== key) return false;
  const rows = await db.select({ id: orderDocuments.id })
    .from(orderDocuments)
    .innerJoin(orders, eq(orderDocuments.orderId, orders.id))
    .where(and(
      eq(orders.id, parts[1]),
      eq(orderDocuments.storageKey, key),
      user.role === "admin" ? undefined : eq(orders.userId, user.id),
    )).limit(1);
  return rows.length > 0;
}

export async function privateOrderPhoto(id: string, user: { id: string; role: string }) {
  const [row] = await db.select({ bytes: orderDocuments.privateJpeg })
    .from(orderDocuments).innerJoin(orders, eq(orders.id, orderDocuments.orderId))
    .where(and(eq(orderDocuments.id, id), user.role === "admin" ? undefined : eq(orders.userId, user.id)))
    .limit(1);
  return row?.bytes ?? null;
}

export async function listOrderDocuments(orderId: string) {
  const rows = await db.select({ id: orderDocuments.id, orderId: orderDocuments.orderId, kind: orderDocuments.kind,
    hasPhoto: sql<boolean>`${orderDocuments.privateJpeg} IS NOT NULL`,
    title: orderDocuments.title, fileName: orderDocuments.fileName, storageKey: orderDocuments.storageKey,
    size: orderDocuments.size, contentType: orderDocuments.contentType, locale: orderDocuments.locale,
    createdAt: orderDocuments.createdAt })
    .from(orderDocuments).where(eq(orderDocuments.orderId, orderId)).orderBy(asc(orderDocuments.createdAt));
  return rows.map(({ storageKey, hasPhoto, ...document }) => ({ ...document,
    url: hasPhoto ? `/media/order-photo-${document.id}` : storageKey ? `/app-storage/${storageKey}` : null }));
}

export async function createOrderPhoto(input: { orderId: string; title: string; fileName: string; storageKey: string; size: number; contentType: string; locale: string; uploadedBy: string; jpeg?: Buffer }) {
  const [order] = await db.select({ id: orders.id, reference: orders.reference }).from(orders).where(eq(orders.id, input.orderId)).limit(1);
  if (!order) return null;
  const [row] = await db.insert(orderDocuments).values({ orderId: input.orderId, kind: "transport",
    title: input.title, fileName: input.fileName, storageKey: input.jpeg ? null : input.storageKey,
    privateJpeg: input.jpeg, size: input.size, contentType: input.contentType, locale: input.locale, uploadedBy: input.uploadedBy })
    .returning({ id: orderDocuments.id, orderId: orderDocuments.orderId, kind: orderDocuments.kind,
      title: orderDocuments.title, fileName: orderDocuments.fileName, storageKey: orderDocuments.storageKey,
      size: orderDocuments.size, contentType: orderDocuments.contentType, locale: orderDocuments.locale,
      createdAt: orderDocuments.createdAt, generated: orderDocuments.generated, uploadedBy: orderDocuments.uploadedBy });
  return { ...row, orderReference: order.reference,
    url: input.jpeg ? `/media/order-photo-${row.id}` : `/app-storage/${input.storageKey}` };
}

export async function listAllOrders(status?: string) {
  const rows = status
    ? await db
        .select({
          order: orders,
          customerEmail: users.email,
          customerName: users.name,
        })
        .from(orders)
        .leftJoin(users, eq(orders.userId, users.id))
        .where(eq(orders.status, status))
        .orderBy(desc(orders.createdAt))
    : await db
        .select({
          order: orders,
          customerEmail: users.email,
          customerName: users.name,
        })
        .from(orders)
        .leftJoin(users, eq(orders.userId, users.id))
        .orderBy(desc(orders.createdAt));

  const flat = rows.map((r) => ({ ...r.order, customerEmail: r.customerEmail, customerName: r.customerName }));
  return attachItems(flat);
}

export async function getOrderById(id: string) {
  const [row] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  if (!row) return null;
  const [withItems] = await attachItems([row]);
  const events = await db
    .select()
    .from(orderEvents)
    .where(eq(orderEvents.orderId, id))
    .orderBy(asc(orderEvents.createdAt));
  return { ...withItems, events, documents: await listOrderDocuments(id) };
}

export async function updateOrderStatus(input: {
  orderId: string;
  status: OrderStatus;
  note?: string | null;
  adminNote?: string | null;
}) {
  const previousAllowed: Record<OrderStatus, OrderStatus[]> = {
    submitted: [],
    review: ["submitted"],
    production: ["review"],
    shipped: ["production"],
    delivered: ["shipped"],
    cancelled: ["submitted", "review", "production"],
  };
  const changedAt = new Date();
  // Make the update depend on the locked row. Independent CTEs can otherwise
  // run the UPDATE before the SELECT FOR UPDATE and report a missing order
  // even though the status and event were written.
  const result = await db.execute(sql`
    WITH before AS MATERIALIZED (
      SELECT id FROM orders WHERE id = ${input.orderId}::uuid FOR UPDATE
    ),
    updated AS (
      UPDATE orders
      SET status = ${input.status}, updated_at = ${changedAt},
          admin_note = CASE WHEN ${input.adminNote !== undefined} THEN ${input.adminNote ?? null} ELSE admin_note END
      FROM before
      WHERE orders.id = before.id AND ${inArray(orders.status, previousAllowed[input.status])}
      RETURNING orders.*
    ),
    recorded AS (
      INSERT INTO order_events (order_id, status, note)
      SELECT id, ${input.status}, ${input.note ?? null} FROM updated
      RETURNING order_id
    )
    SELECT updated.id, updated.reference, updated.status, updated.user_id AS "userId",
           updated.customer_note AS "customerNote", updated.admin_note AS "adminNote",
           updated.created_at AS "createdAt", updated.updated_at AS "updatedAt",
           recorded.order_id IS NOT NULL AS transitioned
      FROM before
      LEFT JOIN updated ON updated.id = before.id
      LEFT JOIN recorded ON recorded.order_id = before.id
  `);
  const rows = (result as { rows?: Array<Record<string, unknown>> }).rows ?? [];
  const row = rows[0];
  if (!row) throw new OrderNotFoundError("Commande introuvable.");
  if (row.transitioned !== true) {
    throw new OrderStatusTransitionError("Étape invalide : passez d’abord à l’étape suivante du parcours de commande.");
  }
  const { transitioned: _transitioned, ...updated } = row;
  return updated as typeof orders.$inferSelect;
}

export async function orderStats() {
  const rows = await db
    .select({ status: orders.status, n: sql<number>`count(*)::int` })
    .from(orders)
    .groupBy(orders.status);
  const out: Record<string, number> = {};
  for (const s of ORDER_STATUSES) out[s] = 0;
  for (const r of rows) out[r.status] = r.n;
  return out;
}

/** Contact details of the customer who owns an order (for status e-mails). */
export async function getOrderCustomerEmail(orderId: string) {
  const [row] = await db
    .select({ id: users.id, email: users.email, name: users.name, phone: users.phone, locale: users.locale })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .where(eq(orders.id, orderId))
    .limit(1);
  return row ?? null;
}

export async function getNotificationPreferences(userId: string) {
  const [row] = await db.select().from(userNotificationPreferences).where(eq(userNotificationPreferences.userId, userId)).limit(1);
  return row ?? { userId, emailEnabled: true, whatsappEnabled: false, whatsappPhone: null, whatsappConsentAt: null, updatedAt: null };
}

export async function saveNotificationPreferences(input: { userId: string; emailEnabled: boolean; whatsappEnabled: boolean; whatsappPhone?: string | null }) {
  const [row] = await db.insert(userNotificationPreferences).values({ userId: input.userId,
    emailEnabled: input.emailEnabled, whatsappEnabled: input.whatsappEnabled,
    whatsappPhone: input.whatsappEnabled ? input.whatsappPhone ?? null : null,
    whatsappConsentAt: input.whatsappEnabled ? new Date() : null, updatedAt: new Date() })
    .onConflictDoUpdate({ target: userNotificationPreferences.userId, set: {
      emailEnabled: input.emailEnabled, whatsappEnabled: input.whatsappEnabled,
      whatsappPhone: input.whatsappEnabled ? input.whatsappPhone ?? null : null,
      whatsappConsentAt: input.whatsappEnabled ? new Date() : null, updatedAt: new Date(),
    } }).returning();
  return row;
}

export async function countOrdersByUser(userId: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(orders)
    .where(eq(orders.userId, userId));
  return row?.n ?? 0;
}

// ── Avis produits (parité « Yorumlar » du site d'origine) ───────────────────
export async function listProductReviews(productId: string) {
  return db
    .select({
      id: productReviews.id,
      authorName: productReviews.authorName,
      rating: productReviews.rating,
      body: productReviews.body,
      createdAt: productReviews.createdAt,
    })
    .from(productReviews)
    .where(and(eq(productReviews.productId, productId), eq(productReviews.status, "published")))
    .orderBy(desc(productReviews.createdAt))
    .limit(50);
}

export async function createProductReview(input: {
  productId: string;
  userId: string;
  authorName: string;
  email?: string | null;
  rating: number;
  body: string;
}) {
  const [row] = await db
    .insert(productReviews)
    .values({
      productId: input.productId,
      userId: input.userId,
      authorName: input.authorName,
      email: input.email ?? null,
      rating: Math.min(5, Math.max(1, Math.trunc(input.rating))),
      body: input.body.trim(),
    })
    .returning();
  return row;
}

export async function listAllReviews(limit = 200) {
  return db
    .select({
      id: productReviews.id,
      productCode: products.code,
      productName: products.nameFr,
      authorName: productReviews.authorName,
      email: productReviews.email,
      rating: productReviews.rating,
      body: productReviews.body,
      status: productReviews.status,
      createdAt: productReviews.createdAt,
    })
    .from(productReviews)
    .leftJoin(products, eq(products.id, productReviews.productId))
    .orderBy(desc(productReviews.createdAt))
    .limit(limit);
}

export async function setReviewStatus(id: string, status: "published" | "hidden") {
  const [row] = await db
    .update(productReviews)
    .set({ status })
    .where(eq(productReviews.id, id))
    .returning();
  return row ?? null;
}

// ── Notifications de virement (`/hesabim/havale-bildirim`) ──────────────────
export async function createTransferNotice(input: {
  userId: string;
  orderId: string;
  orderReference: string;
  payerName: string;
  amount: string;
  bank?: string | null;
  transferDate?: string | null;
  note?: string | null;
}) {
  const [row] = await db
    .insert(transferNotices)
    .values({
      userId: input.userId,
      orderId: input.orderId,
      orderReference: input.orderReference,
      payerName: input.payerName,
      amount: input.amount,
      bank: input.bank ?? null,
      transferDate: input.transferDate ?? null,
      note: input.note ?? null,
    })
    .returning();
  return row;
}

export async function listTransferNotices(limit = 200) {
  return db
    .select({
      id: transferNotices.id,
      orderReference: transferNotices.orderReference,
      payerName: transferNotices.payerName,
      amount: transferNotices.amount,
      bank: transferNotices.bank,
      transferDate: transferNotices.transferDate,
      note: transferNotices.note,
      status: transferNotices.status,
      createdAt: transferNotices.createdAt,
      email: users.email,
    })
    .from(transferNotices)
    .leftJoin(users, eq(users.id, transferNotices.userId))
    .orderBy(desc(transferNotices.createdAt))
    .limit(limit);
}

export async function setTransferStatus(id: string, status: "new" | "read" | "confirmed") {
  const [row] = await db
    .update(transferNotices)
    .set({ status })
    .where(eq(transferNotices.id, id))
    .returning();
  return row ?? null;
}

// ── Newsletter (« Kampanyalardan Haberdar Olun ») ───────────────────────────
export async function subscribeNewsletter(email: string, locale: string) {
  const [row] = await db
    .insert(newsletterSubscribers)
    .values({ email: email.trim().toLowerCase(), locale })
    .onConflictDoNothing({ target: newsletterSubscribers.email })
    .returning();
  return { created: Boolean(row) };
}

export async function listNewsletterSubscribers(limit = 500) {
  return db
    .select()
    .from(newsletterSubscribers)
    .orderBy(desc(newsletterSubscribers.createdAt))
    .limit(limit);
}

/** Référence par identifiant (contrôle d'existence avant un avis produit). */
export async function getProductsForActivation(ids: string[]) {
  return db.select().from(products).where(inArray(products.id, ids));
}

export async function getProductById(id: string) {
  const [row] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  return row ?? null;
}

// ── Comptes / profil (CLI-02, ADM-02) ───────────────────────────────────────
export async function updateUserProfile(userId: string, patch: { name?: string | null; phone?: string | null; company?: string | null }) {
  const [row] = await db
    .update(users)
    .set({
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
      ...(patch.company !== undefined ? { company: patch.company } : {}),
    })
    .where(eq(users.id, userId))
    .returning();
  return row ?? null;
}

export async function setUserPasswordHash(userId: string, passwordHash: string) {
  const [row] = await db.update(users).set({ passwordHash }).where(eq(users.id, userId)).returning();
  return row ?? null;
}

export async function listUsersAdmin(limit = 500) {
  return db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      phone: users.phone,
      company: users.company,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(limit);
}

export async function setUserRole(id: string, role: "user" | "admin") {
  const [row] = await db.update(users).set({ role }).where(eq(users.id, id)).returning();
  return row ?? null;
}

export async function countAdmins() {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.role, "admin"));
  return r?.n ?? 0;
}

// ── Favoris (CLI-07) ────────────────────────────────────────────────────────
export async function listFavoriteProductIds(userId: string) {
  const rows = await db.select({ productId: favorites.productId }).from(favorites).where(eq(favorites.userId, userId));
  return rows.map((r) => r.productId);
}

export async function listFavoritesWithProducts(userId: string) {
  const rows = await db
    .select({
      id: products.id,
      code: products.code,
      nsn: products.nsn,
      platform: products.platform,
      nameFr: products.nameFr,
      nameTr: products.nameTr,
      nameEn: products.nameEn,
      nameAr: products.nameAr,
      nameRu: products.nameRu,
      nameUk: products.nameUk,
      imageKey: products.imageKey,
      category: products.category,
      addedAt: favorites.createdAt,
    })
    .from(favorites)
    .innerJoin(products, eq(products.id, favorites.productId))
    .where(eq(favorites.userId, userId))
    .orderBy(desc(favorites.createdAt));
  return rows.map(displayPhoto);
}

export async function addFavorite(userId: string, productId: string) {
  await db.insert(favorites).values({ userId, productId }).onConflictDoNothing();
  return true;
}

export async function removeFavorite(userId: string, productId: string) {
  await db.delete(favorites).where(and(eq(favorites.userId, userId), eq(favorites.productId, productId)));
  return true;
}

// ── Réinitialisation de mot de passe (CLI-03) ───────────────────────────────
export async function createPasswordReset(userId: string, tokenHash: string, expiresAt: Date) {
  // Invalider les jetons précédents non utilisés pour ce compte.
  await db.delete(passwordResets).where(and(eq(passwordResets.userId, userId), sql`${passwordResets.usedAt} is null`));
  const [row] = await db.insert(passwordResets).values({ userId, tokenHash, expiresAt }).returning();
  return row;
}

export async function findPasswordReset(tokenHash: string) {
  const [row] = await db
    .select()
    .from(passwordResets)
    .where(eq(passwordResets.tokenHash, tokenHash))
    .limit(1);
  return row ?? null;
}

export async function consumePasswordReset(id: string) {
  await db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, id));
}

// ── Catalogue admin paginé + en masse (ADM-01, ADM-05) ──────────────────────
export async function listProductsAdminPaged(query: {
  page?: number;
  pageSize?: number;
  term?: string;
  status?: "active" | "inactive" | "all";
  imageStatus?: "all" | "present" | "missing";
  categorySlug?: string;
  missing?: "tr" | "fr" | "en" | "ar" | "ru" | "uk";
  /** Champ vérifié quand `missing` est fourni : désignation (défaut) ou description. */
  missingField?: "name" | "description";
}) {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(6000, Math.max(1, query.pageSize ?? 25));
  const filters = [];
  if (query.status === "active") filters.push(eq(products.active, true));
  else if (query.status === "inactive") filters.push(eq(products.active, false));
  if (query.imageStatus === "missing") filters.push(or(isNull(products.imageKey), sql`btrim(coalesce(${products.imageKey}, '')) = ''`)!);
  else if (query.imageStatus === "present") filters.push(sql`btrim(coalesce(${products.imageKey}, '')) <> ''`);
  if (query.categorySlug) filters.push(sql`${products.categorySlugs} @> ARRAY[${query.categorySlug}]::text[]`);
  if (query.missing) {
    const columns = query.missingField === "description"
      ? {
          tr: products.specTr,
          fr: products.specFr,
          en: products.specEn,
          ar: products.specAr,
          ru: products.specRu,
          uk: products.specUk,
        }
      : {
          tr: products.nameTr,
          fr: products.nameFr,
          en: products.nameEn,
          ar: products.nameAr,
          ru: products.nameRu,
          uk: products.nameUk,
        };
    const column = columns[query.missing];
    filters.push(sql`coalesce(trim(${column}), '') = ''`);
  }
  if (query.term?.trim()) {
    filters.push(catalogueMatch(query.term.trim()));
  }
  const where = filters.length ? and(...filters) : undefined;
  const [items, [counted]] = await Promise.all([
    db.select().from(products).where(where).orderBy(asc(products.sortOrder), asc(products.code)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ n: sql<number>`count(*)::int` }).from(products).where(where),
  ]);
  // The editor must keep the stored value, including null, when saving other fields.
  return { items: items.map(item => ({ ...item, previewImageKey: displayPhoto(item).imageKey })),
    total: counted?.n ?? 0, page, pageSize };
}

/** Fiches du catalogue portant un nom et une description dans chaque langue (écran admin). */
export async function productTranslationStats() {
  const filled = (column: AnyColumn) =>
    sql<number>`count(*) filter (where coalesce(trim(${column}), '') <> '')::int`;
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      tr: filled(products.nameTr),
      fr: filled(products.nameFr),
      en: filled(products.nameEn),
      ar: filled(products.nameAr),
      ru: filled(products.nameRu),
      uk: filled(products.nameUk),
      descTr: filled(products.specTr),
      descFr: filled(products.specFr),
      descEn: filled(products.specEn),
      descAr: filled(products.specAr),
      descRu: filled(products.specRu),
      descUk: filled(products.specUk),
    })
    .from(products);
  if (!row) {
    return {
      total: 0, tr: 0, fr: 0, en: 0, ar: 0, ru: 0, uk: 0,
      descriptions: { tr: 0, fr: 0, en: 0, ar: 0, ru: 0, uk: 0 },
    };
  }
  const { descTr, descFr, descEn, descAr, descRu, descUk, ...names } = row;
  return {
    ...names,
    descriptions: { tr: descTr, fr: descFr, en: descEn, ar: descAr, ru: descRu, uk: descUk },
  };
}

// ── Audits catalogue : SEO (#156), images (#187) ────────────────────────────
const auditColumns = {
  code: products.code,
  nsn: products.nsn,
  partNumber: products.partNumber,
  stockCode: products.stockCode,
  category: products.category,
  platform: products.platform,
  nameTr: products.nameTr,
  nameFr: products.nameFr,
  nameEn: products.nameEn,
  nameAr: products.nameAr,
  nameRu: products.nameRu,
  nameUk: products.nameUk,
  specFr: products.specFr,
  imageKey: products.imageKey,
};

/** Rapport SEO des fiches actives : champs manquants signalés un par un. */
export async function productSeoAudit(query: { page?: number; pageSize?: number } = {}) {
  const rows = await db.select(auditColumns).from(products)
    .where(eq(products.active, true)).orderBy(asc(products.code));
  const counts: Record<SeoIssue, number> = emptySeoIssueCounts();
  const affected: { code: string; nsn: string | null; partNumber: string | null; nameFr: string; issues: SeoIssue[] }[] = [];
  for (const row of rows) {
    const issues = seoIssues(row);
    for (const issue of issues) counts[issue] += 1;
    if (issues.length) {
      affected.push({ code: row.code, nsn: row.nsn, partNumber: row.partNumber, nameFr: row.nameFr, issues });
    }
  }
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(6000, Math.max(1, query.pageSize ?? 50));
  const totalActive = rows.length;
  return {
    totalActive,
    counts,
    totalWithIssues: affected.length,
    total: affected.length,
    page,
    pageSize,
    items: affected.slice((page - 1) * pageSize, page * pageSize),
  };
}

const IMAGE_STATUS_ORDER: Record<ImageAuditStatus, number> = {
  brand: 0,
  unverified: 1,
  unknown: 2,
  review: 3,
  family: 4,
  missing: 5,
};

/** Audit de provenance des visuels des fiches actives (déduit du nom de fichier). */
export async function productImageAudit(query: {
  status?: ImageAuditStatus | "all";
  page?: number;
  pageSize?: number;
} = {}) {
  const rows = await db.select({ code: products.code, nsn: products.nsn, imageKey: products.imageKey })
    .from(products).where(eq(products.active, true)).orderBy(asc(products.code));
  const counts: Record<ImageAuditStatus, number> = emptyImageStatusCounts();
  const evaluated = rows.map((row) => {
    const provenance = classifyImageProvenance(row.imageKey);
    counts[provenance.status] += 1;
    return { code: row.code, nsn: row.nsn, imageKey: row.imageKey, ...provenance };
  });
  const filtered = query.status && query.status !== "all"
    ? evaluated.filter((row) => row.status === query.status)
    : evaluated;
  filtered.sort((a, b) => IMAGE_STATUS_ORDER[a.status] - IMAGE_STATUS_ORDER[b.status] || a.code.localeCompare(b.code));
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(200, Math.max(1, query.pageSize ?? 50));
  return {
    totalActive: rows.length,
    counts,
    total: filtered.length,
    page,
    pageSize,
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
  };
}

export async function bulkUpdateProducts(ids: string[], patch: { active?: boolean; categorySlugs?: string[] }) {
  if (!ids.length) return 0;
  const set: Record<string, unknown> = {};
  if (patch.active !== undefined) set.active = patch.active;
  if (patch.categorySlugs !== undefined) set.categorySlugs = patch.categorySlugs;
  if (!Object.keys(set).length) return 0;
  await db.update(products).set(set).where(inArray(products.id, ids));
  return ids.length;
}

export async function bulkDeleteProducts(ids: string[]) {
  if (!ids.length) return 0;
  await db.delete(products).where(inArray(products.id, ids));
  return ids.length;
}

// ── Commandes client paginées + recherche (CLI-04) ───────────────────────────
export async function listOrdersByUserPaged(userId: string, query: { status?: string; term?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, query.pageSize ?? 10));
  const filters = [eq(orders.userId, userId)];
  if (query.status && query.status !== "all") filters.push(eq(orders.status, query.status));
  if (query.term?.trim()) {
    const t = `%${query.term.trim()}%`;
    filters.push(or(ilike(orders.reference, t), ilike(orders.customerNote, t))!);
  }
  const where = and(...filters);
  const [rows, [counted]] = await Promise.all([
    db.select(customerOrderColumns).from(orders).where(where).orderBy(desc(orders.createdAt)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ n: sql<number>`count(*)::int` }).from(orders).where(where),
  ]);
  const withItems = await attachItems(rows);
  return { items: withItems, total: counted?.n ?? 0, page, pageSize };
}

export async function listAllOrdersPaged(query: { status?: string; term?: string; page?: number; pageSize?: number }) {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 25));
  const filters = [];
  if (query.status && query.status !== "all") filters.push(eq(orders.status, query.status));
  if (query.term?.trim()) {
    const t = `%${query.term.trim()}%`;
    filters.push(or(ilike(orders.reference, t), ilike(users.email, t), ilike(users.name, t))!);
  }
  const where = filters.length ? and(...filters) : undefined;
  const [rows, [counted]] = await Promise.all([
    db
      .select({ order: orders, customerEmail: users.email, customerName: users.name })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(where),
  ]);
  const flat = rows.map((r) => ({ ...r.order, customerEmail: r.customerEmail, customerName: r.customerName }));
  const withItems = await attachItems(flat);
  return { items: withItems, total: counted?.n ?? 0, page, pageSize };
}

// ── Devis / avis / virements filtrés (ADM-03) ───────────────────────────────

// A receipt can be archived before SMTP accepts it. Guests and legacy requests
// have no verified account binding, so only their addressed email gets the PDF.
const sentQuotePdf = and(
  eq(quoteProformaArchive.quoteId,quoteRequests.id),
  eq(quoteProformaArchive.recipient,quoteRequests.email),
  eq(quoteProformaArchive.revision,1),
  eq(quoteMailQueue.result,"priced"),
  eq(quoteMailQueue.stage,"reply"),
  sql`${quoteMailQueue.completedAt} is not null`,
);
export async function accountQuotePdf(accountId:string, quoteId:string) {
  const [file] = await db.select({pdf:quoteProformaArchive.pdfBase64, number:quoteProformaArchive.number})
    .from(quoteRequests)
    .innerJoin(users, and(eq(users.id,accountId),eq(users.id,quoteRequests.ownerId),
      eq(quoteRequests.email,sql`lower(${users.email})`)))
    .innerJoin(quoteMailQueue,eq(quoteMailQueue.quoteId,quoteRequests.id))
    .innerJoin(quoteProformaArchive,sentQuotePdf)
    .where(eq(quoteRequests.id,quoteId)).limit(1);
  return file ?? null;
}

/** Demandes de devis d'une adresse e-mail (espace client). */
export async function listAccountQuotes(accountId: string) {
  // Multi-part requests keep their original lines in the receipt, while
  // older contact requests may have neither a receipt nor a product code.
  const rows = await db
    .select({ request: quoteRequests, items: quoteMailQueue.items, initialProforma: quoteProformaArchive.number })
    .from(quoteRequests)
    .innerJoin(users, and(eq(users.id, accountId), eq(quoteRequests.email, sql`lower(${users.email})`)))
    .leftJoin(quoteMailQueue, eq(quoteMailQueue.quoteId, quoteRequests.id))
    .leftJoin(quoteProformaArchive,and(sentQuotePdf,eq(quoteRequests.ownerId,accountId)))
    .where(or(isNull(quoteRequests.ownerId),eq(quoteRequests.ownerId,accountId)))
    .orderBy(desc(quoteRequests.createdAt))
    .limit(100);
  return rows.map(({request, items, initialProforma}) => ({...request, items, initialProforma}));
}

export async function listQuotesFiltered(query: { status?: string; term?: string; limit?: number }) {
  const filters = [];
  if (query.status && query.status !== "all") filters.push(eq(quoteRequests.status, query.status));
  if (query.term?.trim()) {
    const t = `%${query.term.trim()}%`;
    filters.push(or(ilike(quoteRequests.fullName, t), ilike(quoteRequests.email, t), ilike(quoteRequests.productCode, t), ilike(quoteRequests.company, t), ilike(quoteRequests.message, t))!);
  }
  const where = filters.length ? and(...filters) : undefined;
  const rows = await db.select({request:quoteRequests, followUp:{
    items:quoteMailQueue.items, receiptAt:quoteMailQueue.receiptAt,
    result:quoteMailQueue.result, dueAt:quoteMailQueue.dueAt, completedAt:quoteMailQueue.completedAt,
  }}).from(quoteRequests).leftJoin(quoteMailQueue,eq(quoteMailQueue.quoteId,quoteRequests.id))
    .where(where).orderBy(desc(quoteRequests.createdAt)).limit(query.limit ?? 200);
  return rows.map(({request,followUp}) => ({...request,followUp}));
}

/** Prix public d'une fiche : dernier tarif actif marqué `public_visible`. */
export type PublicPrice = {
  amount: string;
  minQty?: number | null;
  currency: string;
  validFrom: string;
  validUntil: string | null;
  sampleAmount: string | null;
};

export async function getPublicPricesByProductIds(ids: string[], onDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date())): Promise<Map<string, PublicPrice>> {
  const map = new Map<string, PublicPrice>();
  if (!ids.length) return map;
  const rows = await db.select({ productId: productPrices.productId, amount: productPrices.amount,
    currency: productPrices.currency, validFrom: productPrices.validFrom,
    validUntil: productPrices.validUntil, sampleAmount: productPrices.sampleAmount, minQty: productPrices.minQty })
    .from(productPrices).where(and(
      eq(productPrices.publicVisible, true), inArray(productPrices.productId, ids),
      lte(productPrices.validFrom, onDate),
      or(isNull(productPrices.validUntil), gte(productPrices.validUntil, onDate)),
    )).orderBy(desc(productPrices.validFrom));
  for (const { productId, ...price } of rows) if (!map.has(productId)) map.set(productId, price);
  return map;
}

/** Ajoute `publicPrice` (ou null) à une liste de fiches, en une seule requête. */
export type ProductWithPublicPrice<T> = T & { publicPrice: PublicPrice | null };

export async function withPublicPrices<T extends { id: string }>(rows: T[]): Promise<Array<ProductWithPublicPrice<T>>> {
  const prices = await getPublicPricesByProductIds(rows.map(row => row.id));
  return rows.map(row => {
    const publicPrice = prices.get(row.id) ?? null;
    return { ...row, ...(publicPrice?.minQty ? { minOrderQty: publicPrice.minQty } : {}), publicPrice };
  });
}

async function attachPublicPrice<T extends { id: string }>(product: T): Promise<ProductWithPublicPrice<T>> {
  const [row] = await withPublicPrices([product]);
  return row;
}

export async function listProductPriceHistory(term?: string, limit = 300) {
  // Même filtrage littéral pour l'écran des tarifs et son export.
  const terms = searchTerms(term ?? "");
  const where = terms.length
    ? or(...terms.flatMap(value => [products.code, products.stockCode, products.nsn, products.partNumber]
        .map(field => ilike(field, containsPattern(value)))), ilike(products.nameFr, containsPattern(terms[0])))
    : undefined;
  return db.select({ id: productPrices.id, productId: productPrices.productId, code: products.code,
    nsn: products.nsn, partNumber: products.partNumber, name: products.nameFr,
    minOrderQty: products.minOrderQty, minQty: productPrices.minQty,
    amount: productPrices.amount, currency: productPrices.currency,
    validFrom: productPrices.validFrom, validUntil: productPrices.validUntil, note: productPrices.note,
    publicVisible: productPrices.publicVisible, sampleAmount: productPrices.sampleAmount,
    createdAt: productPrices.createdAt })
    .from(productPrices).innerJoin(products, eq(products.id, productPrices.productId))
    .where(where).orderBy(desc(productPrices.validFrom), asc(products.code))
    .limit(Math.min(5000, Math.max(1, limit)));
}

/** Nombre de fiches proposées par le sélecteur de tarif (#160). */
export const PRICE_PRODUCT_SEARCH_LIMIT = 8;

/**
 * Fiches proposées au sélecteur de l'éditeur de tarif (#160).
 *
 * `listProductPriceHistory` part de `product_prices` : un produit jamais tarifé
 * n'y apparaît pas. Ici on part du catalogue (`products`) pour que la pièce
 * jamais tarifée soit proposée et puisse recevoir son premier prix. Aucune
 * colonne de tarif n'est lue : prix privé, minimum et période restent hors de
 * cette requête. Le terme est comparé littéralement (jokers LIKE échappés) au
 * code, au code stock, au NSN, au P/N et à la désignation française. Le nombre
 * de lignes est borné ici, côté serveur.
 */
export async function searchPriceProducts(term = "", limit = PRICE_PRODUCT_SEARCH_LIMIT) {
  const terms = searchTerms(term);
  const where = terms.length
    ? or(...terms.flatMap(value => [products.code, products.stockCode, products.nsn, products.partNumber]
        .map(field => ilike(field, containsPattern(value)))), ilike(products.nameFr, containsPattern(terms[0])))
    : undefined;
  return db.select({ id: products.id, code: products.code, nsn: products.nsn, partNumber: products.partNumber,
    name: products.nameFr, imageKey: products.imageKey, category: products.category, active: products.active })
    .from(products).where(where).orderBy(asc(products.code))
    .limit(Math.min(PRICE_PRODUCT_SEARCH_LIMIT, Math.max(1, limit)));
}

export class ProductPriceReferenceError extends Error {}

function priceMatch(code: string) {
  const terms = searchTerms(code);
  return or(...[products.code, products.stockCode, products.nsn, products.partNumber].map(field => inArray(field, terms)));
}

export async function priceCandidates(code: string) {
  return db.select({ id: products.id, code: products.code, nsn: products.nsn, partNumber: products.partNumber,
    name: products.nameFr, active: products.active }).from(products)
    .where(priceMatch(code)).orderBy(asc(products.code)).limit(100);
}

async function resolvePriceProduct(code: string, productId?: string) {
  const rows = await db.select({ id: products.id, code: products.code }).from(products)
    .where(and(priceMatch(code), productId ? eq(products.id, productId) : undefined)).limit(2);
  if (rows.length > 1) throw new ProductPriceReferenceError("PRICE_REFERENCE_AMBIGUOUS");
  return rows[0] ?? null;
}

export async function createProductPrice(input: { productCode: string; productId?: string; amount: string; currency: string; validFrom: string; validUntil?: string | null; note?: string | null; publicVisible?: boolean; sampleAmount?: string | null; minQty?: number | null; createdBy: string }) {
  const product = await resolvePriceProduct(input.productCode, input.productId);
  if (!product) return null;

  // Le verrou est pris avant le second ordre SQL. À READ COMMITTED, ce dernier
  // voit la ligne enregistrée par un opérateur concurrent après l'attente.
  const [, rows] = await atomic(d => [
    d.select({ id: products.id }).from(products).where(eq(products.id, product.id)).for("update"),
    d.insert(productPrices).select(qb => qb.select({
      id: sql<string>`gen_random_uuid()`.as("id"),
      productId: products.id,
      amount: sql<string>`${input.amount}::numeric`.as("amount"),
      currency: sql<string>`${input.currency}::text`.as("currency"),
      publicVisible: sql<boolean>`${input.publicVisible ?? false}::boolean`.as("publicVisible"),
      sampleAmount: sql<string | null>`${input.sampleAmount || null}::numeric`.as("sampleAmount"),
      minQty: sql<number | null>`${input.minQty ?? null}::integer`.as("minQty"),
      validFrom: sql<string>`${input.validFrom}::date`.as("validFrom"),
      validUntil: sql<string | null>`${input.validUntil || null}::date`.as("validUntil"),
      note: sql<string | null>`${input.note || null}::text`.as("note"),
      createdBy: sql<string>`${input.createdBy}::uuid`.as("createdBy"),
      createdAt: sql<Date>`now()`.as("createdAt"),
    }).from(products).where(and(
      eq(products.id, product.id), eq(products.code, product.code), priceMatch(input.productCode),
      notExists(qb.select({ id: productPrices.id }).from(productPrices).where(and(
        eq(productPrices.productId, product.id), eq(productPrices.currency, input.currency),
        or(isNull(productPrices.validUntil), gte(productPrices.validUntil, input.validFrom)),
        input.validUntil ? lte(productPrices.validFrom, input.validUntil) : undefined,
      ))),
    ))).returning(),
  ]);
  if (!rows.length) throw new ProductPriceOverlapError("PRICE_PERIOD_CONFLICT");
  return { ...rows[0], productCode: product.code };
}

/**
 * Mise à jour d'une ligne de prix existante (#186) : montant, note, quantité
 * minimale, prix échantillon et publication explicite. La période et la devise
 * ne sont pas modifiables ici — un changement de période passe par une nouvelle
 * ligne afin de préserver le contrôle de chevauchement et l'historique.
 */
export async function updateProductPrice(id: string, patch: { amount?: string; note?: string | null; publicVisible?: boolean; sampleAmount?: string | null; minQty?: number | null }) {
  const set: Record<string, unknown> = {};
  if (patch.amount !== undefined) set.amount = patch.amount;
  if (patch.note !== undefined) set.note = patch.note;
  if (patch.publicVisible !== undefined) set.publicVisible = patch.publicVisible;
  if (patch.sampleAmount !== undefined) set.sampleAmount = patch.sampleAmount;
  if (patch.minQty !== undefined) set.minQty = patch.minQty;
  if (Object.keys(set).length === 0) return null;
  const [row] = await db.update(productPrices).set(set).where(eq(productPrices.id, id)).returning();
  if (!row) return null;
  const [product] = await db.select({ code: products.code }).from(products).where(eq(products.id, row.productId)).limit(1);
  return { ...row, productCode: product?.code ?? null };
}

export async function getActivePriceForCode(code: string, onDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(new Date())) {
  const product = await resolvePriceProduct(code);
  if (!product) return null;
  const [row] = await db.select({ amount: productPrices.amount, currency: productPrices.currency,
    productCode: products.code }).from(products).innerJoin(productPrices, eq(productPrices.productId, products.id))
    .where(and(eq(products.id, product.id),
      lte(productPrices.validFrom, onDate), or(isNull(productPrices.validUntil), gte(productPrices.validUntil, onDate))))
    .orderBy(desc(productPrices.validFrom)).limit(1);
  return row ?? null;
}

export async function getQuoteById(id: string) {
  const [row] = await db.select().from(quoteRequests).where(eq(quoteRequests.id, id)).limit(1);
  return row ?? null;
}

export async function getQuoteRequestedParts(id: string) {
  const [row] = await db.select({ items: quoteMailQueue.items }).from(quoteMailQueue)
    .where(eq(quoteMailQueue.quoteId, id)).limit(1);
  return row?.items ?? null;
}

export async function markQuotationEmail(id: string, publishedAt: Date, emailId: string) {
  await db.update(quoteRequests).set({ quotationEmailId: emailId })
    .where(and(eq(quoteRequests.id, id), eq(quoteRequests.quotationSentAt, publishedAt)));
}

export async function saveQuoteResponse(input: { id: string; amount: string; currency: string; validUntil: string; note?: string | null; emailId?: string | null }) {
  const [row] = await db.update(quoteRequests).set({ quotationUnitPrice: input.amount,
    quotationCurrency: input.currency, quotationValidUntil: input.validUntil,
    quotationAdminNote: input.note || null, quotationSentAt: new Date(), quotationEmailId: input.emailId || null,
    status: "quoted" }).where(eq(quoteRequests.id, input.id)).returning();
  return row ?? null;
}

export async function listReviewsFiltered(query: { status?: string; term?: string; limit?: number }) {
  const filters = [];
  if (query.status && query.status !== "all") filters.push(eq(productReviews.status, query.status));
  if (query.term?.trim()) {
    const t = `%${query.term.trim()}%`;
    filters.push(or(ilike(productReviews.authorName, t), ilike(productReviews.body, t), ilike(products.code, t))!);
  }
  const where = filters.length ? and(...filters) : undefined;
  return db
    .select({
      id: productReviews.id,
      productCode: products.code,
      productName: products.nameFr,
      authorName: productReviews.authorName,
      email: productReviews.email,
      rating: productReviews.rating,
      body: productReviews.body,
      status: productReviews.status,
      createdAt: productReviews.createdAt,
    })
    .from(productReviews)
    .leftJoin(products, eq(products.id, productReviews.productId))
    .where(where)
    .orderBy(desc(productReviews.createdAt))
    .limit(query.limit ?? 200);
}

export async function listTransfersFiltered(query: { status?: string; term?: string; limit?: number }) {
  const filters = [];
  if (query.status && query.status !== "all") filters.push(eq(transferNotices.status, query.status));
  if (query.term?.trim()) {
    const t = `%${query.term.trim()}%`;
    filters.push(or(ilike(transferNotices.payerName, t), ilike(transferNotices.orderReference, t), ilike(users.email, t))!);
  }
  const where = filters.length ? and(...filters) : undefined;
  return db
    .select({
      id: transferNotices.id,
      orderReference: transferNotices.orderReference,
      payerName: transferNotices.payerName,
      amount: transferNotices.amount,
      bank: transferNotices.bank,
      transferDate: transferNotices.transferDate,
      note: transferNotices.note,
      status: transferNotices.status,
      createdAt: transferNotices.createdAt,
      email: users.email,
    })
    .from(transferNotices)
    .leftJoin(users, eq(users.id, transferNotices.userId))
    .where(where)
    .orderBy(desc(transferNotices.createdAt))
    .limit(query.limit ?? 200);
}

export async function listNewsletterFiltered(term?: string) {
  if (!term?.trim()) return listNewsletterSubscribers(500);
  const t = `%${term.trim()}%`;
  return db.select().from(newsletterSubscribers).where(ilike(newsletterSubscribers.email, t)).orderBy(desc(newsletterSubscribers.createdAt)).limit(500);
}

export async function getAdminAnalytics() {
  const [counts] = await db.select({
    products: sql<number>`(select count(*)::int from products)`,
    activeProducts: sql<number>`(select count(*)::int from products where active)`,
    orders: sql<number>`(select count(*)::int from orders)`,
    pendingOrders: sql<number>`(select count(*)::int from orders where status in ('submitted','review','production'))`,
    quotes: sql<number>`(select count(*)::int from quote_requests)`,
    newQuotes: sql<number>`(select count(*)::int from quote_requests where status = 'new')`,
    users: sql<number>`(select count(*)::int from users)`,
    reviews: sql<number>`(select count(*)::int from product_reviews where status = 'new')`,
    transfers: sql<number>`(select count(*)::int from transfer_notices where status = 'new')`,
    subscribers: sql<number>`(select count(*)::int from newsletter_subscribers)`,
  }).from(sql`(select 1) x`);

  const top = await db
    .select({ code: orderItems.productCode, qty: sql<number>`sum(${orderItems.quantity})::int` })
    .from(orderItems)
    .groupBy(orderItems.productCode)
    .orderBy(desc(sql`sum(${orderItems.quantity})`))
    .limit(8);

  const trend = await db
    .select({ day: sql<string>`to_char(${orders.createdAt}, 'YYYY-MM-DD')`, n: sql<number>`count(*)::int` })
    .from(orders)
    .where(gte(orders.createdAt, new Date(Date.now() - 30 * 86400_000)))
    .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`)
    .orderBy(asc(sql`to_char(${orders.createdAt}, 'YYYY-MM-DD')`));

  return { counts: counts ?? {}, topReferences: top, orderTrend: trend };
}

export async function writeAudit(input: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}) {
  await db.insert(auditLog).values({
    actorId: input.actorId ?? null,
    actorEmail: input.actorEmail ?? null,
    action: input.action,
    entity: input.entity,
    entityId: input.entityId ?? null,
    before: input.before ?? null,
    after: input.after ?? null,
  });
}

export async function listAudit(limit = 200) {
  return db.select().from(auditLog)
    .where(sql`${auditLog.entity} <> 'auth'`)
    .orderBy(desc(auditLog.createdAt)).limit(limit);
}

const AUTH_ACTIVITY_ENTITY = "auth";

/**
 * Stores one explicit authentication or account event (login, logout, password
 * change, role change). The bounded browser hint and known auth method are
 * limited to the security event; no page navigation or message content is
 * collected. Entries older than the retention window are removed on write.
 */
export async function recordUserActivity(input: {
  event: UserActivityEvent;
  userId?: string | null;
  email?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  method?: UserActivityMethod | null;
}) {
  await db.insert(auditLog).values({
    actorId: input.userId ?? null,
    actorEmail: input.email ?? null,
    action: USER_ACTIVITY_ACTION_PREFIX + input.event,
    entity: AUTH_ACTIVITY_ENTITY,
    after: {
      ip: input.ip ?? null,
      userAgent: normalizeActivityUserAgent(input.userAgent),
      method: input.method ?? null,
    },
  });
  const cutoff = new Date(Date.now() - USER_ACTIVITY_RETENTION_DAYS * 86_400_000);
  await db.delete(auditLog).where(and(
    eq(auditLog.entity, AUTH_ACTIVITY_ENTITY),
    lt(auditLog.createdAt, cutoff),
  ));
}

export async function listUserActivity(input: {
  userId?: string;
  event?: UserActivityEvent;
  limit?: number;
  from?: string;
  before?: string;
  afterId?: string;
} = {}): Promise<Array<{
  id: string;
  createdAt: string;
  userId: string | null;
  email: string | null;
  event: UserActivityEvent;
  ip: string | null;
  /** Optional to keep older typed consumers and cached fixtures compatible. */
  userAgent?: string | null;
  method?: UserActivityMethod | null;
}>> {
  const cutoff = new Date(Date.now() - USER_ACTIVITY_RETENTION_DAYS * 86_400_000);
  const filters = [eq(auditLog.entity, AUTH_ACTIVITY_ENTITY), gte(auditLog.createdAt, cutoff)];
  if (input.userId) filters.push(eq(auditLog.actorId, input.userId));
  if (input.event) filters.push(eq(auditLog.action, USER_ACTIVITY_ACTION_PREFIX + input.event));
  else filters.push(inArray(auditLog.action, USER_ACTIVITY_EVENTS.map(event => USER_ACTIVITY_ACTION_PREFIX + event)));
  if (input.from) filters.push(gte(auditLog.createdAt, new Date(input.from)));
  if (input.before) filters.push(lt(auditLog.createdAt, new Date(input.before)));
  // Resolve the cursor inside the same filtered scope. Use PostgreSQL's full
  // timestamp precision and a unique ID tie-breaker; no offset or client IP data.
  if (input.afterId) {
    const cursor = db.select({ createdAt: auditLog.createdAt, id: auditLog.id })
      .from(auditLog).where(and(...filters, eq(auditLog.id, input.afterId))).limit(1);
    filters.push(sql`(${auditLog.createdAt}, ${auditLog.id}) < ${cursor}`);
  }
  const rows = await db.select({
    id: auditLog.id,
    createdAt: auditLog.createdAt,
    userId: auditLog.actorId,
    email: auditLog.actorEmail,
    action: auditLog.action,
    after: auditLog.after,
  }).from(auditLog).where(and(...filters))
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id)).limit(Math.min(input.limit ?? 100, 201));
  return rows.flatMap((row) => {
    const event = userActivityEventFromAction(row.action);
    if (!event) return [];
    const stored = row.after && typeof row.after === "object" ? row.after as { ip?: unknown; userAgent?: unknown; method?: unknown } : undefined;
    const method = typeof stored?.method === "string" && USER_ACTIVITY_METHODS.includes(stored.method as UserActivityMethod)
      ? stored.method as UserActivityMethod : null;
    return [{
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      userId: row.userId,
      email: row.email,
      event,
      ip: typeof stored?.ip === "string" ? stored.ip : null,
      userAgent: typeof stored?.userAgent === "string" ? normalizeActivityUserAgent(stored.userAgent) : null,
      method,
    }];
  });
}
export async function registerPushDevice(input: { userId: string; token: string; app: "stock" | "client" }) {
  const [row] = await db.insert(pushDevices).values({
    userId: input.userId,
    token: input.token,
    app: input.app,
    platform: "android",
    updatedAt: new Date(),
  }).onConflictDoUpdate({
    target: pushDevices.token,
    set: { userId: input.userId, app: input.app, platform: "android", updatedAt: new Date() },
  }).returning({ id: pushDevices.id });
  return { ok: Boolean(row) };
}

export async function unregisterPushDevice(userId: string, token: string) {
  await db.delete(pushDevices).where(and(eq(pushDevices.userId, userId), eq(pushDevices.token, token)));
  return { ok: true };
}

export async function listPushDevicesForUser(userId: string, app?: "client" | "stock") {
  return db.select({ id: pushDevices.id, token: pushDevices.token }).from(pushDevices)
    .where(and(eq(pushDevices.userId, userId), app ? eq(pushDevices.app, app) : undefined));
}

/**
 * Appareils Stock devant recevoir les alertes de gestion : administrateurs et
 * comptes explicitement autorisés au magasin (opérateur ou responsable).
 * Un compte client sans accès magasin n'est jamais inclus, même s'il a
 * enregistré un appareil avec l'application « stock ».
 */
export async function listAdminPushDevices() {
  return db.select({ id: pushDevices.id, token: pushDevices.token }).from(pushDevices)
    .innerJoin(users, eq(pushDevices.userId, users.id))
    .leftJoin(inventoryAccess, eq(inventoryAccess.userId, users.id))
    .where(and(
      eq(pushDevices.app, "stock"),
      or(
        eq(users.role, "admin"),
        inArray(inventoryAccess.role, ["operator", "manager"]),
      ),
    ));
}

export async function removePushDevicesById(ids: string[]) {
  if (ids.length) await db.delete(pushDevices).where(inArray(pushDevices.id, ids));
}

export async function findUserIdByEmail(email: string) {
  const [row] = await db.select({ id: users.id }).from(users)
    .where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`).limit(1);
  return row?.id ?? null;
}

/**
 * Demande de changement d'adresse encore en attente pour ce compte.
 * Ne renvoie jamais le jeton ni son hash : seulement l'adresse visée et
 * l'échéance, pour que l'écran puisse afficher l'attente.
 */
export async function listPendingEmailChange(userId: string) {
  const [row] = await db
    .select({
      requestId: emailChangeRequests.id,
      targetEmail: emailChangeRequests.targetEmail,
      expiresAt: emailChangeRequests.expiresAt,
      createdAt: emailChangeRequests.createdAt,
    })
    .from(emailChangeRequests)
    .where(and(
      eq(emailChangeRequests.userId, userId),
      sql`${emailChangeRequests.previousEmail} IS NOT NULL`,
      isNull(emailChangeRequests.usedAt),
      isNull(emailChangeRequests.cancelledAt),
    ))
    .orderBy(desc(emailChangeRequests.createdAt))
    .limit(1);
  if (!row) return null;
  if (row.expiresAt.getTime() <= Date.now()) return null;
  return {
    requestId: row.requestId,
    targetEmail: row.targetEmail,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}
