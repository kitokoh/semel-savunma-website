// Génère la migration des traductions du catalogue depuis la table de travail
// `drizzle/data/product-translations.tsv`.
//
// Une ligne = `name_tr` + `@@@` + `name_en` + `@@@` + `name_ru`.
// « = » dans une colonne recopie le turc (cas des noms déjà en anglais ou des
// références NSN/P/N).
//
// Usage :
//   node scripts/build-product-translations.mjs          (régénère 0028 + journal)
//   node scripts/build-product-translations.mjs --report (affiche la couverture)
//
// Pour continuer la traduction : ajouter des lignes au TSV, relancer le
// script, puis `pnpm run db:migrate` pour conserver les saisies des opérateurs.
import { readFileSync, writeFileSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const TSV = `${ROOT}drizzle/data/product-translations.tsv`;
const SQL = `${ROOT}drizzle/migrations/0028_traductions_catalogue.sql`;
const JOURNAL = `${ROOT}drizzle/migrations/meta/_journal.json`;
const TAG = "0028_traductions_catalogue";

const rows = readFileSync(TSV, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((line) => line.split("@@@"))
  .filter((cells) => cells.length === 3)
  .map(([tr, en, ru]) => [tr.trim(), (en === "=" ? tr : en).trim(), (ru === "=" ? tr : ru).trim()]);

const quote = (value) => `'${value.replace(/'/g, "''")}'`;

if (!process.argv.includes("--report")) {
  const values = rows.map(([tr, en, ru]) => `  (${quote(tr)}, ${quote(en)}, ${quote(ru)})`);
  writeFileSync(
    SQL,
    `-- Traductions du catalogue (anglais, russe).
--
-- Les fiches importées du site d'origine n'ont qu'un nom turc, français et
-- arabe. Cette migration remplit \`name_en\` et \`name_ru\` pour les fiches dont
-- le nom turc figure dans la table de traduction ci-dessous. Elle ne touche
-- que les noms encore vides : une traduction saisie depuis Admin → Catalogue
-- n'est jamais écrasée, et la migration peut être rejouée sans effet.
--
-- Fichier généré par scripts/build-product-translations.mjs : modifier
-- drizzle/data/product-translations.tsv, pas ce fichier.

UPDATE "products" AS p
   SET "name_en" = v.en,
       "name_ru" = v.ru,
       "updated_at" = now()
  FROM (VALUES
${values.join(",\n")}
  ) AS v(tr, en, ru)
 WHERE btrim(p."name_tr") = v.tr
   AND coalesce(btrim(p."name_en"), '') = '';
`,
  );

  const journal = JSON.parse(readFileSync(JOURNAL, "utf8"));
  if (!journal.entries.some((entry) => entry.tag === TAG)) {
    journal.entries.push({ idx: journal.entries.length, version: "7", when: Date.now(), tag: TAG, breakpoints: true });
    writeFileSync(JOURNAL, JSON.stringify(journal, null, 2));
  }
  console.log(`0028_traductions_catalogue.sql : ${rows.length} traductions`);
}

// Couverture : combien de fiches ont encore un nom vide en anglais.
if (process.env.DATABASE_URL) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const { rows: [counts] } = await client.query(
    `select count(*)::int total,
            count(*) filter (where coalesce(btrim(name_en), '') = '')::int missing_en
       from products`,
  );
  await client.end();
  console.log(`catalogue : ${counts.total} fiches, ${counts.missing_en} sans nom anglais, ${rows.length} noms traduits dans le TSV`);
}
