// ── Blog : routeur tRPC ─────────────────────────────────────────────────────
// Lecture publique (liste, article, rubriques) + administration complète
// (brouillons, publication, SEO par langue, rubriques). Toute écriture passe
// par server/blog.ts et vide le cache du sitemap : un article publié apparaît
// dans sitemap.xml sans redéploiement.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, adminProcedure } from "./_core/trpc";
import * as blog from "./blog";
import { invalidateSitemapCache } from "./seo";
import type { Locale } from "../client/src/i18n/dictionary";

const localeEnum = z.enum(blog.BLOG_LOCALES);

/** Un champ par langue, tous facultatifs : l'admin peut publier en TR seul. */
const perLocale = (schema: z.ZodType<string>) =>
  z.object({
    tr: schema.optional(),
    fr: schema.optional(),
    en: schema.optional(),
    ar: schema.optional(),
    ru: schema.optional(),
    uk: schema.optional(),
  });

const postInput = z.object({
  slug: z.string().min(1).max(90),
  categoryId: z.uuid().nullish(),
  coverUrl: z.string().max(500).nullish(),
  authorName: z.string().max(120).optional(),
  status: z.enum(["draft", "published"]).optional(),
  publishedAt: z.string().max(40).nullish(),
  featured: z.boolean().optional(),
  tags: z.string().max(300).optional(),
  title: perLocale(z.string().max(200)).refine((v) => Boolean(v.tr && v.tr.trim()), "Le titre turc est obligatoire."),
  excerpt: perLocale(z.string().max(600)).optional(),
  body: perLocale(z.string().max(60000)).optional(),
  seoTitle: perLocale(z.string().max(200)).optional(),
  seoDesc: perLocale(z.string().max(400)).optional(),
});

/** Aplatit { fr: "…", en: "…" } vers les colonnes `title_fr`, `title_en`… */
function flatten(input: z.infer<typeof postInput>) {
  const flat: blog.PostInput = {
    slug: blog.slugify(input.slug) || "article",
    categoryId: input.categoryId ?? null,
    coverUrl: input.coverUrl ?? null,
    authorName: input.authorName,
    status: input.status,
    publishedAt: input.publishedAt ?? null,
    featured: input.featured,
    tags: input.tags,
    titleTr: input.title.tr ?? "",
  };
  for (const l of blog.BLOG_LOCALES) {
    const suffix = l.charAt(0).toUpperCase() + l.slice(1);
    const assign = (base: string, value: string | undefined) => {
      if (value === undefined) return;
      (flat as unknown as Record<string, unknown>)[`${base}${suffix}`] = value;
    };
    assign("title", input.title[l]);
    assign("excerpt", input.excerpt?.[l]);
    assign("body", input.body?.[l]);
    assign("seoTitle", input.seoTitle?.[l]);
    assign("seoDesc", input.seoDesc?.[l]);
  }
  return flat;
}

const categoryInput = z.object({
  slug: z.string().min(1).max(60),
  name: perLocale(z.string().max(120)).refine((v) => Boolean(v.fr && v.fr.trim()), "Le nom français est obligatoire."),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

function localizedList(rows: blog.BlogPostRow[], locale: Locale, categories: blog.BlogCategoryRow[]) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return rows.map((r) => blog.localizePost(r, locale, r.categoryId ? byId.get(r.categoryId) : null));
}

export const blogRouter = router({
  // ── Public ────────────────────────────────────────────────────────────────
  list: publicProcedure
    .input(
      z
        .object({
          locale: localeEnum.default("tr"),
          category: z.string().max(60).optional(),
          tag: z.string().max(60).optional(),
          search: z.string().max(80).optional(),
          limit: z.number().int().min(1).max(100).optional(),
        })
        .optional(),
    )
    .query(async ({ input }) => {
      const locale = input?.locale ?? "tr";
      const [posts, categories] = await Promise.all([blog.listPublishedPosts(input?.limit ?? 100), blog.listCategories()]);
      const catBySlug = new Map(categories.map((c) => [c.slug, c.id]));
      let rows = posts;
      if (input?.category) {
        const id = catBySlug.get(input.category);
        rows = id ? rows.filter((r) => r.categoryId === id) : [];
      }
      if (input?.tag) rows = rows.filter((r) => r.tags.toLowerCase().includes(input.tag!.toLowerCase()));
      if (input?.search) {
        const term = input.search.toLowerCase();
        rows = rows.filter((r) => {
          const l = blog.localizePost(r, locale);
          return `${l.title} ${l.excerpt} ${l.tags.join(" ")}`.toLowerCase().includes(term);
        });
      }
      return {
        posts: localizedList(rows, locale, categories),
        categories: categories.map((c) => ({
          slug: c.slug,
          name: blog.localizeCategoryName(c, locale),
          count: posts.filter((p) => p.categoryId === c.id).length,
        })),
      };
    }),

  bySlug: publicProcedure.input(z.object({ slug: z.string().min(1).max(120), locale: localeEnum.default("tr") })).query(async ({ input }) => {
    const row = await blog.getPostBySlug(input.slug);
    if (!row || row.status !== "published") return null;
    const categories = await blog.listCategories();
    const category = row.categoryId ? categories.find((c) => c.id === row.categoryId) ?? null : null;
    const [neighbours, related] = await Promise.all([
      blog.neighboursOf(row),
      blog.listPublishedPosts(6),
    ]);
    const localizeNeighbour = (n: (typeof neighbours)["newer"]) =>
      n ? { slug: n.slug, title: n.titleTr || n.titleEn || n.titleFr || n.slug } : null;
    return {
      post: blog.localizePost(row, input.locale, category),
      html: blog.markdownToHtml(blog.localizePost(row, input.locale).body),
      newer: localizeNeighbour(neighbours.newer),
      older: localizeNeighbour(neighbours.older),
      related: localizedList(
        related.filter((r) => r.id !== row.id).slice(0, 3),
        input.locale,
        categories,
      ),
    };
  }),

  /** Compteur de vues : un appel par affichage, sans bloquer le rendu. */
  view: publicProcedure.input(z.object({ slug: z.string().min(1).max(120) })).mutation(async ({ input }) => {
    try {
      await blog.incrementViews(input.slug);
    } catch {
      // Un compteur de vues ne doit jamais faire échouer l'affichage.
    }
    return { ok: true };
  }),

  // ── Administration ────────────────────────────────────────────────────────
  adminList: adminProcedure.query(async () => {
    const [posts, categories] = await Promise.all([blog.listAllPosts(), blog.listCategories()]);
    return {
      posts: posts.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.titleTr || p.titleFr || p.titleEn || p.slug,
        status: p.status,
        featured: p.featured,
        coverUrl: p.coverUrl,
        categoryId: p.categoryId,
        tags: p.tags,
        views: p.views,
        readingMinutes: p.readingMinutes,
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
        updatedAt: p.updatedAt.toISOString(),
        coverage: blog.localeCoverage(p),
      })),
      categories,
      stats: await blog.blogStats(),
    };
  }),

  adminGet: adminProcedure.input(z.object({ id: z.uuid() })).query(async ({ input }) => {
    const row = await blog.getPostById(input.id);
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Article introuvable." });
    return row;
  }),

  create: adminProcedure.input(postInput).mutation(async ({ ctx, input }) => {
    try {
      const row = await blog.createPost(flatten(input), { id: ctx.user.id });
      invalidateSitemapCache();
      return row;
    } catch (e) {
      if (e instanceof Error && /unique|duplicate/i.test(e.message)) {
        throw new TRPCError({ code: "CONFLICT", message: "Ce slug d’article existe déjà." });
      }
      throw e;
    }
  }),

  update: adminProcedure.input(z.object({ id: z.uuid(), patch: postInput.partial() })).mutation(async ({ input }) => {
    const patch = input.patch;
    // Les champs par langue sont aplatis colonne par colonne ; seules les
    // langues réellement envoyées sont écrites, les autres restent intactes.
    const flat: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      if (["title", "excerpt", "body", "seoTitle", "seoDesc"].includes(k)) continue;
      flat[k === "slug" ? "slug" : k] = k === "slug" ? blog.slugify(String(v)) : v;
    }
    for (const base of ["title", "excerpt", "body", "seoTitle", "seoDesc"] as const) {
      const group = patch[base];
      if (!group) continue;
      for (const l of blog.BLOG_LOCALES) {
        const value = group[l];
        if (value === undefined) continue;
        flat[`${base}${l.charAt(0).toUpperCase()}${l.slice(1)}`] = value;
      }
    }
    const row = await blog.updatePost(input.id, flat as blog.PostInput);
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Article introuvable." });
    invalidateSitemapCache();
    return row;
  }),

  remove: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ input }) => {
    const ok = await blog.deletePost(input.id);
    if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "Article introuvable." });
    invalidateSitemapCache();
    return { ok };
  }),

  /** Publication / dépublication en un clic depuis la liste. */
  setStatus: adminProcedure
    .input(z.object({ id: z.uuid(), status: z.enum(["draft", "published"]) }))
    .mutation(async ({ input }) => {
      const row = await blog.updatePost(input.id, { status: input.status });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Article introuvable." });
      invalidateSitemapCache();
      return row;
    }),

  setFeatured: adminProcedure
    .input(z.object({ id: z.uuid(), featured: z.boolean() }))
    .mutation(async ({ input }) => {
      const row = await blog.updatePost(input.id, { featured: input.featured });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Article introuvable." });
      return row;
    }),

  createCategory: adminProcedure.input(categoryInput).mutation(async ({ input }) => {
    try {
      const row = await blog.createCategory({
        slug: input.slug,
        nameFr: input.name.fr ?? "",
        nameTr: input.name.tr ?? null,
        nameEn: input.name.en ?? null,
        nameAr: input.name.ar ?? null,
        nameRu: input.name.ru ?? null,
        nameUk: input.name.uk ?? null,
        sortOrder: input.sortOrder ?? 100,
      });
      invalidateSitemapCache();
      return row;
    } catch (e) {
      if (e instanceof Error && /unique|duplicate/i.test(e.message)) {
        throw new TRPCError({ code: "CONFLICT", message: "Cette rubrique existe déjà." });
      }
      throw e;
    }
  }),

  deleteCategory: adminProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ input }) => {
    const ok = await blog.deleteCategory(input.id);
    if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "Rubrique introuvable." });
    invalidateSitemapCache();
    return { ok };
  }),

  /** Aperçu Markdown → HTML, identique au rendu public. */
  preview: adminProcedure.input(z.object({ markdown: z.string().max(60000) })).query(({ input }) => ({
    html: blog.markdownToHtml(input.markdown),
  })),
});
