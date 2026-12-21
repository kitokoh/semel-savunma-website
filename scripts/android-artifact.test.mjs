import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("only the same release job can consume a matching pair, in the intended stage", t => {
  const root = mkdtempSync(join(tmpdir(), "semel-apk-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of ["input", "envelope", "verified", "wrong"]) mkdirSync(join(root, name));
  const names = ["semel-stock-test.apk", "semel-client-test.apk"];
  const env = { ...process.env, GITHUB_SHA: "a".repeat(40), GITHUB_RUN_ID: "124",
    SEMEL_APK_TRANSPORT_KEY: randomBytes(32).toString("base64") };
  const script = fileURLToPath(new URL("android-artifact.mjs", import.meta.url));
  const run = (args, extra) => execFileSync(process.execPath, [script, ...args.split(" ")],
    { env: { ...env, ...extra }, cwd: root, stdio: "pipe" });
  for (const name of names) writeFileSync(join(root, "input", name), randomBytes(4096));
  run("seal candidate input envelope");
  run("open candidate envelope verified");
  for (const name of names) {
    assert.deepEqual(readFileSync(join(root, "input", name)), readFileSync(join(root, "verified", name)));
  }
  assert.throws(() => run("open signed envelope wrong"));
  assert.throws(() => run("open candidate envelope wrong", { GITHUB_RUN_ID: "125" }));
  assert.throws(() => run("open candidate envelope wrong", { GITHUB_SHA: "b".repeat(40) }));
  const encrypted = join(root, "envelope", names[0] + ".enc");
  const altered = readFileSync(encrypted);
  altered[42] ^= 1;
  writeFileSync(encrypted, altered);
  assert.throws(() => run("open candidate envelope wrong"));
});
