import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("Android verification accepts SDK 37 and previous labels but requires a unique pinned signer per app",
  { skip: process.platform === "win32" }, t => {
  const root = mkdtempSync(join(tmpdir(), "semel-apk-verify-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const tools = join(root, "build-tools", "37.0.0");
  mkdirSync(tools, { recursive: true });
  function fixture(name, body) {
    writeFileSync(join(tools, name), "#!/bin/bash\nset -eu\n" + body, { mode: 0o700 });
  }
  fixture("unzip", "exit 0");
  fixture("aapt2", `case "$3" in
    *stock*) pkg=com.semelsavunma.semel_stock ;;
    *client*) pkg=com.semelsavunma.client ;;
    *) exit 1 ;;
  esac
  echo "package: name='$pkg' versionCode='225' versionName='test'"`);
  fixture("apksigner", `case "$3" in
    *stock*) cert=b294fb8c951b1ceb8117432c91a6739a0b67b5eb6afdc553174098bcfad3ca51 ;;
    *client*) cert=c9c71cd741616d5f2e8e6b7263e98cb5ba87d51c38131bd4818fe0885a72df35 ;;
    *) exit 1 ;;
  esac
  echo "$LABEL certificate SHA-256 digest: $cert$SUFFIX"
  if [[ "$DUP" == yes ]]; then echo "Signer #2 certificate SHA-256 digest: $cert"; fi`);
  const script = fileURLToPath(new URL("./sign-android.sh", import.meta.url));
  function verify(LABEL, SUFFIX = "", DUP = "no") {
    return execFileSync("bash", [script, "verify"], { cwd: root, stdio: "pipe",
      env: { ...process.env, ANDROID_HOME: root, GITHUB_RUN_NUMBER: "225", LABEL, SUFFIX, DUP,
        PATH: tools + ":" + process.env.PATH } });
  }
  for (const label of ["Signer #1", "V2 Signer:", "V3.0 Signer:", "V3.1 Signer:"]) {
    assert.match(verify(label).toString(), /Verified Android client/);
  }
  assert.throws(() => verify("Signer #2"));
  assert.throws(() => verify("V3.0 Signer:", "0"));
  assert.throws(() => verify("V3.0 Signer:", "", "yes"));
});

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
