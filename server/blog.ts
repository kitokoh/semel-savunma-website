// ── Blog : accès aux données + rendu du Markdown ────────────────────────────
// Un article vit dans UNE ligne `blog_posts`, une colonne par langue. Ce module
// ne fait que lire/écrire ; la mise en page est dans le client (liste, article)
// et le rendu serveur (SEO) réutilise `markdownToHtml` défini ici : la même
// conversion sert au navigateur et au HTML servi, donc aucun décalage.
import { and, asc, desc, eq, ne, or, sql } from "drizzle-orm";
import { db } from "./_core/db";
import { blogCategories, blogPosts } from "../drizzle/schema";

export const BLOG_LOCALES = ["tr", "fr", "en", "ar", "ru", "uk"] as const;
export type BlogLocale = (typeof BLOG_LOCALES)[number];

export type BlogPostRow = typeof blogPosts.$inferSelect;
export type BlogCategoryRow = typeof blogCategories.$inferSelect;

/** Suffixe de colonne d'une langue (`fr` → `Fr`, `uk` → `Uk`). */
const SUFFIX: Record<BlogLocale, "Tr" | "Fr" | "En" | "Ar" | "Ru" | "Uk"> = {
  tr: "Tr",
  fr: "Fr",
  en: "En",
  ar: "Ar",
  ru: "Ru",
  uk: "Uk",
};

/** Ordre de repli d'une langue vers une autre, quand une traduction manque. */
const FALLBACK: Record<BlogLocale, BlogLocale[]> = {
  tr: ["tr", "en", "fr"],
  fr: ["fr", "en", "tr"],
  en: ["en", "tr", "fr"],
  ar: ["ar", "en", "tr"],
  ru: ["ru", "en", "tr"],
  uk: ["uk", "ru", "en", "tr"],
};

function pick(row: BlogPostRow, base: "title" | "excerpt" | "body" | "seoTitle" | "seoDesc", locale: BlogLocale): string {
  for (const l of FALLBACK[locale]) {
    const value = (row as unknown as Record<string, unknown>)[`${base}${SUFFIX[l]}`];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

/** Champs d'un article pour une langue, avec repli documenté. */
export function localizePost(row: BlogPostRow, locale: BlogLocale, category?: BlogCategoryRow | null) {
  const title = pick(row, "title", locale);
  const body = pick(row, "body", locale);
  return {
    id: row.id,
    slug: row.slug,
    title,
    excerpt: pick(row, "excerpt", locale),
    body,
    seoTitle: pick(row, "seoTitle", locale) || title,
    seoDesc: pick(row, "seoDesc", locale) || pick(row, "excerpt", locale),
    /** La langue réellement servie : le client affiche « traduit du turc ». */
    servedLocale: (FALLBACK[locale].find((l) => {
      const v = (row as unknown as Record<string, unknown>)[`body${SUFFIX[l]}`];
      return typeof v === "string" && v.trim();
    }) ?? "tr") as BlogLocale,
    coverUrl: row.coverUrl,
    authorName: row.authorName,
    status: row.status,
    featured: row.featured,
    tags: row.tags ? row.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
    readingMinutes: row.readingMinutes || estimateReadingMinutes(body),
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
    views: row.views,
    category: category
      ? { slug: category.slug, name: localizeCategoryName(category, locale) }
      : null,
  };
}

export function localizeCategoryName(row: BlogCategoryRow, locale: BlogLocale): string {
  const map: Record<BlogLocale, string | null> = {
    tr: row.nameTr,
    fr: row.nameFr,
    en: row.nameEn,
    ar: row.nameAr,
    ru: row.nameRu,
    uk: row.nameUk,
  };
  for (const l of FALLBACK[locale]) {
    const v = map[l];
    if (typeof v === "string" && v.trim()) return v;
  }
  return row.nameFr;
}

/** Estimation du temps de lecture : ~200 mots/minute, plancher de 1 minute. */
export function estimateReadingMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/** Couverture de traduction : quelles langues ont un corps rédigé. */
export function localeCoverage(row: BlogPostRow): Record<BlogLocale, boolean> {
  const out = {} as Record<BlogLocale, boolean>;
  for (const l of BLOG_LOCALES) {
    const v = (row as unknown as Record<string, unknown>)[`body${SUFFIX[l]}`];
    out[l] = typeof v === "string" && v.trim().length > 0;
  }
  return out;
}

// ── Lectures ────────────────────────────────────────────────────────────────

export async function listCategories() {
  return db.select().from(blogCategories).orderBy(asc(blogCategories.sortOrder), asc(blogCategories.slug));
}

export async function listPublishedPosts(limit = 200) {
  return db
    .select()
    .from(blogPosts)
    .where(eq(blogPosts.status, "published"))
    .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.createdAt))
    .limit(limit);
}

export async function listAllPosts() {
  return db.select().from(blogPosts).orderBy(desc(blogPosts.updatedAt));
}

export async function getPostBySlug(slug: string) {
  const [row] = await db.select().from(blogPosts).where(eq(blogPosts.slug, slug)).limit(1);
  return row ?? null;
}

export async function getPostById(id: string) {
  const [row] = await db.select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1);
  return row ?? null;
}

/** Articles voisins d'un article publié (précédent / suivant par date). */
export async function neighboursOf(post: BlogPostRow) {
  const rows = await db
    .select({ slug: blogPosts.slug, titleTr: blogPosts.titleTr, titleEn: blogPosts.titleEn, titleFr: blogPosts.titleFr, publishedAt: blogPosts.publishedAt })
    .from(blogPosts)
    .where(and(eq(blogPosts.status, "published"), ne(blogPosts.id, post.id)))
    .orderBy(desc(blogPosts.publishedAt))
    .limit(50);
  const index = rows.findIndex((r) => r.slug === post.slug);
  // La liste est triée du plus récent au plus ancien : l'élément suivant dans
  // la liste est plus ANCIEN (article précédent), le précédent est plus récent.
  return {
    newer: index > 0 ? rows[index - 1] : null,
    older: index >= 0 && index < rows.length - 1 ? rows[index + 1] : null,
  };
}

export async function incrementViews(slug: string) {
  await db
    .update(blogPosts)
    .set({ views: sql`${blogPosts.views} + 1` })
    .where(and(eq(blogPosts.slug, slug), eq(blogPosts.status, "published")));
}

export async function blogStats() {
  const rows = await db.select().from(blogPosts);
  const published = rows.filter((r) => r.status === "published");
  const views = rows.reduce((sum, r) => sum + (r.views ?? 0), 0);
  // Une langue est « couverte » si elle a un corps rédigé sur l'article publié.
  const coverage = {} as Record<BlogLocale, number>;
  for (const l of BLOG_LOCALES) coverage[l] = published.filter((r) => localeCoverage(r)[l]).length;
  return { total: rows.length, published: published.length, drafts: rows.length - published.length, views, coverage };
}

// ── Écritures ───────────────────────────────────────────────────────────────

export type PostInput = {
  slug: string;
  categoryId?: string | null;
  coverUrl?: string | null;
  authorName?: string;
  status?: "draft" | "published";
  publishedAt?: string | null;
  featured?: boolean;
  tags?: string;
  titleTr: string;
  titleFr?: string | null;
  titleEn?: string | null;
  titleAr?: string | null;
  titleRu?: string | null;
  titleUk?: string | null;
  excerptTr?: string;
  excerptFr?: string | null;
  excerptEn?: string | null;
  excerptAr?: string | null;
  excerptRu?: string | null;
  excerptUk?: string | null;
  bodyTr?: string;
  bodyFr?: string | null;
  bodyEn?: string | null;
  bodyAr?: string | null;
  bodyRu?: string | null;
  bodyUk?: string | null;
  seoTitleTr?: string | null;
  seoTitleFr?: string | null;
  seoTitleEn?: string | null;
  seoTitleAr?: string | null;
  seoTitleRu?: string | null;
  seoTitleUk?: string | null;
  seoDescTr?: string | null;
  seoDescFr?: string | null;
  seoDescEn?: string | null;
  seoDescAr?: string | null;
  seoDescRu?: string | null;
  seoDescUk?: string | null;
};

/** Nettoie un slug : minuscules, tirets, sans accent ni caractère exotique. */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export async function createPost(input: PostInput, actor: { id: string }) {
  const reading = estimateReadingMinutes(input.bodyTr || input.bodyEn || input.bodyFr || "");
  const [row] = await db
    .insert(blogPosts)
    .values({
      ...input,
      slug: input.slug,
      status: input.status ?? "draft",
      publishedAt: input.status === "published" ? (input.publishedAt ? new Date(input.publishedAt) : new Date()) : null,
      readingMinutes: reading,
      createdBy: actor.id,
      updatedAt: new Date(),
    })
    .returning();
  return row;
}

export async function updatePost(id: string, input: Partial<PostInput>) {
  const current = await getPostById(id);
  if (!current) return null;
  const patch: Record<string, unknown> = { ...input, updatedAt: new Date() };
  if (input.publishedAt !== undefined) {
    patch.publishedAt = input.publishedAt ? new Date(input.publishedAt) : null;
  }
  // Publier un brouillon date l'article s'il ne l'était pas encore ; repasser
  // en brouillon retire la date pour qu'il ne figure plus dans le blog public.
  if (input.status === "published" && !current.publishedAt && !input.publishedAt) patch.publishedAt = new Date();
  if (input.status === "draft") patch.publishedAt = null;
  const body = (input.bodyTr ?? current.bodyTr) || (input.bodyEn ?? current.bodyEn) || "";
  patch.readingMinutes = estimateReadingMinutes(body);
  const [row] = await db.update(blogPosts).set(patch).where(eq(blogPosts.id, id)).returning();
  return row ?? null;
}

export async function deletePost(id: string) {
  const rows = await db.delete(blogPosts).where(eq(blogPosts.id, id)).returning({ id: blogPosts.id });
  return rows.length > 0;
}

export async function createCategory(input: { slug: string; nameFr: string; nameTr?: string | null; nameEn?: string | null; nameAr?: string | null; nameRu?: string | null; nameUk?: string | null; sortOrder?: number }) {
  const [row] = await db.insert(blogCategories).values({ ...input, slug: slugify(input.slug) }).returning();
  return row;
}

export async function deleteCategory(id: string) {
  const rows = await db.delete(blogCategories).where(eq(blogCategories.id, id)).returning({ id: blogCategories.id });
  return rows.length > 0;
}

/** Recherche plein texte simple (titre/résumé/corps) pour l'admin et la liste. */
export async function searchPosts(term: string) {
  const like = `%${term}%`;
  return db
    .select()
    .from(blogPosts)
    .where(
      or(
        sql`${blogPosts.titleTr} ILIKE ${like}`,
        sql`coalesce(${blogPosts.titleFr}, '') ILIKE ${like}`,
        sql`coalesce(${blogPosts.titleEn}, '') ILIKE ${like}`,
        sql`coalesce(${blogPosts.titleAr}, '') ILIKE ${like}`,
        sql`coalesce(${blogPosts.titleRu}, '') ILIKE ${like}`,
        sql`coalesce(${blogPosts.titleUk}, '') ILIKE ${like}`,
      ),
    )
    .orderBy(desc(blogPosts.updatedAt))
    .limit(50);
}

// ── Markdown restreint → HTML ───────────────────────────────────────────────
// Volontairement minimal et sans dépendance : titres ##/###, paragraphes,
// listes - ou 1., citations >, gras **, italique *, liens [t](url), code `x`.
// Tout le texte est échappé AVANT le formatage : aucune balise saisie par
// l'auteur ne peut s'exécuter, et un lien `javascript:` est refusé.

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inline(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, href: string) => {
    const safe = /^(https?:\/\/|\/|mailto:|tel:)/i.test(href) ? href : "#";
    const external = /^https?:\/\//i.test(safe);
    return `<a href="${safe}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  return out;
}

export function markdownToHtml(markdown: string): string {
  const lines = (markdown ?? "").replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let paragraph: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      html.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      html.push(`<${list.type}>${list.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${list.type}>`);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{2,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const quote = /^>\s?(.*)$/.exec(line);
    if (quote) {
      flushParagraph();
      flushList();
      html.push(`<blockquote>${inline(quote[1])}</blockquote>`);
      continue;
    }
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      flushParagraph();
      if (!list || list.type !== "ul") {
        flushList();
        list = { type: "ul", items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }
    const ordered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (ordered) {
      flushParagraph();
      if (!list || list.type !== "ol") {
        flushList();
        list = { type: "ol", items: [] };
      }
      list.items.push(ordered[1]);
      continue;
    }
    flushList();
    paragraph.push(line.trim());
  }
  flushParagraph();
  flushList();
  return html.join("\n");
}

/** Texte brut d'un Markdown (résumé, meta description, JSON-LD). */
export function markdownToText(markdown: string): string {
  return (markdown ?? "")
    .replace(/^#{2,4}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/^\d+[.)]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
