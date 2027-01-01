import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { gunzipSync } from "node:zlib";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { runInNewContext } from "node:vm";

const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const activation = read("scripts/activate-release.sh");
const rollout = read("scripts/rollout.sh");
const ci = read(".github/workflows/ci.yml");
const step = ci.split("- name: Back up, migrate, deploy and verify")[1].split("run: |")[1].split("- name: Inspect deployed VDS")[0];
const sha = "a".repeat(40), prior = "b".repeat(40);
const exec = (cwd, script, args = [], extra = {}) => spawnSync(bash, ["-c", script, "fixture", ...args], {
  cwd, encoding: "utf8", timeout: 30000, env: { ...process.env, ...extra },
});
function scratch(t) {
  const root = mkdtempSync(join(tmpdir(), "semel-activation-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

test("SSH cannot silently finish without the exact final release receipt", t => {
  const cwd = scratch(t);
  assert.match(step, /ssh -n /);
  assert.doesNotMatch(step, /<<|--force-recreate app/);
  assert.doesNotMatch(ci, /Reconciling active release pointer/);
  const env = {GITHUB_SHA: sha, GITHUB_REF_NAME: "v2026.12.21-11", APK_CHANGED: "false", APK_RETAINED: prior,
    VPS_USER: "fixture", VPS_HOST: "fixture.invalid", VPS_SSH_PORT: "22"};
  const receipt = Buffer.from("SEMEL_ACTIVATED=" + sha).toString("base64");
  for (const [output, status, pass] of [["", 0, false], [Buffer.from("SEMEL_ACTIVATED=" + prior).toString("base64"), 0, false], [receipt, 1, false], [receipt, 0, true]]) {
    const result = exec(cwd, 'ssh(){ echo "SEMEL_ACTIVATED_B64=$RECEIPT"; return "$SSH_RESULT"; }\n' + step,
      [], {...env, RECEIPT: output, SSH_RESULT: String(status)});
    assert.equal(result.status === 0, pass, result.stderr);
  }
});

// A fake Docker client deliberately drains stdin like an interactive Compose
// process. Only the shell, gzip and ledger validator are real. All paths are
// inside an ephemeral fixture, with no network or connection to a database.
function fixture(t, {changed = false, probeOnly = false} = {}) {
  const root = scratch(t);
  const dest = join(root, "releases", sha);
  const write = (file, content) => writeFileSync(join(dest, file), content);
  mkdirSync(join(dest, "scripts"), {recursive:true});
  mkdirSync(join(dest, "drizzle/migrations/meta"), {recursive:true});
  mkdirSync(join(root, "downloads/mobile/releases"), {recursive:true});
  const mobile = join(root, "downloads/mobile");
  for (const suffix of [".apk","-client.apk"]) {
    const link = join(mobile, "latest" + suffix);
    if (!changed) writeFileSync(link, "retained");
    else {
      const zip = Buffer.alloc(22);
      zip.writeUInt32LE(0x06054b50); // empty ZIP, only exercise links and rollback here
      for (const id of [prior,sha]) writeFileSync(join(mobile,"releases",id + suffix), zip);
      symlinkSync("releases/" + prior + suffix, link);
    }
  }
  const journal = read("drizzle/migrations/meta/_journal.json");
  write("drizzle/migrations/meta/_journal.json", journal);
  const rows = JSON.parse(journal).entries.map(({tag,when}) => {
    const file = "drizzle/migrations/" + tag + ".sql";
    const sql = read(file);
    write(file, sql);
    return when + "|" + createHash("sha256").update(sql).digest("hex");
  });
  write("before", rows.slice(0, 62).reverse().join("\n") + "\n");
  write("after", rows.join("\n") + "\n");
  write("scripts/verify-production-ledger.py", read("scripts/verify-production-ledger.py"));
  write("scripts/rollout.sh", 'set -eu\necho rollout >> "$ROOT/events"\n[[ "$FAIL" != rollout ]]\nmkdir -p "$ROOT/current"\n');
  // Only simulate resolving the current link to support Windows without symlink privileges.
  write("activate.sh", activation.replaceAll("/opt/semel", "$ROOT")
    .replace('$(readlink -f $ROOT/current)', '$(test -d "$ROOT/current" && pwd -P)'));
  const driver = String.raw`
    set -eu
    export ROOT="$(pwd -P)"
    sleep() { [[ "$1" == 6 ]]; }
    docker() {
      cat >/dev/null
      case "$*" in
        *"WITH acquired AS"*) echo 1800000000000000 ;;
        *"SELECT 1 FROM production_release_control"*) echo 1 ;;
        *"SET maintenance = false"*) [[ "$*" == *"1800000000000000"* ]] ;;
        *"SELECT created_at"*)
          if [[ -e migrated ]]; then
            echo after >> "$ROOT/events"
            if [[ "$FAIL" == incomplete ]]; then cat before; else cat after; fi
          else
            echo before >> "$ROOT/events"
            if [[ "$FAIL" == mismatch ]]; then sed '1s/|.*/|different/' before; else cat before; fi
          fi ;;
        *pg_dump*) echo backup >> "$ROOT/events"
          [[ "$FAIL" != dump ]] || return 9
          if [[ "$FAIL" != empty ]]; then echo "SELECT 1;"; fi ;;
        *"run -T --rm migrate"*) echo migrate >> "$ROOT/events"; [[ "$FAIL" != migrate ]] || return 5; touch migrated ;;
        *"exec -T app"*) echo app >> "$ROOT/events"; [[ "$FAIL" != app ]] || return 4 ;;
        *"up -d --wait db"*|*"image inspect"*) ;;
        *) return 99 ;;
      esac
    }
    python3() {
      case "$*" in
        *check-retained-apks*) echo "$PREVIOUS" ;;
        -c*|*verify-production-ledger*) command "$PYTHON_BINARY" "$@" ;;
        *prepare-webmail-team-caddy-route.py*) echo webmail >> "$ROOT/events"; [[ "$FAIL" != webmail ]] || return 4 ;;
        *android_manifests*) ;;
        *persist-production-release*) echo persist >> "$ROOT/events" ;;
        *) return 99 ;;
      esac
    }
    curl() { echo fixture; }
    jq() { cat >/dev/null; [[ "$FAIL" != health ]]; }
    export -f docker python3 curl jq sleep
    bash "releases/$1/activate.sh" "$1" "$CHANGED" v2026.12.21-11 "$PREVIOUS"
  `;
  function runProbe() {
    const probe = read("scripts/probe-production-ledger.sh")
      .replaceAll("/opt/semel/backups", "./fixture-archives");
    const script = [
      'readlink(){ echo "/opt/semel/releases/' + sha + '"; }',
      'docker(){ [[ "$*" == *"default_transaction_read_only=on"* ]] || return 1; cat before; }',
      probe,
    ].join("\n");
    const measured = exec(dest, script);
    assert.equal(measured.status, 0, measured.stderr);
    assert.match(measured.stdout.trim(), /^62:[0-9a-f]{64}:unconfirmed$/);
    if (process.platform === "linux") {
      const diagnostic = script.replaceAll("$release/drizzle/migrations", "./drizzle/migrations");
      const checked = exec(dest, diagnostic.replace("cat before", "cat after"));
      assert.equal(checked.status, 0, checked.stderr);
      assert.match(checked.stdout.trim(), /:unconfirmed:unmatched0$/);
      const mismatch = exec(dest, diagnostic.replace("cat before", "sed '1s/|.*/|changed/' after"));
      assert.equal(mismatch.status, 0, mismatch.stderr);
      assert.match(mismatch.stdout.trim(), /:unconfirmed:changed1,unmatched1$/);
    }
    for (const invalid of [false, true]) {
      const report = invalid ? measured.stdout.replace(/:[a-f0-9]{64}:/, ":"+"0".repeat(64)+":") : measured.stdout;
      const result = spawnSync(process.platform === "win32" ? "python" : "python3",
        ["-I", "scripts/verify-production-ledger.py", "probe"], {cwd:dest,input:report,encoding:"utf8"});
      assert.equal(result.status, invalid ? 1 : 0, result.stderr);
      assert.doesNotMatch(result.stdout + result.stderr, /[0-9a-f]{64}/);
    }
  }
  if (probeOnly) return runProbe;
  return fail => {
    const result = exec(root, driver, [sha], { FAIL:fail, CHANGED:String(changed), PREVIOUS:prior, PYTHON_BINARY:process.platform === "win32" ? "python" : "python3" });
    assert.ifError(result.error);
    const events = existsSync(join(root, "events")) ? readFileSync(join(root, "events"), "utf8").trim().split("\n") : [];
    return { ...result, root, events };
  };
}

test("production ledger probe", t => fixture(t, {probeOnly:true})());

test("accept only complete reviewed histories, with exact receipts for new migrations", t => {
  const cwd = scratch(t);
  const folder = join(cwd, "drizzle/migrations");
  mkdirSync(join(folder, "meta"), {recursive:true});
  const journal = read("drizzle/migrations/meta/_journal.json");
  writeFileSync(join(folder, "meta/_journal.json"), journal);
  writeFileSync(join(cwd, "verify.py"), read("scripts/verify-production-ledger.py"));
  const sha256 = s => createHash("sha256").update(s).digest("hex");
  const canonical = [];
  const legacy = JSON.parse(journal).entries.map(({tag,when}, i) => {
    const name = tag + ".sql";
    const sql = read("drizzle/migrations/" + name);
    writeFileSync(join(folder, name), sql);
    canonical.push(when + "|" + sha256(sql));
    let old = sql;
    if ([1,2,3,4,5,7,8,9,10,11,12,13,14,15,16,17,18,28].includes(i+1))
      old = sql.replaceAll("\n", "\r\n");
    if (/^005[78]_/.test(tag)) old = sql.replace(/^-- DATA-SAFETY-REVIEWED: [^\n]*\n/, "");
    return when + "|" + sha256(old);
  });
  function check(phase, rows, valid) {
    const payload = [...rows].reverse().join("\n") + "\n";
    const input = phase === "probe" ? rows.length + ":" + sha256([...rows].sort().join("\n")+"\n") + ":verified\n" : payload;
    const result = spawnSync(process.platform === "win32" ? "python" : "python3",
      ["-I", "verify.py", phase], {cwd, input, encoding:"utf8"});
    assert.equal(result.status, valid ? 0 : 1, phase + " " + result.stderr);
  }
  for (const rows of [canonical, legacy]) {
    check("before", rows.slice(0,62), true);
    check("probe", rows.slice(0,62), true);
    check("after", rows, true);
    check("after", rows.slice(0,62), false);
    check("after", [...rows.slice(0,-1), rows.at(-2)], false);
    check("before", [rows[0].replace(/^\d+/, "0"), ...rows.slice(1)], false);
  }
  check("before", [canonical[0], ...legacy.slice(1)], false);
  check("probe", legacy.with(58, canonical[58]), false);
  check("after", legacy.with(62, legacy[62] + "a"), false);
  const annotation = join(folder, "0058_rameaux_francais.sql");
  writeFileSync(annotation, readFileSync(annotation, "utf8").replace("REVIEWED: ", "REVIEWED: altered "));
  check("after", legacy, false);
});

test("the entire release runs once, in order, even with a stdin consumer", t => {
  const result = fixture(t)("");
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.events, ["webmail","before","backup","migrate","after","rollout","app","persist"]);
  assert.ok(result.stdout.trim().endsWith("SEMEL_ACTIVATED_B64=" + Buffer.from("SEMEL_ACTIVATED=" + sha).toString("base64")));
  const path = join(result.root,"backups");
  assert.equal(readdirSync(path).length, 1);
  assert.equal(gunzipSync(readFileSync(join(path,readdirSync(path)[0]))).toString(), "SELECT 1;\n");
});
for (const [fail, last] of Object.entries({webmail:"webmail",mismatch:"before",dump:"backup",empty:"backup",migrate:"migrate",
  incomplete:"after",rollout:"rollout",app:"app",health:"app"})) {
  test("stop without release receipt on " + fail, t => {
    const result = fixture(t)(fail);
    assert.notEqual(result.status, 0);
    assert.equal(result.events.at(-1), last, result.stderr);
    assert.doesNotMatch(result.stdout, /SEMEL_ACTIVATED_B64=/);
    if (last === "backup") assert.deepEqual(readdirSync(join(result.root,"backups")), []);
  });
}

for (const fail of ["", "rollout"]) {
  test("signed pair links " + (fail ? "both revert" : "both advance"), { skip:process.platform === "win32" }, t => {
    const result = fixture(t, {changed:true})(fail);
    assert.equal(result.status, fail ? 1 : 0, result.stderr);
    assert.ok(result.events.includes("rollout"));
    for (const suffix of [".apk","-client.apk"]) {
      const link = join(result.root,"downloads/mobile","latest" + suffix);
      assert.equal(readlinkSync(link), "releases/" + (fail ? prior : sha) + suffix);
    }
  });
}

const counterProbe = rollout.split("wait_mailbox() {")[1].split("node -e '")[1].split("'; then")[0];
for (const [head, post, payload, pass] of [
  [204, 200, '{"generation":1,"info":0,"contact":2}', true],
  [501, 200, '{}', false], [204, 502, 'private', false],
  [204, 200, '{"generation":1,"info":0,"contact":-1}', false],
  [204, 200, 'not-json', false],
]) {
  test("mailbox check " + head + "/" + post + " " + payload, async () => {
    const requests = [];
    const http = {request(options, respond) {
      assert.equal(options.socketPath, "/bridge/mail.sock");
      requests.push(options.method);
      return Object.assign(new EventEmitter(), {end(body) {
        if (body) assert.deepEqual(JSON.parse(body), {action:"inboxNotices"});
        respond(Object.assign(Readable.from(body ? [payload] : []), {statusCode:body ? post : head}));
      }});
    }};
    const outcome = await new Promise(resolve => {
      runInNewContext(counterProbe, {require:()=>http, Buffer, process:{exit:()=>resolve(false)},
        setTimeout:()=>1, clearTimeout:()=>resolve(true)});
    });
    assert.equal(outcome, pass);
    assert.deepEqual(requests, head === 204 ? ["HEAD","POST"] : ["HEAD"]);
  });
}
