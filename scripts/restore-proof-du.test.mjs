// Lot DU — contrôle de restauration indépendante (#77).
// Trois échecs et un succès, avec archives synthétiques et PostgreSQL simulé.
// Aucun accès au VDS, à B2, à la base locale, ni à un secret. Aucun contenu affiché.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
// Git for Windows fournit aussi OpenSSL, parfois absent du PATH de PowerShell.
if (process.platform === "win32") {
  process.env.PATH = `C:/Program Files/Git/usr/bin;${process.env.PATH ?? ""}`;
}
const script = readFileSync(new URL("./restore-proof-offserver.sh", import.meta.url), "utf8");

function scratch(t) {
  const root = mkdtempSync(join(tmpdir(), "semel-restore-du-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function textSha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

function encrypt(root, key, name, content) {
  const plain = join(root, name + ".plain");
  const archive = join(root, name + ".enc");
  writeFileSync(plain, content);
  const result = spawnSync("openssl", [
    "enc", "-aes-256-cbc", "-pbkdf2", "-iter", "200000", "-salt",
    "-in", plain, "-out", archive, "-pass", `file:${key}`,
  ], { encoding: "utf8", input: "" });
  assert.equal(result.status, 0, result.stderr);
  writeFileSync(archive + ".sha256", sha256(archive) + "  " + name + ".enc\n");
  return archive;
}

function fakePg(root) {
  const bin = join(root, "pgbin");
  mkdirSync(bin, { recursive: true });
  const log = join(root, "pg.log");
  const write = (name, body) => {
    const path = join(bin, name);
    writeFileSync(path, "#!/usr/bin/env bash\nset -euo pipefail\n" + body);
    chmodSync(path, 0o755);
  };
  write("postgres", 'echo "postgres (PostgreSQL) 17.2"\n');
  write("initdb", `echo "initdb $*" >> "${log}"\nmkdir -p "$2"\n`);
  write("pg_ctl", `echo "pg_ctl $*" >> "${log}"\nif [[ "$*" == *start* ]]; then touch "$2/postmaster.pid"; fi\nif [[ "$*" == *stop* ]]; then rm -f "$2/postmaster.pid"; fi\n`);
  write("createdb", `echo "createdb $*" >> "${log}"\n`);
  write("pg_restore", `echo "pg_restore $*" >> "${log}"\nif [[ "$*" == *--list* ]]; then if grep -q "synthetic media"; then echo "1; 0 0 TABLE DATA public media_blobs postgres"; else echo "1; 0 0 TABLE DATA public users postgres"; fi; exit 0; fi\nif [[ "\${TEST_FAIL_MEDIA:-}" == 1 && "$*" == *media.dump* ]]; then exit 1; fi\ncat >/dev/null 2>&1 || true\nexit 0\n`);
  write("psql", `echo "psql $*" >> "${log}"\nq="\${@: -1}"\ncase "$q" in\n  *"drizzle.__drizzle_migrations"*) echo "62";;\n  *"to_regclass"*) echo t;;\n  *"count(*) FROM public.media_blobs"*) echo "\${TEST_BLOBS:-3}";;\n  *"sum(octet_length"*) echo "\${TEST_BYTES:-1024}";;\n  *"octet_length(decode(data_base64,'base64')) FROM public.media_blobs ORDER BY media_id"*) echo "512";;\n  *"private_jpeg IS NOT NULL"*) echo "2";;\n  *"count(*) FROM public.quote_mail_queue WHERE completed_at IS NULL"*) echo "1";;\n  *"count(*) FROM public.quote_mail_queue"*) echo "2";;\n  *) echo t;;\nesac\n`);
  return { bin, log };
}

function run(root, args, env = {}) {
  return spawnSync(bash, [join(root, "restore-proof-offserver.sh"), ...args], {
    cwd: root, encoding: "utf8", timeout: 600000, input: "",
    env: { ...process.env, TMPDIR: root, ...env },
  });
}

function prepare(t) {
  const root = scratch(t);
  writeFileSync(join(root, "restore-proof-offserver.sh"), script);
  const pg = fakePg(root);
  const key = join(root, "key");
  writeFileSync(key, "synthetic key\n");
  const db = encrypt(root, key, "postgresql", "synthetic dump bytes");
  const media = encrypt(root, key, "media-blobs", "synthetic media bytes");
  const otherMedia = encrypt(root, key, "other-media", "synthetic media bytes from another backup");
  const manifest = join(root, "last-pair.sha256");
  writeFileSync(manifest,
    textSha256("synthetic dump bytes") + "  postgresql.dump\n" +
    textSha256("synthetic media bytes") + "  media-blobs.dump\n");
  return { root, pg, key, db, media, otherMedia, manifest };
}

test("échec 1 — base lisible, médias manquants : résultat partiel, jamais preuve complète", t => {
  const partial = prepare(t);
  const baseOnly = run(partial.root, [partial.db, partial.key, partial.pg.bin],
    { TEST_BLOBS: "0", TEST_BYTES: "0" });
  assert.equal(baseOnly.status, 0, baseOnly.stderr);
  assert.match(baseOnly.stdout, /BASE_SEULE_OK/);
  assert.match(baseOnly.stdout, /PARTIEL: archive médias absente/);
  assert.doesNotMatch(baseOnly.stdout, /PREUVE_RESTAURATION_OK/);
  assert.doesNotMatch(baseOnly.stdout, /médiathèque restaurée/);

  const missing = prepare(t);
  const absent = run(missing.root, [missing.db, missing.key, missing.pg.bin,
    join(missing.root, "media-absente.dump.enc"), missing.manifest]);
  assert.notEqual(absent.status, 0);
  assert.match(absent.stderr, /Archive médias absente ou vide/);
  assert.doesNotMatch(absent.stdout, /PREUVE_RESTAURATION_OK/);
  assert.throws(() => readFileSync(missing.pg.log), { code: "ENOENT" });
});

test("échec 2 — médias d'une autre sauvegarde : refusé avant PostgreSQL", t => {
  const { root, pg, key, db, otherMedia, manifest } = prepare(t);
  const result = run(root, [db, key, pg.bin, otherMedia, manifest]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Paire de sauvegarde incohérente/);
  assert.doesNotMatch(result.stdout, /PREUVE_RESTAURATION_OK/);
  assert.throws(() => readFileSync(pg.log), { code: "ENOENT" });
});

test("échec 3 — médias non restaurables : refusé sans preuve complète", t => {
  const { root, pg, key, db, media, manifest } = prepare(t);
  const result = run(root, [db, key, pg.bin, media, manifest], { TEST_FAIL_MEDIA: "1" });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Restauration de la section data échouée/);
  assert.doesNotMatch(result.stdout, /PREUVE_RESTAURATION_OK/);
  const log = readFileSync(pg.log, "utf8");
  assert.match(log, /pg_ctl .* stop/);
});

test("succès — paire complète vérifiée : preuve complète", t => {
  const { root, pg, key, db, media, manifest } = prepare(t);
  const result = run(root, [db, key, pg.bin, media, manifest], { EXPECTED_MIGRATIONS: "62" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PREUVE_RESTAURATION_OK/);
  assert.doesNotMatch(result.stdout, /BASE_SEULE_OK/);
  assert.match(result.stdout, /médiathèque restaurée \(3 objets, 1024 octets\)/);
  assert.match(result.stdout, /échantillon de pièce jointe lisible \(512 octets\)/);
  const log = readFileSync(pg.log, "utf8");
  assert.match(log, /--section=pre-data [^\n]*database\.dump[\s\S]*--section=data [^\n]*database\.dump[\s\S]*--section=data [^\n]*media\.dump[\s\S]*--section=post-data/);
});
