// Lot AQ · #80 · Simuler une mise à jour interrompue, dans un bac local fictif.
//
// Aucun Docker hôte, aucun PostgreSQL, aucun appel réseau, aucun déploiement :
// `docker`, `curl` et `jq` sont des fixtures shell. Le script réel
// `scripts/activate-release.sh` est exécuté après réécriture de `/opt/semel`
// vers un dossier temporaire ; il n'est jamais lancé sur la machine. Chaque
// scénario consigne les événements dans l'ordre, puis compare la sauvegarde,
// la base migrée et le pointeur de version à des valeurs fictives.

import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";

const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
const python = process.platform === "win32" ? "python" : "python3";
const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const activation = read("scripts/activate-release.sh");
const previous = "b".repeat(40);
const sha = "a".repeat(40);
const tag = "v2026.12.30-aq";
const dump = "SELECT 'donnees fictives AQ';\n";

function scratch(t) {
  const root = mkdtempSync(join(tmpdir(), "semel-aq-maintenance-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function write(path, content) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, content);
}

// Construit un bac fictif complet : une release, la copie du journal de
// migrations, les liens APK et le script réel réécrit vers le dossier
// temporaire. Aucun chemin `/opt/semel` ne subsiste dans la copie exécutée.
function bac(t) {
  const root = scratch(t);
  const release = join(root, "releases", sha);
  const downloads = join(root, "downloads", "mobile");
  const migrations = join(release, "drizzle", "migrations");

  mkdirSync(join(migrations, "meta"), { recursive: true });
  mkdirSync(join(downloads, "releases"), { recursive: true });
  mkdirSync(join(root, "backups"), { recursive: true });
  mkdirSync(join(root, "downloads", "mobile", "releases"), { recursive: true });

  const journal = read("drizzle/migrations/meta/_journal.json");
  write(join(migrations, "meta", "_journal.json"), journal);
  const entries = JSON.parse(journal).entries;
  const rows = entries.map(({ tag: name, when }) => {
    const sql = read("drizzle/migrations/" + name + ".sql");
    write(join(migrations, name + ".sql"), sql);
    return when + "|" + createHash("sha256").update(sql).digest("hex");
  });

  // Les ledgers sont lus par le script dans le répertoire de la release.
  write(join(release, "before.sql"), rows.slice(0, 62).reverse().join("\n") + "\n");
  write(join(release, "after.sql"), rows.reverse().join("\n") + "\n");
  write(join(release, "Caddyfile.production"), read("Caddyfile.production"));
  write(join(release, "scripts", "verify-production-ledger.py"), read("scripts/verify-production-ledger.py"));
  write(join(release, "scripts", "prepare-webmail-team-caddy-route.py"), read("scripts/prepare-webmail-team-caddy-route.py"));
  write(join(release, "scripts", "android_manifests.py"), read("scripts/android_manifests.py"));
  write(join(release, "scripts", "check-retained-apks.py"), read("scripts/check-retained-apks.py"));
  write(join(release, "scripts", "persist-production-release.py"), read("scripts/persist-production-release.py"));
  write(join(release, "scripts", "rollout.sh"),
    'set -eu\necho rollout >> "$ROOT/events"\n[ "$FAIL" != rollout ] || exit 3\n'
    + 'target="$(cd "$ROOT/releases/$1" && pwd -P)"\n'
    + 'printf "%s\n" "$target" > "$ROOT/current"\n');

  // Node n'a pas le privilège symlink ici : on crée les liens via le bash du
  // dépôt en mode natif, ce qui reste un lien lisible par le script.
  for (const suffix of [".apk", "-client.apk"]) {
    write(join(downloads, "releases", previous + suffix), "fictif-" + suffix);
    write(join(downloads, "releases", sha + suffix), "fictif-" + suffix);
    write(join(downloads, "releases", previous + ".android.json"), JSON.stringify({ build: 1 }));
    const link = join(downloads, "latest" + suffix);
    const made = spawnSync(bash, ["-c",
      'export MSYS=winsymlinks:native; ln -s "releases/' + previous + suffix + '" "$1"',
      "fixture", link], { cwd: downloads, encoding: "utf8" });
    assert.equal(made.status, 0, made.stderr);
  }
  write(join(downloads, "releases", sha + ".android.json"), JSON.stringify({ build: 2 }));

  write(join(root, ".env"), "SITE_URL=https://example.invalid\nAPP_VERSION=0.0.0\nCOMMIT_SHA=" + previous + "\n");
  // Le pointeur de version est un fichier contenant le chemin absolu de la
  // release active : la lecture `cat` remplace `readlink -f` et le succès
  // signifie « pointeur déplacé ».
  write(join(root, "current"), previous);

  const script = activation
    .replaceAll("/opt/semel", "$ROOT")
    .replace('$(readlink -f $ROOT/current)', '$(cat "$ROOT/current")');
  assert.doesNotMatch(script, /\/opt\/semel/);
  write(join(release, "activate.sh"), script);

  return { root, release, downloads, migrations, rows };
}

// Faux client Docker : il vide l'entrée standard comme Compose et consigne
// les événements. `FAIL` injecte l'échec (dump, empty, migrate, health,
// rollout, app, webmail), `DUMP` fournit la sauvegarde fictive et `migrated`
// simule la base après migration.
const driver = String.raw`
  set -eu
  export RELEASE="$1"
  export ROOT="$(pwd -P)"
  # Sans ce mode, MSYS copie la cible au lieu de créer un lien symbolique.
  export MSYS=winsymlinks:native
  sleep() { [ "$1" = 6 ] && echo drain >> "$ROOT/maintenance"; }
  docker() {
    cat >/dev/null
    case "$*" in
      *"WITH acquired AS"*)
        echo begin >> "$ROOT/maintenance"
        case "$FAIL" in
          manual) echo manual ;;
          unavailable) return 3 ;;
          expiring) echo "" ;;
          *) echo 1800000000000000 ;;
        esac ;;
      *"SELECT 1 FROM production_release_control"*)
        echo recheck >> "$ROOT/maintenance"
        if [ "$FAIL" != disabled ]; then echo 1; fi ;;
      *"SET maintenance = false"*)
        [[ "$*" = *"1800000000000000"* && "$*" = *"updated_by IS NULL"* ]] || return 5
        echo resume >> "$ROOT/maintenance"
        [ "$FAIL" != resume ] ;;
      *"SELECT created_at"*)
        if [ -e "$ROOT/migrated" ]; then
          echo after >> "$ROOT/events"
          if [ "$FAIL" = "incomplete" ]; then cat "$ROOT/releases/$RELEASE/before.sql"; else cat "$ROOT/releases/$RELEASE/after.sql"; fi
        else
          echo before >> "$ROOT/events"
          if [ "$FAIL" = "mismatch" ]; then sed '1s/|.*/|different/' "$ROOT/releases/$RELEASE/before.sql"; else cat "$ROOT/releases/$RELEASE/before.sql"; fi
        fi ;;
      *pg_dump*) echo backup >> "$ROOT/events"
        echo backup >> "$ROOT/maintenance"
        [ "$FAIL" != dump ] || return 9
        if [ "$FAIL" != empty ]; then printf '%s' "$DUMP"; fi ;;
      *"run -T --rm migrate"*) echo migrate >> "$ROOT/events"; [ "$FAIL" != migrate ] || return 5; touch "$ROOT/migrated" ;;
      *"exec -T app"*) echo app >> "$ROOT/events"; [ "$FAIL" != app ] || return 4 ;;
      *"up -d --wait db"*|*"image inspect"*) ;;
      *"up -d"*) echo restart >> "$ROOT/events" ;;
      *) return 99 ;;
    esac
  }
  python3() {
    case "$*" in
      *check-retained-apks*) echo "$PREVIOUS" ;;
      -c*|*verify-production-ledger*) command "$PYTHON_BINARY" "$@" ;;
      *prepare-webmail-team-caddy-route.py*) echo webmail >> "$ROOT/events"; [ "$FAIL" != webmail ] || return 4 ;;
      *android_manifests*) echo manifests >> "$ROOT/events" ;;
      *persist-production-release*) echo persist >> "$ROOT/events"; echo persisted > "$ROOT/persisted" ;;
      *) return 99 ;;
    esac
  }
  curl() { echo fixture; }
  jq() { cat >/dev/null; [ "$FAIL" != health ]; }
  # Reproduce two attempts in the same second on slow and fast machines.
  date() {
    if [ "$*" = "-u +%Y%m%dT%H%M%SZ" ]; then echo 20261230T100000Z; else command date "$@"; fi
  }
  export -f docker python3 curl jq date sleep
  bash "releases/$RELEASE/activate.sh" "$RELEASE" "$CHANGED" "$TAG" "$PREVIOUS"
`;

function executer(b, env = {}) {
  const result = spawnSync(bash, ["-c", driver, "fixture", sha], {
    cwd: b.root,
    encoding: "utf8",
    timeout: 60000,
    env: {
      ...process.env,
      FAIL: "",
      CHANGED: "false",
      DUMP: dump,
      TAG: tag,
      PREVIOUS: previous,
      PYTHON_BINARY: python,
      ...env,
    },
  });
  const events = existsSync(join(b.root, "events"))
    ? readFileSync(join(b.root, "events"), "utf8").trim().split("\n").filter(Boolean)
    : [];
  return { ...result, events };
}

test("ordre nominal : sauvegarde, migration, redémarrage, santé, persistance", t => {
  const b = bac(t);
  const r = executer(b);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.events, ["webmail", "manifests", "before", "backup", "migrate", "after", "rollout", "app", "persist"]);
  assert.ok(r.stdout.includes("Pre-deployment SQL backup verified."));
  const backups = readdirSync(join(b.root, "backups")).filter(f => f.endsWith(".sql.gz"));
  assert.equal(backups.length, 1);
  const archive = gunzipSync(readFileSync(join(b.root, "backups", backups[0]))).toString();
  assert.equal(archive, dump);
});

const maintenance = b => readFileSync(join(b.root, "maintenance"), "utf8").trim().split(/\r?\n/);
for (const fail of ["unavailable", "expiring", "disabled", "manual", "resume", ""]) {
  test("maintenance limitée à la fenêtre de mise à jour / " + (fail || "ok"), t => {
    const b = bac(t);
    const r = executer(b, { FAIL: fail });
    if (fail === "unavailable" || fail === "expiring") {
      assert.notEqual(r.status, 0);
      assert.deepEqual(maintenance(b), ["begin"]);
      assert.ok(!r.events.includes("backup"));
      return;
    }
    const expected = ["begin", "drain", "backup", "recheck"];
    if (fail !== "manual") expected.push("resume");
    assert.deepEqual(maintenance(b), expected);
    if (fail === "disabled" || fail === "resume") {
      assert.notEqual(r.status, 0);
      assert.doesNotMatch(r.stdout, /SEMEL_ACTIVATED_B64=/);
      if (fail === "disabled") assert.ok(!r.events.includes("migrate"));
    } else {
      assert.equal(r.status, 0, r.stderr);
      assert.ok(r.events.includes("persist"));
    }
  });
}

test("sauvegarde manquante : rien n'est migré ni redémarré", t => {
  const b = bac(t);
  const r = executer(b, { FAIL: "dump" });
  assert.notEqual(r.status, 0);
  assert.deepEqual(maintenance(b), ["begin", "drain", "backup", "resume"]);
  assert.deepEqual(r.events, ["webmail", "manifests", "before", "backup"]);
  assert.deepEqual(readdirSync(join(b.root, "backups")), []);
  assert.equal(existsSync(join(b.root, "migrated")), false);
});

test("sauvegarde vide : aucun fichier publié, aucun déploiement", t => {
  const b = bac(t);
  const r = executer(b, { FAIL: "empty" });
  assert.notEqual(r.status, 0);
  assert.deepEqual(r.events, ["webmail", "manifests", "before", "backup"]);
  assert.deepEqual(readdirSync(join(b.root, "backups")), []);
  assert.equal(existsSync(join(b.root, "migrated")), false);
});

test("migration en échec : redémarrage et santé ne sont jamais atteints", t => {
  const b = bac(t);
  const r = executer(b, { FAIL: "migrate" });
  assert.notEqual(r.status, 0);
  assert.deepEqual(r.events, ["webmail", "manifests", "before", "backup", "migrate"]);
  assert.equal(existsSync(join(b.root, "migrated")), false);
});

test("contrôle de santé rouge : arrêt sans persistance, sauvegarde conservée", t => {
  const b = bac(t);
  const r = executer(b, { FAIL: "health" });
  assert.notEqual(r.status, 0);
  assert.deepEqual(maintenance(b), ["begin", "drain", "backup", "recheck"]);
  assert.deepEqual(r.events, ["webmail", "manifests", "before", "backup", "migrate", "after", "rollout", "app"]);
  // Le script réécrit `current` dans rollout.sh avant de vérifier /api/health.
  // Le rouge arrête tout : pas de persistance de version, aucun reçu, et la
  // sauvegarde pré-déploiement reste publiée et lisible (aucune perte).
  assert.equal(existsSync(join(b.root, "persisted")), false);
  const backups = readdirSync(join(b.root, "backups")).filter(f => f.endsWith(".sql.gz"));
  assert.equal(backups.length, 1);
  assert.equal(gunzipSync(readFileSync(join(b.root, "backups", backups[0]))).toString(), dump);
  assert.doesNotMatch(r.stdout, /SEMEL_ACTIVATED_B64=/);
});

test("redémarrage : la version courante suit la release validée", t => {
  const b = bac(t);
  const r = executer(b);
  assert.equal(r.status, 0, r.stderr);
  assert.match(readFileSync(join(b.root, "current"), "utf8").trim(), new RegExp("/releases/" + sha + "$"));
  // Le redémarrage réussi laisse le lien APK sur la paire retenue. La cible
  // est lue par bash (le mode natif MSYS ne la rend pas exploitable côté
  // Node) ; aucune commande réseau n'est lancée.
  const apk = spawnSync(bash, ["-c",
    'cd "$1" && readlink -f latest.apk', "fixture", join(b.root, "downloads", "mobile")],
    { encoding: "utf8" });
  assert.match(apk.stdout.trim(), new RegExp("releases/" + previous + "\\.apk$"), apk.stderr);
});

test("double déclenchement : chaque activation rejoue le cycle complet sans perte", t => {
  const b = bac(t);
  const first = executer(b);
  assert.equal(first.status, 0, first.stderr);
  rmSync(join(b.root, "events"), { force: true });
  const second = executer(b);
  assert.equal(second.status, 0, second.stderr);
  // Un second déclenchement n'est pas dédupliqué par le script : il refait
  // sauvegarde, migration, redémarrage et contrôle. Chaque sauvegarde est
  // complète et lisible, aucun fichier partiel ne subsiste.
  const backups = readdirSync(join(b.root, "backups")).filter(f => f.endsWith(".sql.gz"));
  assert.equal(backups.length, 2);
  assert.ok(backups.every(name => name.includes("20261230T100000Z-")));
  for (const name of backups) {
    assert.equal(gunzipSync(readFileSync(join(b.root, "backups", name))).toString(), dump);
  }
  assert.equal(readdirSync(join(b.root, "backups")).filter(f => f.includes(".part.")).length, 0);
  assert.deepEqual(second.events, ["webmail", "manifests", "after", "backup", "migrate", "after", "rollout", "app", "persist"]);
});
