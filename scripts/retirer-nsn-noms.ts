/**
 * Rapport par défaut, sans écriture. Chaque proposition concerne une langue.
 * Relire le nom avant de choisir une fiche et une langue.
 *   npx tsx scripts/retirer-nsn-noms.ts --rapport
 *   npx tsx scripts/retirer-nsn-noms.ts --apply --code=REFERENCE --lang=fr --revision=123
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { products } from "../drizzle/schema";
import { and, eq, sql } from "drizzle-orm";
import { stripNsn } from "../shared/catalogue-nsn-name";

const field = { tr: "nameTr", fr: "nameFr", en: "nameEn", ar: "nameAr", ru: "nameRu", uk: "nameUk" } as const;
const locales = Object.keys(field) as (keyof typeof field)[];

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const option = (prefix: string) => args.find(s => s.startsWith(prefix))?.slice(prefix.length);
  const code = option("--code=");
  const language = option("--lang=");
  const revision = option("--revision=");
  if (apply ? args.length !== 4 || !code || !locales.some(l => l === language) || !revision?.match(/^\d+$/)
    : args.some(a => a !== "--rapport")) {
    throw Error("Invalid arguments");
  }

  const rows = await db.select({
    id: products.id, code: products.code, nsn: products.nsn, revision: sql<string>`xmin::text`,
    nameFr: products.nameFr, nameTr: products.nameTr, nameEn: products.nameEn,
    nameAr: products.nameAr, nameRu: products.nameRu, nameUk: products.nameUk,
  }).from(products).where(and(eq(products.active, true), code ? eq(products.code, code) : undefined)).orderBy(products.code);
  if (apply && rows.length !== 1) throw Error("Missing or ambiguous product");
  for (const row of rows) {
    for (const locale of locales) {
      if (language && language !== locale) continue;
      const key = field[locale];
      const original = row[key];
      if (!original) continue;
      const proposed = stripNsn(original, row.nsn);
      if (!proposed) continue;
      const preview = { code: row.code, locale, revision: row.revision, original, proposed };
      if (!apply) {
        console.log(JSON.stringify(preview));
        continue;
      }
      if (row.revision !== revision) throw Error("Stale revision");
      const updated = await db.update(products).set({ [key]: proposed }).where(and(
        eq(products.id, row.id), eq(products.active, true), eq(products[key], original),
        sql`xmin::text = ${revision}`,
      )).returning({ id: products.id });
      if (updated.length !== 1) throw Error("Changed since preview");
      console.log(JSON.stringify(preview));
      return;
    }
  }
  if (apply) throw Error("No matching proposal");
}

main().then(() => process.exit(0)).catch(() => {
  console.error("Opération interrompue. Vérifiez le rapport, le code, la langue et la révision de la fiche.");
  process.exit(1);
});
