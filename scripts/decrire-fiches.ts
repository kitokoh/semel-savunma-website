/**
 * Complète les descriptions factuelles des fiches dans les langues qui n'en
 * ont pas (`spec_en`, `spec_ar`, `spec_ru`, `spec_uk`).
 *
 * Les 1 930 fiches importées depuis kkairis n'ont qu'une `spec_fr` : la colonne
 * anglaise, arabe, russe et ukrainienne est vide, alors que le reste du
 * catalogue (3 564 fiches) les a toutes.
 *
 * La description est construite par `buildDescription` — le même générateur que
 * `spec_fr` — à partir des seules données de la fiche : son nom dans la langue,
 * sa famille, sa plateforme et sa référence (NSN, à défaut P/N, à défaut code).
 * Aucune performance, aucune norme, aucune durée de vie n'est affirmée.
 *
 * Sont aussi reprises les descriptions réduites à la seule référence
 * (« P/N 11608338 », « NSN 5945-00-079-8667 ») : elles ne portent ni famille,
 * ni plateforme, ni phrase utile pour un moteur de recherche. La valeur
 * remplacée est conservée dans le rapport, jamais perdue de vue.
 *
 * Rien n'est écrasé : seules les colonnes vides ou réduites à la référence
 * sont remplies.
 *
 *   npx tsx scripts/decrire-fiches.ts --rapport   # ce qui serait fait
 *   npx tsx scripts/decrire-fiches.ts --apply     # écrit en base
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { products } from "../drizzle/schema";
import { and, eq, sql } from "drizzle-orm";
import { loadCatalogueLexicon } from "../server/catalogue-terminologie";
import { buildDescription, familyLabel, isReferenceOnly, platformLabel, type CatLocale } from "../shared/catalogue-terminologie";

const apply = process.argv.includes("--apply");
/** Les six langues publiées : une description vide ou réduite à la référence
 *  est reprise dans chacune, y compris `fr` et `tr`. */
const LOCALES: CatLocale[] = ["tr", "fr", "en", "ar", "ru", "uk"];
const COLUMN: Record<string, string> = {
  tr: "spec_tr",
  fr: "spec_fr",
  en: "spec_en",
  ar: "spec_ar",
  ru: "spec_ru",
  uk: "spec_uk",
};
const NAME_COLUMN: Record<string, string> = {
  tr: "name_tr",
  fr: "name_fr",
  en: "name_en",
  ar: "name_ar",
  ru: "name_ru",
  uk: "name_uk",
};

type Row = {
  id: string;
  revision: string;
  code: string;
  name_tr: string | null;
  name_fr: string | null;
  name_en: string | null;
  name_ar: string | null;
  name_ru: string | null;
  name_uk: string | null;
  spec_tr: string | null;
  spec_fr: string | null;
  spec_en: string | null;
  spec_ar: string | null;
  spec_ru: string | null;
  spec_uk: string | null;
  platform: string | null;
  category: string | null;
  nsn: string | null;
  part_number: string | null;
  stock_code: string | null;
};

async function main() {
  const lexicon = await loadCatalogueLexicon();
  const result = await db.execute(sql`
    select id, xmin::text as revision, code, name_tr, name_fr, name_en, name_ar, name_ru, name_uk,
           spec_tr, spec_fr, spec_en, spec_ar, spec_ru, spec_uk,
           platform, category, nsn, part_number, stock_code
    from products
    where active = true
      and (spec_tr is null or spec_tr = ''
        or spec_fr is null or spec_fr = ''
        or spec_en is null or spec_en = ''
        or spec_ar is null or spec_ar = ''
        or spec_ru is null or spec_ru = ''
        or spec_uk is null or spec_uk = ''
        or spec_tr ~* '^(P/N|NSN)[[:space:]]+[A-Za-z0-9./, -]+$'
        or spec_fr ~* '^(P/N|NSN)[[:space:]]+[A-Za-z0-9./, -]+$'
        or spec_en ~* '^(P/N|NSN)[[:space:]]+[A-Za-z0-9./, -]+$'
        or spec_ar ~* '^(P/N|NSN)[[:space:]]+[A-Za-z0-9./, -]+$'
        or spec_ru ~* '^(P/N|NSN)[[:space:]]+[A-Za-z0-9./, -]+$'
        or spec_uk ~* '^(P/N|NSN)[[:space:]]+[A-Za-z0-9./, -]+$')
    order by code
  `);
  // Le pilote renvoie les colonnes en snake_case : on les ramène aux noms du schéma.
  const rows = ((result.rows ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    revision: String(r.revision),
    code: String(r.code ?? ""),
    name_tr: (r.name_tr as string) ?? null,
    name_fr: (r.name_fr as string) ?? null,
    name_en: (r.name_en as string) ?? null,
    name_ar: (r.name_ar as string) ?? null,
    name_ru: (r.name_ru as string) ?? null,
    name_uk: (r.name_uk as string) ?? null,
    spec_tr: (r.spec_tr as string) ?? null,
    spec_fr: (r.spec_fr as string) ?? null,
    spec_en: (r.spec_en as string) ?? null,
    spec_ar: (r.spec_ar as string) ?? null,
    spec_ru: (r.spec_ru as string) ?? null,
    spec_uk: (r.spec_uk as string) ?? null,
    platform: (r.platform as string) ?? null,
    category: (r.category as string) ?? null,
    nsn: (r.nsn as string) ?? null,
    part_number: (r.part_number as string) ?? null,
    stock_code: (r.stock_code as string) ?? null,
  })) as Row[];

  let fiches = 0;
  const updates: { id: string; revision: string; values: Record<string, string> }[] = [];

  for (const row of rows) {
    const values: Record<string, string> = {};
    for (const locale of LOCALES) {
      const column = COLUMN[locale] as keyof Row;
      const current = (row[column] ?? "") as string;
      if (current.trim() && !isReferenceOnly(current)) continue;
      const name = ((row[NAME_COLUMN[locale] as keyof Row] ?? "") as string).trim()
        || ((row.name_tr ?? "") as string).trim()
        || row.code;
      const family = familyLabel(row.category, locale, lexicon.types);
      const platform = platformLabel(row.platform, locale, lexicon.platforms);
      const reference = row.nsn
        ? `NSN ${row.nsn}`
        : row.part_number
          ? `P/N ${row.part_number}`
          : (row.stock_code ?? "") || row.code;
      values[`spec${locale.charAt(0).toUpperCase()}${locale.slice(1)}`] =
        buildDescription({ name, family, platform, reference }, locale);
    }
    if (Object.keys(values).length) {
      updates.push({ id: row.id, revision: row.revision, values });
      fiches++;
    }
  }

  console.log("─ Fiches à description incomplète ou réduite à la référence :", rows.length);
  console.log("  fiches à compléter :", fiches);
  for (const locale of LOCALES) { const k = `spec${locale.charAt(0).toUpperCase()}${locale.slice(1)}`; console.log(`  ${k} :`, updates.filter((u) => u.values[k]).length); }

  if (!apply) {
    console.log("\nRapport seul : relancer avec --apply pour écrire en base.");
    process.exit(0);
  }

  let written = 0;
  for (const update of updates) {
    // xmin identifie la version lue pendant ce traitement. Une modification
    // concurrente, même sans mise à jour de updated_at, préserve la fiche entière.
    const changed = await db.update(products).set(update.values).where(and(
      eq(products.id, update.id),
      sql`xmin::text = ${update.revision}`,
    )).returning({ id: products.id });
    written += changed.length;
  }
  console.log("\nFiches mises à jour :", written);
  console.log("Fiches modifiées entre-temps, ignorées :", updates.length - written);
  process.exit(0);
}

main().catch(() => {
  console.error("Échec de la génération des descriptions. Vérifiez la connexion et relancez le rapport.");
  process.exit(1);
});
