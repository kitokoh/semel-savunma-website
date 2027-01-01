// Rollback compatibility gate (issue #78).
//
// A release must be able to roll back to the previous release without losing
// data. Migrations added since the previous release tag must therefore follow
// the expand/contract rule: additive only. Destructive statements are refused
// unless the migration carries an explicit, reviewed exception marker.
//
// Usage:
//   node scripts/check-rollback-compat.mjs [--base <git-ref>] [--json]
//
// Without --base, the previous release tag (vYYYY.MM.DD-N) is resolved from
// git tags. The check is read-only and never touches a database.
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { checkMigrationOrder } from "./migration-order.mjs";

const MIGRATIONS_DIR = "drizzle/migrations";
const JOURNAL = `${MIGRATIONS_DIR}/meta/_journal.json`;
// An explicit exception is either the dedicated marker or the repository's
// existing DATA-SAFETY-REVIEWED annotation when it documents the rollback.
const EXCEPTION = /^\s*--\s*(?:ROLLBACK-COMPATIBLE-EXCEPTION:\s*\S.+|DATA-SAFETY-REVIEWED:\s*.*retour\s+arri[eè]re.*)$/im;

// Statements that break a rollback to the previous release: they remove or
// rewrite data or shape that the previous code still reads.
const DESTRUCTIVE = [
  { name: "DROP TABLE", pattern: /\bDROP\s+TABLE\b/i },
  { name: "DROP COLUMN", pattern: /\bDROP\s+COLUMN\b/i },
  { name: "DROP TYPE", pattern: /\bDROP\s+TYPE\b/i },
  { name: "RENAME", pattern: /\bRENAME\s+(?:TO|COLUMN)\b/i },
  { name: "ALTER TYPE", pattern: /\bALTER\s+COLUMN\s+[\w."`]+\s+(?:SET\s+DATA\s+)?TYPE\b/i },
  { name: "TRUNCATE", pattern: /\bTRUNCATE\s+(?:TABLE\s+)?/i },
  { name: "DELETE FROM", pattern: /\bDELETE\s+FROM\b/i },
  { name: "UPDATE SET", pattern: /\bUPDATE\s+[\w."`]+[\s\S]*?\bSET\b/i },
  { name: "ON CONFLICT DO UPDATE", pattern: /\bON\s+CONFLICT[\s\S]*?\bDO\s+UPDATE\b/i },
];

// A default cannot repair existing nulls or protect an old writer that sends
// explicit NULL. Require a reviewed exception even if DEFAULT occurs nearby.
const SET_NOT_NULL = /\bALTER\s+(?:COLUMN\s+)?[\w."`]+\s+SET\s+NOT\s+NULL\b/i;

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", timeout: 15000 }).trim();
}

export function previousReleaseTag() {
  const tags = git(["tag", "--list", "v*", "--sort=-creatordate"])
    .split(/\r?\n/)
    .filter((tag) => /^v\d{4}\.\d{2}\.\d{2}-[1-9]\d*$/.test(tag));
  return tags[0] ?? null;
}

export function addedMigrations(base) {
  const revision = git(["rev-parse", "--verify", "--end-of-options", `${base}^{commit}`]);
  const output = git(["diff", "--no-renames", "--name-status", `${revision}...HEAD`, "--", MIGRATIONS_DIR]);
  const added = [];
  const problems = [];
  for (const line of output.split(/\r?\n/).filter(Boolean)) {
    const [status, file] = line.split("\t");
    if (!file || !file.endsWith(".sql")) continue;
    if (status === "A") added.push(file);
    else {
      problems.push(`${file} : migration historique modifiée, supprimée ou renommée (${status}).`);
    }
  }
  return { added, problems };
}

export function inspectSql(file, sql) {
  const findings = [];
  if (EXCEPTION.test(sql)) return findings;
  for (const rule of DESTRUCTIVE) {
    if (rule.pattern.test(sql)) findings.push(`${file} : ${rule.name} incompatible avec un retour arrière.`);
  }
  if (SET_NOT_NULL.test(sql)) {
    findings.push(`${file} : SET NOT NULL exige une revue des données et des écritures de la version précédente.`);
  }
  return findings;
}

export async function checkRollbackCompat({ base } = {}) {
  const errors = [];
  const journal = JSON.parse(await readFile(JOURNAL, "utf8"));
  errors.push(...checkMigrationOrder(journal.entries));

  const resolvedBase = base ?? previousReleaseTag();
  if (!resolvedBase) {
    return { base: null, added: [], errors: ["Aucun tag de version précédente trouvé ; préciser --base."] };
  }
  let diff;
  try {
    diff = addedMigrations(resolvedBase);
  } catch (error) {
    return { base: resolvedBase, added: [], errors: [`Comparaison à ${resolvedBase} impossible : ${error instanceof Error ? error.message : String(error)}`] };
  }
  errors.push(...diff.problems);
  for (const file of diff.added) {
    let sql;
    try {
      sql = await readFile(file, "utf8");
    } catch {
      errors.push(`${file} : migration ajoutée illisible.`);
      continue;
    }
    errors.push(...inspectSql(file, sql));
  }
  return { base: resolvedBase, added: diff.added, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let values;
  try {
    ({ values } = parseArgs({ options: { base: { type: "string" }, json: { type: "boolean" } } }));
  } catch {
    console.error("Utilisation : node scripts/check-rollback-compat.mjs [--base <révision>] [--json]");
    process.exit(2);
  }
  const result = await checkRollbackCompat({ base: values.base });
  if (values.json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result.errors.length) {
    console.error("Retour arrière incompatible :\n- " + result.errors.join("\n- "));
  } else {
    console.log(`Retour arrière compatible depuis ${result.base} : ${result.added.length} migration(s) additive(s).`);
  }
  process.exitCode = result.errors.length ? 1 : 0;
}
