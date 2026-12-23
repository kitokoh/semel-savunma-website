/**
 * Met à jour la terminologie du catalogue dans les colonnes de langue de la
 * table `products`, à partir du lexique validé (`drizzle/data/lexique-catalogue.ts`).
 *
 *   npx tsx scripts/localiser-catalogue.ts --rapport   # ce qui serait fait
 *   npx tsx scripts/localiser-catalogue.ts --apply     # écrit en base
 *
 * Règles :
 *   - le turc (`name_tr`) est la langue de référence et n'est jamais modifié ;
 *   - seuls les noms vides sont remplis automatiquement. Toute modification
 *     de nom existant exige une proposition approuvée identique ;
 *   - un libellé absent du lexique n'est jamais deviné : la fiche reste telle
 *     quelle et le rapport la compte ;
 *   - `spec_fr` vide reçoit une description factuelle construite uniquement
 *     avec les données de la fiche (famille, plateforme, référence), jamais
 *     une performance ni une norme inventée.
 */
import "../server/_core/load-env";
import { db } from "../server/_core/db";
import { products } from "../drizzle/schema";
import { and, eq, sql } from "drizzle-orm";
import { loadCatalogueLexicon } from "../server/catalogue-terminologie";
import { buildDescription, familyLabel, normalizeTerm, platformLabel } from "../shared/catalogue-terminologie";

import { readFileSync, writeFileSync } from "node:fs";
import { canApply, field, languages, propose, reviewKey, type Proposal } from "../shared/catalogue-review";

const option = (name:string) => process.argv.find(v => v.startsWith(name+"="))?.slice(name.length+1);
const approvedFile = option("--approved");
const report = option("--review");
const approvals = new Set<string>(approvedFile ? (JSON.parse(readFileSync(approvedFile,"utf8")) as Proposal[]).map(reviewKey) : []);
const pending: Proposal[] = [];
const apply = process.argv.includes("--apply");

type Row = {
  revision: string;
  name_uk: string | null;
  id: string;
  code: string;
  name_tr: string | null;
  name_fr: string | null;
  name_en: string | null;
  name_ar: string | null;
  name_ru: string | null;
  spec_fr: string | null;
  spec_tr: string | null;
  spec_en: string | null;
  spec_ar: string | null;
  spec_ru: string | null;
  platform: string | null;
  category: string | null;
  nsn: string | null;
  part_number: string | null;
  stock_code: string | null;
};

/** Une valeur recopiée du libellé source n'est pas une traduction. */
function isCopyOfSource(value: string | null, source: string): boolean {
  if (!value) return true;
  const v = value.trim();
  if (!v) return true;
  return normalizeTerm(v) === normalizeTerm(source);
}

async function main() {
  const lexicon = await loadCatalogueLexicon();
  const known = (source: string) => lexicon.terms.has(normalizeTerm(source));
  const result = await db.execute(sql`
    select xmin::text as revision, name_uk, id, code, name_tr, name_fr, name_en, name_ar, name_ru,
           spec_fr, spec_tr, spec_en, spec_ar, spec_ru,
           platform, category, nsn, part_number, stock_code
    from products where active
    order by id
  `);
  // Le pilote renvoie les colonnes en snake_case : on les ramène aux noms du schéma.
  const rows = ((result.rows ?? []) as unknown as Record<string, unknown>[]).map((r) => ({
    revision: String(r.revision),
    name_uk: (r.name_uk as string) ?? null,
    id: String(r.id),
    code: String(r.code ?? ""),
    name_tr: (r.name_tr as string) ?? null,
    name_fr: (r.name_fr as string) ?? null,
    name_en: (r.name_en as string) ?? null,
    name_ar: (r.name_ar as string) ?? null,
    name_ru: (r.name_ru as string) ?? null,
    spec_fr: (r.spec_fr as string) ?? null,
    spec_tr: (r.spec_tr as string) ?? null,
    spec_en: (r.spec_en as string) ?? null,
    spec_ar: (r.spec_ar as string) ?? null,
    spec_ru: (r.spec_ru as string) ?? null,
    platform: (r.platform as string) ?? null,
    category: (r.category as string) ?? null,
    nsn: (r.nsn as string) ?? null,
    part_number: (r.part_number as string) ?? null,
    stock_code: (r.stock_code as string) ?? null,
  }));

  const stats = {
    fiches: rows.length,
    nomsTraduits: 0,
    nomsNonCouverts: 0,
    descriptionsCreees: 0,
    plateformes: new Set<string>(),
    familles: new Set<string>(),
    libellesNonCouverts: new Map<string, number>(),
  };

  const updates: { revision:string; id: string; values: Partial<typeof products.$inferInsert> }[] = [];

  for (const row of rows) {
    const source = (row.name_tr ?? "").trim();
    if (!source) continue;
    const values: Partial<typeof products.$inferInsert> = {};

    for (const locale of languages) {
      const proposal = propose(row.code,locale,source,row[`name_${locale}`],lexicon.terms);
      if (!proposal) continue;
      if (!canApply(proposal,approvals)) {
        pending.push(proposal);
        continue;
      }
      values[field[locale]] = proposal.proposed;
      stats.nomsTraduits++;
    }

    if (!known(source)) {
      stats.nomsNonCouverts++;
      const key = source;
      stats.libellesNonCouverts.set(key, (stats.libellesNonCouverts.get(key) ?? 0) + 1);
    }

    // Description française : seulement si la fiche n'en a pas.
    const specFr = (row.spec_fr ?? "").trim();
    if (!specFr) {
      const nameFr = values.nameFr ?? (isCopyOfSource(row.name_fr, source) ? "" : (row.name_fr ?? "").trim());
      const family = familyLabel(row.category, "fr", lexicon.types);
      const platform = platformLabel(row.platform, "fr", lexicon.platforms);
      const reference = row.nsn
        ? `NSN ${row.nsn}`
        : row.part_number
          ? `P/N ${row.part_number}`
          : (row.stock_code ?? "") || row.code;
      if (nameFr || family || platform) {
        values.specFr = buildDescription({ name: nameFr || reference, family, platform, reference }, "fr");
        stats.descriptionsCreees++;
      }
    }

    if (row.platform) stats.plateformes.add(row.platform);
    if (row.category) stats.familles.add(row.category);
    if (Object.keys(values).length) updates.push({ revision:row.revision, id: row.id, values });
  }

  const top = [...stats.libellesNonCouverts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);

  console.log("─ Catalogue :", stats.fiches, "fiches actives");
  console.log("  noms traduits (fr/en/ar/ru/uk) :", stats.nomsTraduits);
  console.log("  fiches sans couverture      :", stats.nomsNonCouverts);
  console.log("  descriptions créées         :", stats.descriptionsCreees);
  console.log("  plateformes rencontrées     :", stats.plateformes.size);
  console.log("  familles rencontrées        :", stats.familles.size);
  console.log("  libellés hors lexique (top) :");
  for (const [label, count] of top) console.log(`    ${count}× ${label}`);

  console.log("  propositions à vérifier :",pending.length);
  if (report) writeFileSync(report,JSON.stringify(pending,null,2),{flag:"wx",mode:0o600});
  if (!apply) {
    console.log("\nRapport seul : relancer avec --apply pour écrire en base.");
    process.exit(0);
  }

  let written = 0;
  for (const update of updates) {
    const rows = await db.update(products).set(update.values).where(and(
      eq(products.id,update.id),eq(products.active,true),sql`xmin::text = ${update.revision}`
    )).returning({id:products.id});
    written += rows.length;
  }
  console.log("Fiches modifiées entre-temps, ignorées :", updates.length-written);
  console.log("\nFiches mises à jour :", written);
  process.exit(0);
}

main().catch((e) => {
  console.error("Échec :", e instanceof Error ? e.message : e);
  process.exit(1);
});
