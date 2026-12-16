/**
 * Charge la terminologie du catalogue en base à partir du fichier versionné
 * `drizzle/data/lexique-catalogue.ts`.
 *
 *   npx tsx scripts/seed-catalogue-terminologie.ts
 *   npx tsx scripts/seed-catalogue-terminologie.ts --rapport
 *
 * Idempotent : relancer le script met à jour les lignes existantes sans en
 * créer de nouvelles. Les traductions saisies depuis l'administration ne sont
 * écrasées que si la valeur du fichier est renseignée.
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { productPlatforms, productTermTranslations, productTermTypes } from "../drizzle/schema";
import { FAMILLES, LIBELLES, PLATEFORMES, VOCABULAIRE } from "../drizzle/data/lexique-catalogue";
import { sql } from "drizzle-orm";

const reportOnly = process.argv.includes("--rapport");

async function main() {
  // Vocabulaire de base et libellés complets vivent dans la même table : le
  // moteur de traduction les interroge de la même façon.
  const terms = [...Object.entries(VOCABULAIRE), ...Object.entries(LIBELLES)];
  const platforms = Object.entries(PLATEFORMES);
  const families = Object.entries(FAMILLES);

  if (reportOnly) {
    const [row] = (await db.execute(sql`
      select (select count(*) from product_term_translations)::int terms,
             (select count(*) from product_platforms)::int platforms,
             (select count(*) from product_term_types)::int types
    `)).rows as unknown as { terms: number; platforms: number; types: number }[];
    console.log("fichier :", terms.length, "libellés,", platforms.length, "plateformes,", families.length, "familles");
    console.log("en base :", row.terms, "libellés,", row.platforms, "plateformes,", row.types, "familles");
    process.exit(0);
  }

  // Familles
  for (const [index, [code, names]] of families.entries()) {
    await db
      .insert(productTermTypes)
      .values({
        code,
        nameTr: names.tr,
        nameFr: names.fr,
        nameEn: names.en,
        nameAr: names.ar,
        nameRu: names.ru,
        nameUk: names.uk,
        sortOrder: (index + 1) * 10,
      })
      .onConflictDoUpdate({
        target: productTermTypes.code,
        set: { nameTr: names.tr, nameFr: names.fr, nameEn: names.en, nameAr: names.ar, nameRu: names.ru, nameUk: names.uk, updatedAt: new Date() },
      });
  }

  // Plateformes
  for (const [index, [source, names]] of platforms.entries()) {
    await db
      .insert(productPlatforms)
      .values({
        source,
        nameTr: names.tr,
        nameFr: names.fr,
        nameEn: names.en,
        nameAr: names.ar,
        nameRu: names.ru,
        nameUk: names.uk,
        sortOrder: (index + 1) * 10,
      })
      .onConflictDoUpdate({
        target: productPlatforms.source,
        set: { nameTr: names.tr, nameFr: names.fr, nameEn: names.en, nameAr: names.ar, nameRu: names.ru, nameUk: names.uk, updatedAt: new Date() },
      });
  }

  // Libellés
  let inserted = 0;
  for (const [source, value] of terms) {
    const existing = await db
      .select({ id: productTermTranslations.id })
      .from(productTermTranslations)
      .where(sql`lower(${productTermTranslations.source}) = lower(${source})`)
      .limit(1);
    if (!existing.length) inserted++;
    await db
      .insert(productTermTranslations)
      .values({
        source,
        sourceLang: /[çğıöşü]/i.test(source) ? "tr" : "en",
        typeCode: (value as { type?: string }).type ?? null,
        nameFr: value.fr,
        nameAr: value.ar,
        nameRu: value.ru,
      })
      .onConflictDoUpdate({
        target: productTermTranslations.source,
        set: { nameFr: value.fr, nameAr: value.ar, nameRu: value.ru, typeCode: (value as { type?: string }).type ?? null, updatedAt: new Date() },
      });
  }

  console.log(`familles ${families.length} · plateformes ${platforms.length} · libellés ${terms.length} (${inserted} nouveaux)`);
  process.exit(0);
}

main().catch((e) => {
  console.error("Échec :", e instanceof Error ? e.message : e);
  process.exit(1);
});
