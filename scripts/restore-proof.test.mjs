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
  const root = mkdtempSync(join(tmpdir(), "semel-restore-proof-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function textSha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

// Trusted pair manifest written by the backup run over the two plain dumps.
function pairManifest(root, dbContent = "synthetic dump bytes", mediaContent = "synthetic media bytes", name = "last-pair.sha256") {
  const path = join(root, name);
  writeFileSync(path, textSha256(dbContent) + "  postgresql.dump\n" + textSha256(mediaContent) + "  media-blobs.dump\n");
  return path;
}

// Encrypt a synthetic plaintext with the same openssl parameters the script
// expects, so the decrypt step is exercised for real.
function encrypt(plain, archive, key, content) {
  writeFileSync(plain, content ?? (plain.endsWith("media.dump") ? "synthetic media bytes" : "synthetic dump bytes"));
  const result = spawnSync("openssl", [
    "enc", "-aes-256-cbc", "-pbkdf2", "-iter", "200000", "-salt",
    "-in", plain, "-out", archive, "-pass", `file:${key}`,
  ], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
}

// Build a fake pg-bin directory whose binaries record calls and answer the
// queries the script makes. No real PostgreSQL is used.
function fakePg(root, { migrations = "62", blobs = "3", bytes = "1024", sample = "512", photos = "2", mails = "2", missingTable = "", failMediaRestore = false } = {}) {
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
  const failMedia = failMediaRestore ? 'if [[ "$*" == *media.dump* ]]; then exit 1; fi\n' : '';
  write("pg_restore", `echo "pg_restore $*" >> "${log}"\nif [[ "$*" == *--list* ]]; then if grep -q "synthetic media" ; then echo "1; 0 0 TABLE DATA public media_blobs postgres"; else echo "1; 0 0 TABLE DATA public users postgres"; fi; exit 0; fi\n${failMedia}cat >/dev/null 2>&1 || true\nexit 0\n`);
  write("psql", `echo "psql $*" >> "${log}"\nq="\${@: -1}"\ncase "$q" in
  *"drizzle.__drizzle_migrations"*) echo "${migrations}";;
  *"to_regclass"*) if [[ -n "${missingTable}" && "$q" == *"${missingTable}"* ]]; then echo f; else echo t; fi;;
  *"count(*) FROM public.media_blobs"*) echo "${blobs}";;
  *"sum(octet_length"*) echo "${bytes}";;
  *"octet_length(decode(data_base64,'base64')) FROM public.media_blobs ORDER BY media_id"*) echo "${sample}";;
  *"private_jpeg IS NOT NULL"*) echo "${photos}";;
  *"count(*) FROM public.quote_mail_queue WHERE completed_at IS NULL"*) echo "1";;
  *"count(*) FROM public.quote_mail_queue"*) echo "${mails}";;
  *) echo t;;
esac\n`);
  return { bin, log };
}

function run(root, args, env = {}) {
  return spawnSync(bash, [join(root, "restore-proof-offserver.sh"), ...args], {
    cwd: root, encoding: "utf8", timeout: 600000, input: "",
    env: { ...process.env, TMPDIR: root, ...env },
  });
}

function prepare(t, opts = {}) {
  const root = scratch(t);
  writeFileSync(join(root, "restore-proof-offserver.sh"), script);
  const pg = fakePg(root, opts);
  const key = join(root, "key");
  writeFileSync(key, "synthetic key\n");
  const archive = join(root, "postgresql.dump.enc");
  encrypt(join(root, "plain.dump"), archive, key);
  writeFileSync(archive + ".sha256", sha256(archive) + "  postgresql.dump.enc\n");
  return { root, pg, key, archive };
}

test("refuse une archive principale absente", t => {
  const { root, pg, key } = prepare(t);
  const missing = join(root, "absent.dump.enc");
  const result = run(root, [missing, key, pg.bin]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Archive absente/);
});

test("refuse une archive dont l'empreinte SHA-256 ne correspond pas", t => {
  const { root, pg, key, archive } = prepare(t);
  writeFileSync(archive + ".sha256", "0".repeat(64) + "  postgresql.dump.enc\n");
  const result = run(root, [archive, key, pg.bin]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /SHA-256/);
});

test("refuse une archive sans empreinte", t => {
  const { root, pg, key, archive } = prepare(t);
  rmSync(archive + ".sha256");
  const result = run(root, [archive, key, pg.bin]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Empreinte SHA-256 absente/);
});

test("refuse un déchiffrement avec une mauvaise clé", t => {
  const { root, pg, key, archive } = prepare(t);
  const wrongKey = join(root, "wrong-key");
  writeFileSync(wrongKey, "not the right key\n");
  const result = run(root, [archive, wrongKey, pg.bin]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Déchiffrement impossible/);
});

test("refuse une archive principale contenant les octets de la médiathèque", t => {
  const { root, pg, key, archive } = prepare(t);
  // pg_restore --list prints a media_blobs TABLE DATA entry.
  writeFileSync(join(pg.bin, "pg_restore"), `#!/usr/bin/env bash\nif [[ "$*" == *--list* ]]; then cat >/dev/null; echo "1; 0 0 TABLE DATA public media_blobs postgres"; exit 0; fi\ncat >/dev/null 2>&1 || true\n`);
  chmodSync(join(pg.bin, "pg_restore"), 0o755);
  const result = run(root, [archive, key, pg.bin]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /octets de la médiathèque/);
});

test("refuse un nombre de migrations différent de l'attendu", t => {
  const { root, pg, key, archive } = prepare(t, { migrations: "60" });
  const result = run(root, [archive, key, pg.bin], { EXPECTED_MIGRATIONS: "62" });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Migrations restaurées/);
});

test("refuse une table clé absente après restauration", t => {
  const { root, pg, key, archive } = prepare(t, { missingTable: "media_blobs" });
  const result = run(root, [archive, key, pg.bin]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Table attendue absente/);
});

test("réussit sur une restauration complète et imprime la preuve", t => {
  const { root, pg, key, archive } = prepare(t);
  const media = join(root, "media-blobs.dump.enc");
  encrypt(join(root, "plain-media.dump"), media, key);
  writeFileSync(media + ".sha256", sha256(media) + "  media-blobs.dump.enc\n");
  const manifest = pairManifest(root);
  const result = run(root, [archive, key, pg.bin, media, manifest], { EXPECTED_MIGRATIONS: "62" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PREUVE_RESTAURATION_OK/);
  assert.match(result.stdout, /registre de migrations restauré \(62 entrées\)/);
  assert.match(result.stdout, /médiathèque restaurée \(3 objets, 1024 octets\)/);
  assert.match(result.stdout, /échantillon de pièce jointe lisible \(512 octets\)/);
  assert.match(result.stdout, /file des devis restaurée \(2 tâches, 1 en attente\)/);
  const log = readFileSync(pg.log, "utf8");
  assert.match(log, /pg_restore --exit-on-error --no-owner --no-privileges --dbname=proof/);
  assert.match(log, /pg_ctl .* stop/);
});

test("refuse une médiathèque vide quand l'archive médias est fournie", t => {
  const { root, pg, key, archive } = prepare(t, { blobs: "0", bytes: "0" });
  const media = join(root, "media-blobs.dump.enc");
  encrypt(join(root, "plain-media.dump"), media, key);
  writeFileSync(media + ".sha256", sha256(media) + "  media-blobs.dump.enc\n");
  const manifest = pairManifest(root);
  const result = run(root, [archive, key, pg.bin, media, manifest]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Médiathèque vide/);
});

test("refuse une archive médias sans manifeste de paire", t => {
  const { root, pg, key, archive } = prepare(t);
  const media = join(root, "media-blobs.dump.enc");
  encrypt(join(root, "plain-media.dump"), media, key);
  writeFileSync(media + ".sha256", sha256(media) + "  media-blobs.dump.enc\n");
  const result = run(root, [archive, key, pg.bin, media]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Manifeste de paire absent/);
  assert.doesNotMatch(result.stdout, /PREUVE_RESTAURATION_OK/);
  assert.throws(() => readFileSync(pg.log), { code: "ENOENT" });
});

test("refuse des médias venant d'une autre sauvegarde", t => {
  const { root, pg, key, archive } = prepare(t);
  const otherMedia = join(root, "other-media.dump.enc");
  encrypt(join(root, "plain-other-media.dump"), otherMedia, key, "synthetic media bytes from another backup");
  writeFileSync(otherMedia + ".sha256", sha256(otherMedia) + "  other-media.dump.enc\n");
  const manifest = pairManifest(root);
  const result = run(root, [archive, key, pg.bin, otherMedia, manifest]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Paire de sauvegarde incohérente/);
  assert.doesNotMatch(result.stdout, /PREUVE_RESTAURATION_OK/);
  assert.throws(() => readFileSync(pg.log), { code: "ENOENT" });
});

test("refuse une archive médias absente avant PostgreSQL", t => {
  const { root, pg, key, archive } = prepare(t);
  const manifest = pairManifest(root);
  const result = run(root, [archive, key, pg.bin, join(root, "absent-media.dump.enc"), manifest]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Archive médias absente ou vide/);
  assert.doesNotMatch(result.stdout, /PREUVE_RESTAURATION_OK/);
  assert.throws(() => readFileSync(pg.log), { code: "ENOENT" });
});

test("une base seule donne un résultat partiel, jamais une preuve complète", t => {
  const { root, pg, key, archive } = prepare(t, { blobs: "0", bytes: "0" });
  const result = run(root, [archive, key, pg.bin]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /BASE_SEULE_OK/);
  assert.match(result.stdout, /PARTIEL: archive médias absente/);
  assert.doesNotMatch(result.stdout, /PREUVE_RESTAURATION_OK/);
  assert.doesNotMatch(result.stdout, /médiathèque restaurée/);
});

test("refuse quand la restauration des médias échoue", t => {
  const { root, pg, key, archive } = prepare(t, { failMediaRestore: true });
  const media = join(root, "media-blobs.dump.enc");
  encrypt(join(root, "plain-media.dump"), media, key);
  writeFileSync(media + ".sha256", sha256(media) + "  media-blobs.dump.enc\n");
  const manifest = pairManifest(root);
  const result = run(root, [archive, key, pg.bin, media, manifest]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Restauration de la section data échouée/);
  assert.doesNotMatch(result.stdout, /PREUVE_RESTAURATION_OK/);
});

function recovered(t) {
  const root = scratch(t);
  writeFileSync(join(root, "restore-proof-offserver.sh"), script);
  const pg = fakePg(root);
  const db = join(root, "postgresql.dump"), media = join(root, "media-blobs.dump");
  const manifest = join(root, "last-pair.sha256");
  writeFileSync(db, "synthetic dump bytes");
  writeFileSync(media, "synthetic media bytes");
  writeFileSync(manifest, sha256(db) + "  postgresql.dump\n" + sha256(media) + "  media-blobs.dump\n");
  return { root, pg, media, manifest, args: ["--restic-pair", root, manifest, pg.bin] };
}

test("vérifie une paire Restic avant de recréer les contraintes et conserve les originaux", t => {
  const {root, pg, media, args} = recovered(t);
  const result = run(root, args);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /PREUVE_RESTAURATION_OK/);
  assert.equal(readFileSync(media, "utf8"), "synthetic media bytes");
  const log = readFileSync(pg.log, "utf8");
  assert.match(log, /--section=pre-data [^\n]*database.dump[\s\S]*--section=data [^\n]*database.dump[\s\S]*--section=data [^\n]*media.dump[\s\S]*--section=post-data/);
});

for (const mode of ["autre lot", "empreinte manquante", "ligne ajoutée", "médias vides"]) {
  test("refuse avant initdb une paire Restic incorrecte · " + mode, t => {
    const { root, pg, media, manifest, args } = recovered(t);
    if (mode === "autre lot") writeFileSync(media, "other backup");
    if (mode === "empreinte manquante") writeFileSync(manifest, readFileSync(manifest, "utf8").split("\n")[0]+"\n");
    if (mode === "ligne ajoutée") writeFileSync(manifest, "private-marker\n", {flag: "a"});
    if (mode === "médias vides") writeFileSync(media, "");
    const result = run(root, args);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Paire Restic/);
    assert.doesNotMatch(result.stderr+result.stdout, /private-marker|PREUVE_RESTAURATION_OK/);
    assert.throws(() => readFileSync(pg.log), { code: "ENOENT" });
  });
}
