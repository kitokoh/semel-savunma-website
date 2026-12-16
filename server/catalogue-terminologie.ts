/**
 * Terminologie du catalogue côté serveur : charge le lexique depuis la base et
 * l'expose aux procédures tRPC et à l'administration.
 *
 * Le moteur de traduction lui-même est dans `shared/catalogue-terminologie.ts`
 * (partagé avec le client) ; ce module ne fait que lire et mettre à jour les
 * trois tables de référence.
 */
import { db } from "./_core/db";
import { productPlatforms, productTermTranslations, productTermTypes } from "../drizzle/schema";
import { asc, eq, sql } from "drizzle-orm";
import type { PlatformEntry, TermEntry, TypeEntry } from "../shared/catalogue-terminologie";

export type CatalogueLexicon = {
  terms: Map<string, TermEntry>;
  platforms: PlatformEntry[];
  types: TypeEntry[];
  loadedAt: Date;
};

let cache: CatalogueLexicon | null = null;

/** Vide le cache : appelé après toute écriture du lexique depuis l'admin. */
export function invalidateCatalogueLexicon(): void {
  cache = null;
}

export async function loadCatalogueLexicon(): Promise<CatalogueLexicon> {
  if (cache) return cache;
  const [terms, platforms, types] = await Promise.all([
    db.select().from(productTermTranslations).orderBy(asc(productTermTranslations.source)),
    db.select().from(productPlatforms).orderBy(asc(productPlatforms.sortOrder), asc(productPlatforms.source)),
    db.select().from(productTermTypes).orderBy(asc(productTermTypes.sortOrder), asc(productTermTypes.code)),
  ]);
  const map = new Map<string, TermEntry>();
  for (const row of terms) {
    map.set(normalize(row.source), {
      source: row.source,
      sourceLang: row.sourceLang === "tr" ? "tr" : "en",
      typeCode: row.typeCode,
      nameTr: row.nameTr,
      nameFr: row.nameFr,
      nameEn: row.nameEn,
      nameAr: row.nameAr,
      nameRu: row.nameRu,
      nameUk: row.nameUk,
    });
  }
  cache = { terms: map, platforms, types, loadedAt: new Date() };
  return cache;
}

/** Même normalisation que le moteur partagé (casse, accents turcs, ponctuation). */
function normalize(raw: string): string {
  return raw
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .replace(/ı/g, "i")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.,;:!?()"'’`´]/g, " ")
    .replace(/[-_/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type TermInput = {
  source: string;
  sourceLang?: "en" | "tr";
  typeCode?: string | null;
  nameTr?: string | null;
  nameFr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
  notes?: string | null;
};

export async function upsertTerm(input: TermInput) {
  const source = input.source.trim();
  if (!source) throw new Error("Libellé source vide.");
  const [row] = await db
    .insert(productTermTranslations)
    .values({
      source,
      sourceLang: input.sourceLang ?? "en",
      typeCode: input.typeCode ?? null,
      nameTr: input.nameTr ?? null,
      nameFr: input.nameFr ?? null,
      nameEn: input.nameEn ?? null,
      nameAr: input.nameAr ?? null,
      nameRu: input.nameRu ?? null,
      nameUk: input.nameUk ?? null,
      notes: input.notes ?? null,
    })
    .onConflictDoUpdate({
      target: productTermTranslations.source,
      set: {
        sourceLang: input.sourceLang ?? "en",
        typeCode: input.typeCode ?? null,
        nameTr: input.nameTr ?? null,
        nameFr: input.nameFr ?? null,
        nameEn: input.nameEn ?? null,
        nameAr: input.nameAr ?? null,
        nameRu: input.nameRu ?? null,
        nameUk: input.nameUk ?? null,
        notes: input.notes ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();
  invalidateCatalogueLexicon();
  return row;
}

export async function deleteTerm(id: string) {
  await db.delete(productTermTranslations).where(eq(productTermTranslations.id, id));
  invalidateCatalogueLexicon();
}

export async function upsertPlatform(input: {
  source: string;
  nameTr: string;
  nameFr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
  sortOrder?: number;
}) {
  const source = input.source.trim();
  const [row] = await db
    .insert(productPlatforms)
    .values({
      source,
      nameTr: input.nameTr,
      nameFr: input.nameFr ?? null,
      nameEn: input.nameEn ?? null,
      nameAr: input.nameAr ?? null,
      nameRu: input.nameRu ?? null,
      nameUk: input.nameUk ?? null,
      sortOrder: input.sortOrder ?? 0,
    })
    .onConflictDoUpdate({
      target: productPlatforms.source,
      set: {
        nameTr: input.nameTr,
        nameFr: input.nameFr ?? null,
        nameEn: input.nameEn ?? null,
        nameAr: input.nameAr ?? null,
        nameRu: input.nameRu ?? null,
        nameUk: input.nameUk ?? null,
        sortOrder: input.sortOrder ?? 0,
        updatedAt: new Date(),
      },
    })
    .returning();
  invalidateCatalogueLexicon();
  return row;
}

export async function upsertType(input: {
  code: string;
  nameTr: string;
  nameFr?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameRu?: string | null;
  nameUk?: string | null;
  notes?: string | null;
  sortOrder?: number;
}) {
  const [row] = await db
    .insert(productTermTypes)
    .values({
      code: input.code.trim(),
      nameTr: input.nameTr,
      nameFr: input.nameFr ?? null,
      nameEn: input.nameEn ?? null,
      nameAr: input.nameAr ?? null,
      nameRu: input.nameRu ?? null,
      nameUk: input.nameUk ?? null,
      notes: input.notes ?? null,
      sortOrder: input.sortOrder ?? 0,
    })
    .onConflictDoUpdate({
      target: productTermTypes.code,
      set: {
        nameTr: input.nameTr,
        nameFr: input.nameFr ?? null,
        nameEn: input.nameEn ?? null,
        nameAr: input.nameAr ?? null,
        nameRu: input.nameRu ?? null,
        nameUk: input.nameUk ?? null,
        notes: input.notes ?? null,
        sortOrder: input.sortOrder ?? 0,
        updatedAt: new Date(),
      },
    })
    .returning();
  invalidateCatalogueLexicon();
  return row;
}

/**
 * Libellés du catalogue qui ne sont pas encore dans le lexique, avec le nombre
 * de fiches concernées : c'est la file de travail de l'administrateur.
 */
export async function missingTerms(limit = 100) {
  const lexicon = await loadCatalogueLexicon();
  const rows = await db.execute(sql`
    select name_tr as source, count(*)::int as cards
    from products
    group by name_tr
    order by count(*) desc, name_tr
  `);
  const list = (rows.rows ?? []) as unknown as { source: string; cards: number }[];
  const missing = list.filter((row) => !lexicon.terms.has(normalize(row.source)));
  const totalCards = missing.reduce((sum, row) => sum + row.cards, 0);
  return { missing: missing.slice(0, limit), remaining: missing.length, cards: totalCards };
}

/** Couverture du lexique : combien de fiches ont leur libellé référencé. */
export async function lexiconCoverage() {
  const lexicon = await loadCatalogueLexicon();
  const rows = await db.execute(sql`
    select name_tr as source, count(*)::int as cards from products group by name_tr
  `);
  const list = (rows.rows ?? []) as unknown as { source: string; cards: number }[];
  let coveredCards = 0;
  let coveredLabels = 0;
  let totalCards = 0;
  for (const row of list) {
    totalCards += row.cards;
    if (lexicon.terms.has(normalize(row.source))) {
      coveredCards += row.cards;
      coveredLabels++;
    }
  }
  return {
    labels: list.length,
    coveredLabels,
    totalCards,
    coveredCards,
    terms: lexicon.terms.size,
    platforms: lexicon.platforms.length,
    types: lexicon.types.length,
    loadedAt: lexicon.loadedAt.toISOString(),
  };
}
