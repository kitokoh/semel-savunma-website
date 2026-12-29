// Post-publication reconciliation (issue #78).
//
// After an authorised publication, compare the deployed revision, the
// published release tag and the recorded release decision. Prints a pass/fail
// report and exits non-zero on any mismatch. Reads JSON only; never calls
// GitHub, the VDS or the database.
//
// Input (stdin or --file):
// {
//   "deployed": { "commit": "<40 hex>", "tag": "vYYYY.MM.DD-N", "migrationsApplied": 62, "migrationsExpected": 62 },
//   "published": { "tag": "vYYYY.MM.DD-N", "commit": "<40 hex>" },
//   "decision": { "action": "deploy" | "rollback", "tag": "vYYYY.MM.DD-N", "commitSha": "<40 hex>", "status": "succeeded" }
// }
import { readFileSync } from "node:fs";

const SHA = /^[0-9a-f]{40}$/;
const TAG = /^v\d{4}\.\d{2}\.\d{2}-[1-9]\d*$/;

export function reconcile(input) {
  const errors = [];
  const checks = [];
  const ok = (name, condition, detail) => {
    checks.push({ name, ok: Boolean(condition), detail });
    if (!condition) errors.push(`${name} : ${detail}`);
  };

  const deployed = input?.deployed ?? {};
  const published = input?.published ?? {};
  const decision = input?.decision ?? {};

  ok("révision déployée", SHA.test(deployed.commit ?? ""), `commit déployé invalide (${deployed.commit ?? "absent"})`);
  ok("tag déployé", TAG.test(deployed.tag ?? ""), `tag déployé invalide (${deployed.tag ?? "absent"})`);
  ok("tag publié", TAG.test(published.tag ?? ""), `tag publié invalide (${published.tag ?? "absent"})`);
  ok("révision publiée", SHA.test(published.commit ?? ""), `commit publié invalide (${published.commit ?? "absent"})`);

  ok("tag déployé = tag publié", deployed.tag === published.tag,
    `déployé ${deployed.tag ?? "?"} ≠ publié ${published.tag ?? "?"}`);
  ok("révision déployée = révision publiée", deployed.commit === published.commit,
    `déployé ${deployed.commit ?? "?"} ≠ publié ${published.commit ?? "?"}`);

  ok("migrations appliquées = attendues",
    Number.isInteger(deployed.migrationsApplied) && deployed.migrationsApplied === deployed.migrationsExpected,
    `appliquées ${deployed.migrationsApplied ?? "?"} / attendues ${deployed.migrationsExpected ?? "?"}`);

  ok("décision enregistrée", decision.action === "deploy" || decision.action === "rollback",
    `action absente ou invalide (${decision.action ?? "?"})`);
  ok("décision réussie", decision.status === "succeeded", `statut ${decision.status ?? "?"}`);
  ok("décision = tag publié", decision.tag === published.tag,
    `décision ${decision.tag ?? "?"} ≠ publié ${published.tag ?? "?"}`);
  ok("décision = révision publiée", decision.commitSha === published.commit,
    `décision ${decision.commitSha ?? "?"} ≠ publié ${published.commit ?? "?"}`);

  return { ok: errors.length === 0, checks, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const fileIndex = args.indexOf("--file");
  const raw = fileIndex >= 0 ? readFileSync(args[fileIndex + 1], "utf8") : readFileSync(0, "utf8");
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    console.error("Entrée JSON invalide.");
    process.exit(2);
  }
  const result = reconcile(input);
  for (const check of result.checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"} ${check.name}${check.ok ? "" : ` — ${check.detail}`}`);
  }
  console.log(result.ok ? "RAPPROCHEMENT_OK" : "RAPPROCHEMENT_ECHEC");
  process.exit(result.ok ? 0 : 1);
}
