import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const SCRIPT = "scripts/qa-uk-parity.mjs";

test("detects a missing Ukrainian key in a copy map", () => {
  const root = mkdtempSync(join(tmpdir(), "qa-uk-"));
  mkdirSync(join(root, "client/src/components"), { recursive: true });
  writeFileSync(join(root, "client/src/components/fixture.tsx"), `
export const copy = {
  fr: { title: "Bonjour {name}", empty: "Vide" },
  uk: { title: "Привіт {name}" },
};
`);
  const out = "docs/out.md";
  const stdout = execFileSync(process.execPath, [SCRIPT, "--root", root, "--out", out], { encoding: "utf8" });
  assert.match(stdout, /Ecarts detectes : 1/);
  const md = readFileSync(join(root, out), "utf8");
  assert.match(md, /cle_absente/);
  assert.match(md, /empty/);
  rmSync(root, { recursive: true, force: true });
});

test("detects an interpolation mismatch", () => {
  const root = mkdtempSync(join(tmpdir(), "qa-uk-"));
  mkdirSync(join(root, "client/src/components"), { recursive: true });
  writeFileSync(join(root, "client/src/components/fixture.tsx"), `
export const copy = {
  fr: { title: "Bonjour {name}" },
  uk: { title: "Привіт" },
};
`);
  const out = "docs/out.md";
  execFileSync(process.execPath, [SCRIPT, "--root", root, "--out", out], { encoding: "utf8" });
  const md = readFileSync(join(root, out), "utf8");
  assert.match(md, /interpolation/);
  rmSync(root, { recursive: true, force: true });
});

test("runs on the repository without crashing", () => {
  const stdout = execFileSync(process.execPath, [SCRIPT], { encoding: "utf8", cwd: process.cwd() });
  assert.match(stdout, /Ecarts detectes :/);
});

test("identifie les blocs uk manquants, les dictionnaires séparés et les fichiers Client Flutter", t => {
  const root = mkdtempSync(join(tmpdir(), "qa-uk-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "client/src/i18n"), { recursive: true });
  mkdirSync(join(root, "mobile/lib"), { recursive: true });
  writeFileSync(join(root, "client/src/i18n/dictionary.ts"), 'const fr = {"title":"Bonjour {name}", "one":"Un"};');
  writeFileSync(join(root, "client/src/i18n/uk.ts"), 'export const ukStrings = {"title":"Вітаю"} as const;');
  writeFileSync(join(root, "client/src/labels.ts"), 'const labels = {fr:"Demande", en:"Request"};');
  writeFileSync(join(root, "mobile/lib/client_dossiers.dart"), "const labels = {'fr':{'x':'Nom'},'tr':{'x':'Ad'}};");
  const stdout = execFileSync(process.execPath, [SCRIPT, "--root", root, "--out", "docs/test.md"], { encoding: "utf8" });
  const md = readFileSync(join(root, "docs/test.md"), "utf8");
  assert.match(stdout, /Client \(Flutter\): 1/);
  assert.match(md, /locale_absente/);
  assert.match(md, /cle_absente/);
  assert.match(md, /interpolation/);
});
