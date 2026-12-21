// GitHub Actions artifacts belong to a public repository. Keep APKs private,
// and bind every transport envelope to this run, commit, flavor and stage.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [mode, stage, from, to] = process.argv.slice(2);
const { GITHUB_SHA: sha, GITHUB_RUN_ID: run, SEMEL_APK_TRANSPORT_KEY: secret } = process.env;
const key = Buffer.from(secret?.trim() ?? "", "base64");
if (!["seal", "open"].includes(mode) || !["candidate", "signed"].includes(stage)
    || key.length !== 32 || !/^[a-f0-9]{40}$/.test(sha) || !/^\d+$/.test(run)) {
  throw new Error("Invalid Android artifact parameters");
}
for (const app of ["stock", "client"]) {
  const aad = Buffer.from([sha, run, stage, app].join("/"));
  const name = "semel-" + app + "-test.apk";
  if (mode === "seal") {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(aad);
    const body = cipher.update(readFileSync(join(from, name)));
    const tail = cipher.final();
    writeFileSync(join(to, name + ".enc"), Buffer.concat([iv, cipher.getAuthTag(), body, tail]),
      { mode: 0o600, flag: "wx" });
  } else {
    const data = readFileSync(join(from, name + ".enc"));
    const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
    decipher.setAAD(aad);
    decipher.setAuthTag(data.subarray(12, 28));
    const body = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
    writeFileSync(join(to, name), body, { mode: 0o600, flag: "wx" });
  }
}
