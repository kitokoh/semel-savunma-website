import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import type { AppContext } from "./_core/context";
import { appRouter } from "./routers";
import { containsPattern, prefixPattern, searchTerms } from "../shared/catalogue-search";

// Recette du lot AB · #189 — recherche par NSN et référence.
//
// Le test exerce le vrai `server/db.ts` (catalogueMatch, catalogueRank,
// searchGlobalProducts, listProductsPaged, searchActiveProducts,
// getProductByCode, withPublicPrices) sur un magasin fictif en mémoire : ce
// poste n'a ni base PostgreSQL ni Docker. Drizzle reste réel et construit les
// clauses SQL ; le magasin traduit chaque clause en prédicat sur les lignes
// fictives, avec le `ILIKE` de PostgreSQL (insensible à la casse, `\` comme
// caractère d'échappement par défaut, donc `%` et `_` littéraux une fois
// échappés). Toute forme SQL non reconnue fait échouer le test : un filtre
// ignoré silencieusement ne peut pas faire passer une assertion.
//
// Toutes les données (codes, NSN, références, prix) sont inventées.

type ProductRow = {
  id: string;
  code: string;
  nsn: string | null;
  partNumber: string | null;
  stockCode: string | null;
  barcode: string | null;
  category: string;
  platform: string;
  categorySlugs: string[];
  material: string | null;
  nameFr: string;
  nameTr: string;
  nameEn: string | null;
  nameAr: string;
  nameRu: string | null;
  nameUk: string | null;
  specFr: string | null;
  specTr: string | null;
  specEn: string | null;
  specAr: string | null;
  specRu: string | null;
  specUk: string | null;
  imageKey: string | null;
  alternates: string[];
  attributes: { label: string; value: string }[] | null;
  active: boolean;
  minOrderQty: number;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

type PriceRow = {
  id: string;
  productId: string;
  amount: string;
  currency: string;
  publicVisible: boolean;
  sampleAmount: string | null;
  minQty: number | null;
  validFrom: string;
  validUntil: string | null;
  note: string | null;
};

const catalogue = vi.hoisted(() => ({
  products: [] as ProductRow[],
  prices: [] as PriceRow[],
}));

// Drizzle réel : seul le driver (`_core/db`) est remplacé.
vi.mock("./_core/db", () => ({
  db: { select: (selection?: Record<string, unknown> | null) => makeSelectBuilder(selection) },
  atomic: vi.fn(),
  isUniqueViolation: () => false,
}));

// ── Magasin fictif ──────────────────────────────────────────────────────────

function pgIlike(value: unknown, pattern: string): boolean {
  if (value === null || value === undefined) return false;
  let regex = "";
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === "\\") {
      i += 1;
      const next = pattern[i];
      if (next !== undefined) regex += next.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      continue;
    }
    if (ch === "%") regex += "[\\s\\S]*";
    else if (ch === "_") regex += "[\\s\\S]";
    else regex += ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${regex}$`, "i").test(String(value));
}

type Predicate<T> = (row: T) => boolean;

function columnKey(column: unknown): string {
  const name = (column as { name?: string }).name;
  if (!name) throw new Error("Colonne SQL sans nom dans le magasin fictif");
  return name.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function valueOf<T>(row: T, column: unknown): unknown {
  const record = row as Record<string, unknown>;
  const key = columnKey(column);
  return record[key] !== undefined ? record[key] : record[(column as { name?: string }).name as string];
}

const dialect = new PgDialect();

/**
 * Forme d'un décideur SQL tel que Drizzle le construit : des `StringChunk`
 * (texte littéral), des colonnes (`name`), des `Param` (`value`) et des
 * décideurs imbriqués (`queryChunks`).
 */
type SqlNode = { queryChunks?: unknown[] };
type Chunk = { text?: string; column?: unknown; param?: boolean; sql?: SqlNode; list?: number };

function chunksOf(node: unknown): Chunk[] {
  const raw = (node as SqlNode)?.queryChunks;
  if (!Array.isArray(raw)) throw new Error("Clause SQL sans queryChunks dans le magasin fictif");
  return raw.map((item) => {
    if (typeof item === "string") return { param: true };
    // `inArray` place les valeurs dans un tableau nu (chaque élément est un
    // paramètre lié) ; un `StringChunk` porte, lui, un objet `{ value: [...] }`.
    if (Array.isArray(item)) return { list: item.length };
    if (item && typeof item === "object" && (item as { list?: number }).list !== undefined) {
      return { list: (item as { list: number }).list };
    }
    if (item && typeof item === "object" && Array.isArray((item as SqlNode).queryChunks)) {
      const inner = (item as { queryChunks: unknown[] }).queryChunks;
      if (inner.length === 1 && Array.isArray(inner[0])) return { list: inner[0].length };
      return { sql: item as SqlNode };
    }
    if (item && typeof item === "object" && (item as { name?: string }).name) {
      return { column: item };
    }
    // Drizzle emballe le texte littéral dans un `StringChunk` dont la valeur
    // est un tableau d'un seul élément ; un paramètre lié est soit un `Param`
    // ({ value, encoder }), soit une chaîne nue.
    const record = item as { value?: unknown; encoder?: unknown };
    if (record && typeof record === "object" && "value" in record) {
      if (Array.isArray(record.value)) return { text: record.value.join("") };
      // Chaîne nue (paramètre lié) ou `Param` de Drizzle : une position.
      return { param: true };
    }
    throw new Error(`Fragment SQL non reconnu par le magasin fictif : ${(item as { constructor?: { name?: string } })?.constructor?.name ?? typeof item}`);
  });
}

function textOf(chunks: Chunk[]): string {
  // Un décideur enfant compte comme un espace, un paramètre comme un marqueur
  // de position : c'est le texte qui les entoure qui porte le connecteur
  // (` and `, ` or `) et l'opérateur (` ilike `, ` = `…).
  return chunks
    .map((chunk) => (chunk.text !== undefined ? chunk.text : chunk.param ? " $? " : " "))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/** Décideur Drizzle (`SQL`) → prédicat sur les lignes du magasin. */
function toPredicate<T>(clause: unknown): Predicate<T> {
  if (clause === undefined || clause === null) return () => true;
  const chunks = chunksOf(clause);
  const text = textOf(chunks);

  if (text.startsWith("CASE WHEN")) {
    // catalogueRank : trie, ne filtre pas.
    return () => true;
  }
  // `and(...)` / `or(...)` : les décideurs enfants sont séparés par un texte
  // ` and ` / ` or ` ; Drizzle enveloppe ou non l'ensemble de parenthèses.
  // Un décideur enfant n'est jamais compté comme connecteur.
  const children = chunks.filter((chunk) => chunk.sql);
  const connectors = chunks
    .filter((chunk) => chunk.text !== undefined && /^\s+(and|or)\s+$/.test(chunk.text))
    .map((chunk) => chunk.text!.trim());
  if (children.length > 0) {
    if (connectors.length === 0) {
      // Parenthèses autour d'un seul décideur (`and(x)` d'un seul terme).
      return toPredicate<T>(children[0].sql);
    }
    if (connectors.length === children.length - 1 && connectors.every((c) => c === connectors[0])) {
      const predicates = children.map((child) => toPredicate<T>(child.sql));
      return connectors[0] === "and"
        ? (row) => predicates.every((predicate) => predicate(row))
        : (row) => predicates.some((predicate) => predicate(row));
    }
    throw new Error(`Connecteurs SQL mêlés dans une même clause : ${text}`);
  }
  const column = chunks.find((chunk) => chunk.column)?.column;
  if (!column) throw new Error(`Clause SQL sans colonne reconnue : ${JSON.stringify(text)}`);
  const { params } = dialect.sqlToQuery(clause as SQL);
  const value = params[0];

  if (/is null$/i.test(text)) return (row) => valueOf(row, column) === null;
  if (/ in \(/i.test(text)) {
    const list = params;
    return (row) => list.includes(valueOf(row, column));
  }
  if (/ in \$\?/i.test(text)) {
    const list = params;
    return (row) => list.includes(valueOf(row, column));
  }
  // `inArray` : la liste est un décideur enfant qui porte ses valeurs
  // (`chunks` : `<col>`, ` in `, <list>), sans placeholders SQL pour elles.
  const listChild = chunks.find((chunk) => chunk.list !== undefined);
  if (listChild) {
    const list = params.slice(0, listChild.list);
    return (row) => list.includes(valueOf(row, column));
  }
  if (/@> ARRAY\[/i.test(text)) {
    return (row) => {
      const slugs = valueOf(row, column);
      return Array.isArray(slugs) && slugs.includes(value);
    };
  }
  // Le décideur commence par la colonne : l'opérateur la suit directement
  // (`ilike $?`, `= $?`, `<= $?`…), sans texte avant lui.
  const operator = /^(?:<=|>=|<>|ilike|<|>|=) ?\$\?/i.exec(text)?.[0]?.replace("$?", "").trim().toLowerCase();
  if (operator) {
    if (operator === "=") return (row) => valueOf(row, column) === value;
    if (operator === "<>") return (row) => valueOf(row, column) !== value;
    if (operator === "ilike") return (row) => pgIlike(valueOf(row, column), String(value));
    if (operator === "<=") return (row) => String(valueOf(row, column) ?? "") <= String(value);
    if (operator === ">=") return (row) => String(valueOf(row, column) ?? "") >= String(value);
    if (operator === "<") return (row) => String(valueOf(row, column) ?? "") < String(value);
    if (operator === ">") return (row) => String(valueOf(row, column) ?? "") > String(value);
  }
  throw new Error(`Clause SQL non reconnue par le magasin fictif : ${text}`);
}

/** Évalue le CASE de `catalogueRank` : exact (0), préfixe (1), autre (2). */
function rankOf<T>(term: unknown, row: T): number {
  const chunks = chunksOf(term);
  const text = textOf(chunks);
  const children = chunks.filter((chunk) => chunk.sql);
  if (!text.startsWith("CASE WHEN") || children.length < 2) {
    throw new Error(`Terme de tri non reconnu par le magasin fictif : ${text}`);
  }
  if (toPredicate<T>(children[0].sql)(row)) return 0;
  if (toPredicate<T>(children[1].sql)(row)) return 1;
  return 2;
}

type OrderTerm<T> = { key: (row: T) => unknown; direction: "asc" | "desc" };

function orderTermOf<T>(term: unknown): OrderTerm<T> {
  const chunks = chunksOf(term);
  const text = textOf(chunks);
  if (text.startsWith("CASE WHEN")) return { key: (row) => rankOf(term, row), direction: "asc" };
  const direction: "asc" | "desc" = /\sdesc$/i.test(text) ? "desc" : "asc";
  const column = chunks.find((chunk) => chunk.column)?.column;
  if (!column) throw new Error(`Terme de tri non reconnu par le magasin fictif : ${text}`);
  return { key: (row) => valueOf(row, column), direction };
}

function compareValues(left: unknown, right: unknown): number {
  if (left === right) return 0;
  if (left === null || left === undefined) return 1;
  if (right === null || right === undefined) return -1;
  if (left instanceof Date || right instanceof Date) {
    return Number(left) < Number(right) ? -1 : Number(left) > Number(right) ? 1 : 0;
  }
  return left < right ? -1 : left > right ? 1 : 0;
}

type SelectState = {
  columns: Record<string, unknown> | null;
  table?: unknown;
  where?: unknown;
  orderBy?: unknown[];
  limit?: number;
  offset?: number;
};

function makeSelectBuilder(selection?: Record<string, unknown> | null) {
  const state: SelectState = { columns: selection ?? null };
  const builder = {
    from(table: unknown) {
      state.table = table;
      return builder;
    },
    where(clause: unknown) {
      state.where = clause;
      return builder;
    },
    orderBy(...terms: unknown[]) {
      state.orderBy = terms;
      return builder;
    },
    limit(n: number) {
      state.limit = n;
      return builder;
    },
    offset(n: number) {
      state.offset = n;
      return builder;
    },
    then(resolve: (value: unknown) => void, reject: (reason: unknown) => void) {
      try {
        resolve(runSelect(state));
      } catch (error) {
        reject(error);
      }
    },
  };
  return builder;
}

function runSelect(state: SelectState) {
  const tableName = getTableName(state.table as never);
  const source: Record<string, unknown>[] = tableName === "products"
    ? (catalogue.products as unknown as Record<string, unknown>[])
    : tableName === "product_prices"
      ? (catalogue.prices as unknown as Record<string, unknown>[])
      : [];
  if (!source.length && tableName !== "products" && tableName !== "product_prices") {
    throw new Error(`Table non reconnue par le magasin fictif : ${tableName}`);
  }
  const predicate = toPredicate<Record<string, unknown>>(state.where);
  let rows = source.filter(predicate);
  if (state.orderBy?.length) {
    const terms = state.orderBy.map((term) => orderTermOf<Record<string, unknown>>(term));
    rows = [...rows].sort((a, b) => {
      for (const term of terms) {
        const cmp = compareValues(term.key(a), term.key(b));
        if (cmp !== 0) return term.direction === "desc" ? -cmp : cmp;
      }
      return 0;
    });
  }
  const offset = state.offset ?? 0;
  const limit = state.limit ?? rows.length;
  rows = rows.slice(offset, offset + limit);
  if (!state.columns) return rows;
  const entries = Object.entries(state.columns);
  const aggregate = entries.length === 1 && !(entries[0][1] && typeof entries[0][1] === "object" && (entries[0][1] as { name?: string }).name);
  if (aggregate) return [{ [entries[0][0]]: rows.length }];
  return rows.map((row) => {
    const projected: Record<string, unknown> = {};
    for (const [key, column] of Object.entries(state.columns!)) {
      // Une expression calculée (`count(*)::int`, `sql`… ) : le magasin fictif
      // répond ce que la requête demande, ici un entier.
      const isColumn = Boolean(column && typeof column === "object" && (column as { name?: string }).name);
      projected[key] = isColumn ? valueOf(row, column) : Number((row as { __count?: number }).__count ?? 1);
    }
    return projected;
  });
}

// ── Données fictives ────────────────────────────────────────────────────────

let nextId = 0;
function uuid() {
  nextId += 1;
  return `00000000-0000-4000-8000-${String(nextId).padStart(12, "0")}`;
}

function product(partial: Partial<ProductRow> & Pick<ProductRow, "code" | "nameFr">): ProductRow {
  const { code, nameFr, ...rest } = partial;
  return {
    id: uuid(),
    code,
    nsn: null,
    partNumber: null,
    stockCode: null,
    barcode: null,
    category: "mecanique",
    platform: "M113",
    categorySlugs: [],
    material: null,
    nameFr,
    nameTr: nameFr,
    nameEn: null,
    nameAr: nameFr,
    nameRu: null,
    nameUk: null,
    specFr: null,
    specTr: null,
    specEn: null,
    specAr: null,
    specRu: null,
    specUk: null,
    imageKey: null,
    alternates: [],
    attributes: null,
    active: true,
    minOrderQty: 1,
    sortOrder: 0,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...rest,
  };
}

function price(partial: Partial<PriceRow> & Pick<PriceRow, "productId">): PriceRow {
  return {
    id: uuid(),
    amount: "100.00",
    currency: "EUR",
    publicVisible: false,
    sampleAmount: null,
    minQty: null,
    validFrom: "2026-01-01",
    validUntil: null,
    note: null,
    ...partial,
  };
}

// Catalogue fictif : une collision de NSN entre deux fiches, un NSN écrit
// sans tirets, un NSN avec des espaces, une référence partielle « M113 », une
// fiche désactivée qui porte le même NSN, un prix public et des prix privés.
function buildCatalogue() {
  nextId = 0;
  const filtre = product({
    code: "AB-5945-0001",
    nsn: "5945-00-768-7083",
    stockCode: "STK-0001",
    partNumber: "PN-AA-111",
    categorySlugs: ["m-113"],
    nameFr: "Filtre à huile fictif",
    sortOrder: 1,
  });
  const filtreDoublon = product({
    code: "AB-5945-0002",
    nsn: "5945-00-768-7083",
    stockCode: "STK-0002",
    partNumber: "PN-AA-111",
    categorySlugs: ["m-113"],
    nameFr: "Filtre à huile fictif (variante)",
    sortOrder: 2,
  });
  const sansTirets = product({
    code: "AB-2530-0001",
    nsn: "2530014127788",
    stockCode: "STK-0003",
    partNumber: "PN-BB-222",
    categorySlugs: ["m-113"],
    nameFr: "Pompe hydraulique fictive",
    sortOrder: 3,
  });
  const avecEspace = product({
    code: "AB-3020-0001",
    nsn: "3020 01 022 8276",
    stockCode: "STK-0004",
    partNumber: "PN-CC-333",
    categorySlugs: ["m-113"],
    nameFr: "Engrenage fictif",
    sortOrder: 4,
  });
  const desactive = product({
    code: "AB-5945-0003",
    nsn: "5945-00-768-7083",
    stockCode: "STK-0005",
    partNumber: "PN-AA-111",
    categorySlugs: ["m-113"],
    nameFr: "Filtre à huile fictif retiré du catalogue",
    active: false,
    sortOrder: 5,
  });
  const autreFamille = product({
    code: "AB-M113-9999",
    partNumber: "M113-KIT-01",
    stockCode: "STK-0006",
    categorySlugs: ["m-113"],
    nameFr: "Kit de bord fictif",
    sortOrder: 6,
  });
  catalogue.products = [filtre, filtreDoublon, sansTirets, avecEspace, desactive, autreFamille];
  catalogue.prices = [
    // Prix public de la première fiche : doit sortir dans la recherche.
    price({ productId: filtre.id, amount: "1250.00", currency: "EUR", publicVisible: true, sampleAmount: "1450.00", minQty: 2 }),
    // Prix privé sur la même fiche : ne doit jamais sortir.
    price({ productId: filtre.id, amount: "999.99", currency: "USD", publicVisible: false, validFrom: "2025-01-01" }),
    // Prix privé de la seconde fiche.
    price({ productId: filtreDoublon.id, amount: "888.88", currency: "EUR", publicVisible: false }),
    // Prix public expiré.
    price({ productId: sansTirets.id, amount: "777.77", currency: "EUR", publicVisible: true, validFrom: "2020-01-01", validUntil: "2020-12-31" }),
  ];
  return { filtre, filtreDoublon, sansTirets, avecEspace, desactive, autreFamille };
}

// ── Appels réels (routeur + couche db) ─────────────────────────────────────

function caller(user: AppContext["user"] = null) {
  return appRouter.createCaller({ c: {} as never, db: {} as never, user } as unknown as AppContext);
}

const anonymous = null;
const admin = { id: "00000000-0000-4000-8000-0000000000aa", role: "admin" } as never;

beforeEach(() => {
  buildCatalogue();
  vi.clearAllMocks();
});

/** Les codes renvoyés par la recherche globale, dans l'ordre. */
async function codesFor(term: string, user: AppContext["user"] = anonymous) {
  const result = await caller(user).products.globalSearch({ term });
  return result.items.map((item) => item.code);
}

describe("#189 · variantes d'écriture du NSN", () => {
  it("retrouve un NSN à tirets quelle que soit la casse et les espaces autour", async () => {
    for (const term of [
      "5945-00-768-7083",
      "  5945-00-768-7083  ",
      "5945-00-768-7083\t",
      "5945-00-768-7083\n",
      "5945 00 768 7083",
      "5945007687083",
      "5945-007687083",
      "5945--00--768--7083",
    ]) {
      const codes = await codesFor(term);
      expect(codes, `terme ${JSON.stringify(term)}`).toEqual(
        expect.arrayContaining(["AB-5945-0001", "AB-5945-0002"]),
      );
      expect(codes, `terme ${JSON.stringify(term)} ne doit pas inclure la fiche désactivée`).not.toContain("AB-5945-0003");
    }
  });

  it("retrouve un NSN stocké sans tirets à partir de la forme à tirets", async () => {
    expect(await codesFor("2530-01-412-7788")).toContain("AB-2530-0001");
    expect(await codesFor("2530014127788")).toContain("AB-2530-0001");
  });

  it("un NSN saisi avec des espaces retrouve la fiche stockée avec des tirets", async () => {
    // Saisie « 5945 00 768 7083 » : le contrat partagé fabrique la forme
    // groupée par tirets, qui doit rejoindre la fiche.
    expect(await codesFor("5945 00 768 7083")).toEqual(
      expect.arrayContaining(["AB-5945-0001", "AB-5945-0002"]),
    );
  });

  it("un NSN stocké avec des espaces ne se retrouve qu'avec sa forme littérale", async () => {
    // LIMITE CONSTATÉE (non corrigée, hors périmètre « recherche seulement » :
    // il faudrait écrire dans la table) : searchTerms ne fabrique que la forme
    // par tirets, jamais la forme par espaces. La saisie littérale passe ;
    // la forme à tirets ne rejoint pas « 3020 01 022 8276 ».
    expect(await codesFor("3020 01 022 8276")).toContain("AB-3020-0001");
    expect(await codesFor("3020-01-022-8276")).not.toContain("AB-3020-0001");
    expect(await codesFor("3020010228276")).not.toContain("AB-3020-0001");
  });

  it("une saisie de moins de 4 chiffres ne fabrique pas de forme groupée", async () => {
    // « 594 » reste un terme littéral : il trouve la fiche dont le code le
    // contient, sans être élargi aux formes groupées.
    expect(searchTerms("594")).toEqual(["594"]);
    const codes = await codesFor("594");
    expect(codes).toEqual(["AB-5945-0001", "AB-5945-0002"]);
  });
});

describe("#189 · référence partielle et casse", () => {
  it("une référence partielle retrouve la fiche, en respectant la casse ignorée", async () => {
    for (const term of ["M113-KIT", "m113-kit", "KIT-01", "stk-0006"]) {
      const codes = await codesFor(term);
      expect(codes, `terme ${JSON.stringify(term)}`).toContain("AB-M113-9999");
    }
  });

  it("une référence partielle sur le P/N commun retrouve les deux variantes", async () => {
    const codes = await codesFor("PN-AA-111");
    expect(codes).toEqual(expect.arrayContaining(["AB-5945-0001", "AB-5945-0002"]));
  });

  it("une désignation partielle est cherchée dans toutes les langues", async () => {
    expect(await codesFor("hydraulique")).toContain("AB-2530-0001");
    expect(await codesFor("HYDRAULIQUE")).toContain("AB-2530-0001");
  });

  it("les jokers SQL restent littéraux : % ne retourne pas tout le catalogue", async () => {
    expect(await codesFor("%")).toEqual([]);
    expect(await codesFor("_")).toEqual([]);
  });
});

describe("#189 · collisions de codes et rang", () => {
  it("une collision de NSN renvoie les deux fiches, la fiche exacte en tête", async () => {
    const result = await caller().products.globalSearch({ term: "5945-00-768-7083" });
    const codes = result.items.map((item) => item.code);
    expect(codes.slice(0, 2)).toEqual(["AB-5945-0001", "AB-5945-0002"]);
    expect(codes).not.toContain("AB-5945-0003");
  });

  it("un code exact remonte avant une fiche qui le contient seulement", async () => {
    // « AB-5945-0002 » est un code complet ; « AB-5945-0001 » le contient sans
    // être égal, et arrive par le P/N/NSN commun : l'exact doit passer devant.
    const result = await caller().products.globalSearch({ term: "AB-5945-0002" });
    expect(result.items[0]?.code).toBe("AB-5945-0002");
  });

  it("le total paginé compte la même population que la liste filtrée", async () => {
    const page = await caller().products.paged({ term: "5945-00-768-7083", pageSize: 10 });
    expect(page.total).toBe(page.items.length);
    expect(page.total).toBe(2);
  });
});

describe("#189 · résultat absent", () => {
  it("une recherche sans correspondance renvoie une liste vide, sans erreur", async () => {
    const result = await caller().products.globalSearch({ term: "0000-00-000-0000" });
    expect(result.items).toEqual([]);
    expect(result.includeInactive).toBe(false);
  });

  it("une référence absente de la fiche produit renvoie null", async () => {
    expect(await caller().products.detail({ code: "REF-INEXISTANTE" })).toBeNull();
  });
});

describe("#189 · ouverture de la fiche exacte", () => {
  it("le détail par code exact ouvre la fiche attendue", async () => {
    const result = await caller().products.detail({ code: "AB-2530-0001" });
    expect(result?.product.code).toBe("AB-2530-0001");
    expect(result?.product.nsn).toBe("2530014127788");
  });

  it("le détail par le NSN exact (tel qu'il est stocké) ouvre la fiche", async () => {
    const parNsn = await caller().products.detail({ code: "2530014127788" });
    expect(parNsn?.product.code).toBe("AB-2530-0001");
  });

  it("le détail par NSN à tirets ne résout pas un NSN stocké sans tirets (limite constatée)", async () => {
    // getProductByCode compare le code à la lettre : une fiche dont le NSN est
    // stocké « 2530014127788 » n'est pas retrouvée par « 2530-01-412-7788 ».
    // La recherche, elle, la retrouve : la fiche ouverte depuis le résultat
    // passe par le code stock, pas par cette saisie.
    // Constat documenté dans docs/recette-AB-189.md, non corrigé ici.
    expect(await codesFor("2530-01-412-7788")).toContain("AB-2530-0001");
    expect(await caller().products.detail({ code: "2530-01-412-7788" })).toBeNull();
  });

  it("le détail par code stock ouvre la fiche attendue", async () => {
    const result = await caller().products.detail({ code: "STK-0004" });
    expect(result?.product.code).toBe("AB-3020-0001");
  });

  it("le détail par NSN en collision renvoie une seule fiche active, pas la désactivée", async () => {
    const result = await caller().products.detail({ code: "5945-00-768-7083" });
    expect(result?.product.active).toBe(true);
    expect(["AB-5945-0001", "AB-5945-0002"]).toContain(result?.product.code);
    expect(result?.product.code).not.toBe("AB-5945-0003");
  });

  it("le détail par code stock d'une fiche désactivée renvoie null", async () => {
    expect(await caller().products.detail({ code: "STK-0005" })).toBeNull();
  });
});

describe("#189 · produits masqués et prix privés", () => {
  it("la recherche publique ne renvoie jamais une fiche désactivée", async () => {
    const result = await caller().products.globalSearch({ term: "5945-00-768-7083" });
    expect(result.items.every((item) => item.active !== false)).toBe(true);
    expect(result.items.map((item) => item.code)).not.toContain("AB-5945-0003");
  });

  it("un administrateur voit la fiche désactivée, marquée comme telle", async () => {
    const result = await caller(admin).products.globalSearch({ term: "5945-00-768-7083" });
    expect(result.includeInactive).toBe(true);
    const inactive = result.items.filter((item) => item.active === false).map((item) => item.code);
    expect(inactive).toEqual(["AB-5945-0003"]);
  });

  it("le catalogue paginé public exclut la fiche désactivée", async () => {
    const page = await caller().products.paged({ term: "filtre" });
    expect(page.items.map((item) => item.code)).not.toContain("AB-5945-0003");
  });

  it("seul le prix marqué public sort dans la recherche, jamais le prix privé", async () => {
    const result = await caller().products.globalSearch({ term: "5945-00-768-7083" });
    const premier = result.items.find((item) => item.code === "AB-5945-0001");
    expect(premier?.publicPrice).toEqual({
      amount: "1250.00",
      currency: "EUR",
      validFrom: "2026-01-01",
      validUntil: null,
      sampleAmount: "1450.00",
      minQty: 2,
    });
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("999.99");
    expect(serialized).not.toContain("888.88");
    expect(serialized).not.toContain("USD");
    // Une fiche sans prix public n'en expose aucun, ni l'ancien ni le privé.
    const seconde = result.items.find((item) => item.code === "AB-5945-0002");
    expect(seconde?.publicPrice).toBeNull();
  });

  it("un prix public expiré n'est pas exposé", async () => {
    const result = await caller().products.globalSearch({ term: "2530-01-412-7788" });
    const pompe = result.items.find((item) => item.code === "AB-2530-0001");
    expect(pompe?.publicPrice).toBeNull();
    expect(JSON.stringify(result)).not.toContain("777.77");
  });

  it("le détail public n'expose pas non plus le prix privé", async () => {
    const result = await caller().products.detail({ code: "AB-5945-0001" });
    const serialized = JSON.stringify(result);
    expect(serialized).toContain("1250.00");
    expect(serialized).not.toContain("999.99");
    expect(serialized).not.toContain("USD");
  });

  it("la recherche publique ne renvoie pas de champ de prix privé", async () => {
    const result = await caller().products.globalSearch({ term: "PN-AA-111" });
    for (const item of result.items) {
      expect(Object.keys(item)).not.toEqual(expect.arrayContaining(["prices", "privatePrice", "priceHistory"]));
    }
  });
});

describe("#189 · motifs échappés (contrat partagé)", () => {
  it("les motifs gardent jokers échappés et candidats NSN", () => {
    expect(containsPattern("5945-00-768-7083")).toBe("%5945-00-768-7083%");
    expect(prefixPattern("5945-00-768")).toBe("5945-00-768%");
    expect(searchTerms("5945 00 768 7083")).toEqual(["5945 00 768 7083", "5945007687083", "5945-00-768-7083"]);
  });
});
