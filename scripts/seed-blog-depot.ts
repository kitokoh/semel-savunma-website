/**
 * Seed idempotent des articles de blog écrits dans le dépôt.
 *
 * ── Ce qu'il fait ──────────────────────────────────────────────────────────
 *
 * Il lit les douze articles de `scripts/blog-seed/` (quatre familles de trois
 * articles, plus l'article de lancement), et les écrit dans `blog_posts` avec
 * la date de publication du calendrier (`scripts/blog-seed/calendrier.ts`).
 *
 * ── Ce qu'il ne fait pas ───────────────────────────────────────────────────
 *
 * - Il **ne modifie jamais** un article déjà présent : ni son contenu, ni sa
 *   date. Un article retouché depuis Admin → Blog garde ses retouches.
 * - Il **ne supprime rien**.
 * - Il **ne publie pas d'avance** : un article dont la date est dans le futur
 *   est créé en `draft`, sans date de publication, et sera publié par le
 *   passage du jour où sa date arrive.
 * - Il **n'écrase pas** une date choisie à la main : si l'article existe déjà
 *   en brouillon sans date, on lui pose celle du calendrier.
 *
 * ── Usage ──────────────────────────────────────────────────────────────────
 *
 *   # ce qui serait fait, sans rien écrire (par défaut)
 *   npx tsx scripts/seed-blog-depot.ts
 *
 *   # écriture réelle
 *   npx tsx scripts/seed-blog-depot.ts --apply
 *
 *   # une base précise, sans toucher au .env
 *   DATABASE_URL='postgres://…' npx tsx scripts/seed-blog-depot.ts --apply
 *
 * Le script refuse de tourner sur une base où il manquerait une rubrique, ou
 * dont le calendrier ne couvre pas exactement les articles du dépôt.
 */
import "../server/_core/load-env";
import { eq } from "drizzle-orm";
import { db } from "../server/_core/db";
import { blogCategories, blogPosts } from "../drizzle/schema";
import { PROPOSED_CALENDAR, calendarCovers, publicationDate } from "./blog-seed/calendrier";
import catalogue from "./blog-seed/catalogue";
import equilibrage from "./blog-seed/equilibrage";
import kalite from "./blog-seed/kalite";
import launch, { SLUG as LAUNCH_SLUG } from "./blog-seed/launch";
import mevzuat from "./blog-seed/mevzuat";
import type { SeedArticle, SeedTranslations } from "./blog-seed/types";

const APPLY = process.argv.includes("--apply");

/** Les douze articles, quelle que soit la famille qui les porte. */
const ARTICLES: SeedArticle[] = [...catalogue, ...equilibrage, ...kalite, ...mevzuat];

/** L'article de lancement n'a pas de métadonnées à lui : il rejoint les autres. */
const LAUNCH: SeedArticle = {
  slug: LAUNCH_SLUG,
  category: "catalogue",
  cover: "/images/quality.jpg",
  tags: "blog, Semel Savunma",
  readingMinutes: 4,
  ...(launch as SeedTranslations),
};

const ALL: SeedArticle[] = [...ARTICLES, LAUNCH];

type Action = "créé" | "publié" | "inchangé" | "en attente";

async function main() {
  // ── 1. Contrôles avant toute écriture ────────────────────────────────────
  const slugs = ALL.map((a) => a.slug);
  const duplicates = slugs.filter((s, i) => slugs.indexOf(s) !== i);
  if (duplicates.length) {
    throw new Error(`Slug en double dans le dépôt : ${[...new Set(duplicates)].join(", ")}`);
  }
  const calendarGaps = calendarCovers(slugs);
  if (calendarGaps.length) {
    throw new Error(`Calendrier incohérent —\n  ${calendarGaps.join("\n  ")}`);
  }

  const cats = await db.select({ id: blogCategories.id, slug: blogCategories.slug }).from(blogCategories);
  const bySlug = new Map(cats.map((c) => [c.slug, c.id]));
  const missingCats = [...new Set(ALL.map((a) => a.category))].filter((c) => !bySlug.has(c));
  if (missingCats.length) {
    throw new Error(`Rubrique(s) absente(s) de cette base : ${missingCats.join(", ")}`);
  }

  console.log(
    `${ALL.length} articles dans le dépôt · ${cats.length} rubriques · mode ${APPLY ? "ÉCRITURE" : "simulation (ajoutez --apply)"}\n`,
  );

  // ── 2. État de la base ───────────────────────────────────────────────────
  const rows = await db
    .select({ slug: blogPosts.slug, status: blogPosts.status, publishedAt: blogPosts.publishedAt })
    .from(blogPosts);
  const existing = new Map(rows.map((r) => [r.slug, r]));

  const report: Array<{ slug: string; action: Action; date: string }> = [];
  const now = new Date();

  for (const article of ALL) {
    const day = PROPOSED_CALENDAR[article.slug];
    const date = publicationDate(article.slug, day, now);
    const current = existing.get(article.slug);

    // Déjà en ligne : on ne touche à rien, même si le calendrier dit autre chose.
    if (current && current.status === "published" && current.publishedAt) {
      report.push({
        slug: article.slug,
        action: "inchangé",
        date: current.publishedAt.toISOString().slice(0, 10),
      });
      continue;
    }

    // Date encore à venir : brouillon, sans date. Le passage du jour J publiera.
    if (!date) {
      report.push({ slug: article.slug, action: "en attente", date: day });
      if (APPLY && !current) {
        await insert(article, bySlug, null);
      }
      continue;
    }

    const iso = date.toISOString().slice(0, 10);
    if (!current) {
      report.push({ slug: article.slug, action: "créé", date: iso });
      if (APPLY) await insert(article, bySlug, date);
      continue;
    }

    // Brouillon sans date, date arrivée : on le publie.
    if (!current.publishedAt) {
      report.push({ slug: article.slug, action: "publié", date: iso });
      if (APPLY) {
        await db
          .update(blogPosts)
          .set({ status: "published", publishedAt: date, updatedAt: new Date() })
          .where(eq(blogPosts.slug, article.slug));
      }
      continue;
    }

    // Brouillon déjà daté : on laisse sa date.
    report.push({
      slug: article.slug,
      action: "inchangé",
      date: current.publishedAt.toISOString().slice(0, 10),
    });
  }

  // ── 3. Rapport ───────────────────────────────────────────────────────────
  const order: Action[] = ["créé", "publié", "en attente", "inchangé"];
  for (const action of order) {
    const list = report.filter((r) => r.action === action);
    if (!list.length) continue;
    console.log(`${action} (${list.length})`);
    for (const r of list) console.log(`  ${r.date}  ${r.slug}`);
    console.log();
  }

  const pending = report.filter((r) => r.action === "en attente").length;
  console.log(
    APPLY
      ? `Terminé : ${report.filter((r) => r.action === "créé").length} créé(s), ` +
          `${report.filter((r) => r.action === "publié").length} publié(s), ` +
          `${report.filter((r) => r.action === "inchangé").length} inchangé(s).`
      : `Simulation : rien n'a été écrit. Relancez avec --apply pour appliquer.`,
  );
  if (pending) {
    console.log(
      `${pending} article(s) daté(s) dans le futur : enregistrés en brouillon, ` +
        `ils se publieront au passage du jour prévu.`,
    );
  }
  process.exit(0);
}

async function insert(article: SeedArticle, bySlug: Map<string, string>, date: Date | null) {
  await db.insert(blogPosts).values({
    slug: article.slug,
    categoryId: bySlug.get(article.category) ?? null,
    coverUrl: article.cover,
    authorName: "Semel Savunma",
    status: date ? "published" : "draft",
    publishedAt: date,
    featured: false,
    readingMinutes: article.readingMinutes,
    tags: article.tags,
    titleTr: article.tr.title,
    titleFr: article.fr.title,
    titleEn: article.en.title,
    titleAr: article.ar.title,
    titleRu: article.ru.title,
    titleUk: article.uk.title,
    excerptTr: article.tr.excerpt,
    excerptFr: article.fr.excerpt,
    excerptEn: article.en.excerpt,
    excerptAr: article.ar.excerpt,
    excerptRu: article.ru.excerpt,
    excerptUk: article.uk.excerpt,
    bodyTr: article.tr.body,
    bodyFr: article.fr.body,
    bodyEn: article.en.body,
    bodyAr: article.ar.body,
    bodyRu: article.ru.body,
    bodyUk: article.uk.body,
    seoTitleTr: article.tr.title,
    seoTitleFr: article.fr.title,
    seoTitleEn: article.en.title,
    seoTitleAr: article.ar.title,
    seoTitleRu: article.ru.title,
    seoTitleUk: article.uk.title,
    seoDescTr: article.tr.excerpt,
    seoDescFr: article.fr.excerpt,
    seoDescEn: article.en.excerpt,
    seoDescAr: article.ar.excerpt,
    seoDescRu: article.ru.excerpt,
    seoDescUk: article.uk.excerpt,
  });
}

main().catch((e) => {
  console.error("Échec :", e instanceof Error ? e.message : e);
  process.exit(1);
});
