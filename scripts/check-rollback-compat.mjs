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

// SET NOT NULL is only safe when the column already has a default or the
// migration backfills it; without a default the previous code may insert NULL.
const SET_NOT_NULL = /\bALTER\s+COLUMN\s+[\w."`]+\s+SET\s+NOT\s+NULL\b/i;
const HAS_DEFAULT = /\b(?:DEFAULT\b|SET\s+DEFAULT\b)/i;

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
  const output = git(["diff", "--name-status", `${base}...HEAD`, "--", MIGRATIONS_DIR]);
  const added = [];
  const problems = [];
  for (const line of output.split(/\r?\n/).filter(Boolean)) {
    const [status, file] = line.split(/\s+/, 2);
    if (!file || !file.endsWith(".sql")) continue;
    if (status === "A") added.push(file);
    else if (status === "M" || status === "D" || status.startsWith("R")) {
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
  if (SET_NOT_NULL.test(sql) && !HAS_DEFAULT.test(sql)) {
    findings.push(`${file} : SET NOT NULL sans valeur par défaut incompatible avec un retour arrière.`);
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
    try { sql = await readFile(file, "utf8"); } catch { continue; }
    errors.push(...inspectSql(file, sql));
  }
  return { base: resolvedBase, added: diff.added, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const baseIndex = args.indexOf("--base");
  const base = baseIndex >= 0 ? args[baseIndex + 1] : undefined;
  const result = await checkRollbackCompat({ base });
  if (args.includes("--json")) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result.errors.length) {
    console.error("Retour arrière incompatible :\n- " + result.errors.join("\n- "));
  } else {
    console.log(`Retour arrière compatible depuis ${result.base} : ${result.added.length} migration(s) additive(s).`);
  }
  process.exit(result.errors.length ? 1 : 0);
}
