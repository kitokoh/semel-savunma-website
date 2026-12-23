import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { posix } from "node:path";
import { checkMigrationOrder } from "./migration-order.mjs";

const migrationsDir = "drizzle/migrations";
const journalPath = posix.join(migrationsDir, "meta", "_journal.json");
const journal = JSON.parse(await readFile(journalPath, "utf8"));
const files = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql")).sort();
const tags = journal.entries.map((entry) => `${entry.tag}.sql`);
const errors = checkMigrationOrder(journal.entries);
const manifest = JSON.parse(await readFile("package.json", "utf8"));
const production = await readFile("docker-compose.production.yml", "utf8");
if (manifest.scripts["db:migrate"] !== "node scripts/migrate-catalogue-safely.mjs" ||
    !/^  migrate:\r?\n(?:^    .*\r?\n)*?^    command: \["pnpm", "run", "db:migrate"\]\s*$/m.test(production)) {
  errors.push("Le chemin de migration doit préserver les fiches existantes en local et sur le VDS.");
}

if (new Set(tags).size !== tags.length) errors.push("Le journal référence plusieurs fois une même migration.");
for (const tag of tags) if (!files.includes(tag)) errors.push(`Fichier manquant pour le journal : ${tag}`);
for (const file of files) if (!tags.includes(file)) errors.push(`Migration SQL absente du journal : ${file}`);
// Immutable SQL already committed before its review. Bind the review to the
// exact normalized bytes and verify it even on manual release runs.
const reviewedFile = "drizzle/migrations/0076_reviewed_product_labels.sql";
const review = await readFile(reviewedFile + ".review.md", "utf8");
const digest = createHash("sha256")
  .update((await readFile(reviewedFile, "utf8")).replaceAll("\r\n", "\n"))
  .digest("hex");
const validReview = review.split(/\r?\n/).includes("SHA256: " + digest)
  && /^DATA-SAFETY-REVIEWED: .+sauvegarde.+retour/im.test(review);
if (!validReview) errors.push("Revue de sécurité absente ou invalide pour " + reviewedFile);
const base = process.env.MIGRATION_BASE_SHA;
if (base && /^[0-9a-f]{40}$/.test(base) && !/^0+$/.test(base)) {
  try {
    const previousJournal = JSON.parse(execFileSync("git", ["show", `${base}:${journalPath}`], { encoding: "utf8" }));
    const previousEntries = previousJournal.entries;
    if (previousEntries.length > journal.entries.length || previousEntries.some((entry, index) => JSON.stringify(entry) !== JSON.stringify(journal.entries[index]))) {
      errors.push("Le journal de migrations existant a été réécrit. Gardez ses entrées et ajoutez uniquement de nouvelles migrations à la fin.");
    }

    const changed = execFileSync("git", ["diff", "--name-status", `${base}...HEAD`, "--", migrationsDir], { encoding: "utf8" })
      .split(/\r?\n/).filter(Boolean).map((line) => line.split(/\s+/, 2));
    const destructive = /\b(?:DROP\s+(?:TABLE|COLUMN|TYPE)|TRUNCATE\s+(?:TABLE\s+)?|DELETE\s+FROM|UPDATE\s+[\w."`]+[\s\S]*?\bSET\b|ON\s+CONFLICT[\s\S]*?DO\s+UPDATE)\b/i;
    for (const [status, file] of changed) {
      if (!file.endsWith(".sql")) continue;
      if (status === "D" || status.startsWith("R")) {
        errors.push(`${file} est une migration historique supprimée ou renommée. Les migrations appliquées en production doivent rester immuables.`);
        continue;
      }
      if (status === "M") {
        errors.push(`${file} a été modifiée après son ajout. Créez une nouvelle migration au lieu de réécrire l’historique.`);
        continue;
      }
      if (status !== "A") continue;
      let sql;
      try { sql = await readFile(file, "utf8"); } catch { continue; }
      if (destructive.test(sql) && !(file === reviewedFile && validReview) && !/^\s*--\s*DATA-SAFETY-REVIEWED:\s*.+$/im.test(sql)) {
        errors.push(`${file} modifie ou supprime des données. Ajoutez un commentaire DATA-SAFETY-REVIEWED décrivant les lignes touchées, la sauvegarde et la stratégie de retour arrière, après revue.`);
      }
    }
  } catch (error) {
    errors.push(`Impossible de comparer les nouvelles migrations à la base Git : ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (errors.length) {
  console.error("Contrôle des migrations refusé :\n- " + errors.join("\n- "));
  process.exit(1);
}
console.log(`Journal Drizzle cohérent : ${files.length} migrations SQL référencées exactement une fois.`);
