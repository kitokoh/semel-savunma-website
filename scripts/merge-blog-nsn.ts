/**
 * Fusionne les deux articles NSN en un seul.
 *
 *   conserve : `nsn-nedir-nasil-okunur` — l'adresse d'origine, la plus ancienne
 *              et la plus susceptible d'avoir déjà été partagée. Elle reprend
 *              le contenu complet du nouvel article et garde la vue cumulée.
 *   retiré   : `nsn-nasil-okunur` — mis en brouillon (jamais supprimé), pour
 *              qu'il cesse d'apparaître et que son adresse réponde 404 sans
 *              perdre la ligne en base. Il reste récupérable depuis l'admin.
 *
 * Aucune suppression : si la fusion ne plaît pas, il suffit de republier.
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { blogPosts } from "../drizzle/schema";
import { eq } from "drizzle-orm";

const KEEP = "nsn-nedir-nasil-okunur";
const RETIRE = "nsn-nasil-okunur";

async function main() {
  const [keep] = await db.select().from(blogPosts).where(eq(blogPosts.slug, KEEP)).limit(1);
  const [retire] = await db.select().from(blogPosts).where(eq(blogPosts.slug, RETIRE)).limit(1);
  if (!keep || !retire) {
    console.error("Article introuvable — fusion annulée.", { keep: !!keep, retire: !!retire });
    process.exit(1);
  }

  // Le contenu long et les métadonnées les plus complètes vont sur l'adresse conservée.
  await db
    .update(blogPosts)
    .set({
      titleTr: retire.titleTr,
      titleFr: retire.titleFr,
      titleEn: retire.titleEn,
      titleAr: retire.titleAr,
      titleRu: retire.titleRu,
      titleUk: retire.titleUk,
      excerptTr: retire.excerptTr,
      excerptFr: retire.excerptFr,
      excerptEn: retire.excerptEn,
      excerptAr: retire.excerptAr,
      excerptRu: retire.excerptRu,
      excerptUk: retire.excerptUk,
      bodyTr: retire.bodyTr,
      bodyFr: retire.bodyFr,
      bodyEn: retire.bodyEn,
      bodyAr: retire.bodyAr,
      bodyRu: retire.bodyRu,
      bodyUk: retire.bodyUk,
      seoTitleTr: retire.seoTitleTr,
      seoTitleFr: retire.seoTitleFr,
      seoTitleEn: retire.seoTitleEn,
      seoTitleAr: retire.seoTitleAr,
      seoTitleRu: retire.seoTitleRu,
      seoTitleUk: retire.seoTitleUk,
      seoDescTr: retire.seoDescTr,
      seoDescFr: retire.seoDescFr,
      seoDescEn: retire.seoDescEn,
      seoDescAr: retire.seoDescAr,
      seoDescRu: retire.seoDescRu,
      seoDescUk: retire.seoDescUk,
      readingMinutes: retire.readingMinutes,
      tags: retire.tags,
      coverUrl: retire.coverUrl,
      // Les vues des deux adresses se cumulent : rien du trafic passé n'est perdu.
      views: (keep.views ?? 0) + (retire.views ?? 0),
      updatedAt: new Date(),
    })
    .where(eq(blogPosts.id, keep.id));

  // L'ancien doublon sort du blog, sans être supprimé.
  await db
    .update(blogPosts)
    .set({ status: "draft", featured: false, updatedAt: new Date() })
    .where(eq(blogPosts.id, retire.id));

  const [after] = await db.select().from(blogPosts).where(eq(blogPosts.slug, KEEP)).limit(1);
  const [draft] = await db.select().from(blogPosts).where(eq(blogPosts.slug, RETIRE)).limit(1);
  console.log("conservé :", after?.slug, "|", after?.status, "|", after?.views, "vues |", after?.readingMinutes, "min");
  console.log("retiré   :", draft?.slug, "|", draft?.status, "(récupérable dans l'admin)");
  process.exit(0);
}

main().catch((e) => {
  console.error("Échec :", e instanceof Error ? e.message : e);
  process.exit(1);
});
