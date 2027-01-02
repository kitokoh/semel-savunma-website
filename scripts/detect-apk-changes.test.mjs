import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { decideApk } from "./detect-apk-changes.mjs";

const workflow = `jobs:
  build-and-test:
    steps:
      - run: echo web
  build-android:
    name: Android
    needs: [build-and-test]
    if: true
    runs-on: ubuntu-latest
    steps:
      - run: flutter build apk
  deploy-vps:
    steps:
      - run: echo deploy
      - run: unzip -t stock.apk
`;
const router = `import { router, adminProcedure, publicProcedure } from "./_core/trpc";
import { localDraft } from "./services/local-mail-draft";
import { mailboxRouter } from "./mailbox";
const authRouter = router({ me: publicProcedure.query(() => null) });
const integrationsRouter = router({
  localMailDraft: adminProcedure.mutation(() => localDraft("bonjour")),
  status: adminProcedure.query(() => ({ firebase: false })),
});
const appRouter = router({
  auth: authRouter,
  integrations: integrationsRouter,
  mailbox: mailboxRouter,
});
export { appRouter };
`;

function repo(t) {
  const cwd = mkdtempSync(join(tmpdir(), "semel-apk-policy-"));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));
  const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const update = (files, message = "fixture") => {
    for (const [name, content] of Object.entries(files)) {
      const path = join(cwd, name);
      if (content === null) rmSync(path);
      else { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, content); }
    }
    git("add", "--all");
    git("commit", "-qm", message);
    return git("rev-parse", "HEAD");
  };
  git("init", "-q", "-b", "main");
  git("config", "core.autocrlf", "false");
  git("config", "user.name", "CI Fixture");
  git("config", "user.email", "ci-fixture@example.test");
  const old = update({
    "mobile/lib/app.dart": "void main() {}",
    "mobile/ios/Runner/Info.plist": "ios",
    "shared/mobile.ts": "export const protocol = 1;",
    "server/routers.ts": router,
    "server/_core/auth.ts": "export const auth = 1;",
    "server/mailbox.ts": "export const box = 1;",
    ".github/workflows/ci.yml": workflow,
    "package.json": '{"dependencies":{"@trpc/server":"1","react":"1"}}',
  });
  const decision = (current, options = {}) => decideApk({ cwd, current, before: old, event: "push", ...options });
  return { cwd, git, old, update, decision };
}

test("the Mailbox admin UI, attachments, bridge and tests do not compile Android on PR or push", t => {
  const { update, decision } = repo(t);
  const now = update({
    "client/src/pages/admin/AdminMailbox.tsx": "Fixture unified heading",
    "client/src/pages/admin/AdminDashboard.tsx": "Fixture heading",
    "scripts/mail_bridge.py": "mail only",
    "server/mailbox.ts": "export const box=2;",
    "shared/mailboxAttachments.ts": "mail only",
    "shared/mail-draft-preferences.ts": "preferences only",
    "server/routers.test.ts": "fixture admin regression",
  });
  assert.equal(decision(now).apk, false);
  assert.equal(decision(now, { event: "pull_request" }).apk, false);
});

test("only known admin-only router operations are projected out of compatibility", t => {
  const { update, decision, old } = repo(t);
  const adminOnly = update({
    "server/routers.ts": router.replace('localDraft("bonjour")', 'localDraft("salut")')
      .replace('import { localDraft }', 'import { localDraft, localStatus }')
      .replace("  status: adminProcedure", "  localMailDraftStatus: adminProcedure.query(() => localStatus()),\n  status: adminProcedure"),
  });
  assert.equal(decision(adminOnly).apk, false);
  const auth = update({ "server/routers.ts": router.replace("() => null", "() => ({ id: 1 })") });
  assert.equal(decision(auth, { before: adminOnly }).apk, true);
  const differentGuard = update({ "server/routers.ts": router.replace("localMailDraft: adminProcedure", "localMailDraft: publicProcedure") });
  assert.equal(decision(differentGuard, { before: old }).apk, true);
  const malformed = update({ "server/routers.ts": "const x = router({" });
  assert.equal(decision(malformed).apk, null);
});

test("the isolated administration Communication center stays web-only", t => {
  const { update, decision } = repo(t);
  const now = update({
    "server/routers.ts": router.replace('const authRouter', 'import { adminCommunicationRouter } from "./admin-communication";\nconst authRouter')
      .replace("  mailbox: mailboxRouter,", "  mailbox: mailboxRouter,\n  communication: adminCommunicationRouter,"),
    "server/admin-communication.ts": "protected router",
    "server/admin-communication-storage.ts": "no mobile contract",
    "server/admin-communication-probes.ts": "internal transport probes",
    "shared/admin-communication.ts": "fixed text and input types",
    "client/src/pages/admin/AdminCommunication.tsx": "admin only",
    "scripts/mail_bridge.py": "mailbox transport probe",
  });
  assert.equal(decision(now).apk, false);
});

test("native files, auth/shared paths and schema changes are still gated", t => {
  const { old, update, decision } = repo(t);
  const ios = update({ "mobile/ios/Runner/Info.plist": "changed" });
  assert.equal(decision(ios).apk, false);
  let last = ios;
  for (const path of ["mobile/lib/app.dart", "shared/mobile.ts", "server/_core/auth.ts", "drizzle/migrations/9999_native.sql"]) {
    const now = update({ [path]: "compatibility fixture" }, path);
    assert.equal(decision(now, { before: last }).apk, true);
    last = now;
  }
  assert.equal(decision(last, { before: old }).apk, true);
});

test("web dependencies and unrelated workflow edits differ from APK build/toolchain inputs", t => {
  const { update, decision } = repo(t);
  const now = update({
    "package.json": '{"dependencies":{"@trpc/server":"1","react":"2"}}',
    "pnpm-lock.yaml": "lock only",
    ".github/workflows/ci.yml": workflow.replace("echo web", "echo lint web").replace("    if: true", "    if: false"),
  });
  assert.equal(decision(now).apk, false);
  const workflowChange = update({ ".github/workflows/ci.yml": workflow.replace("flutter build apk", "flutter build apk --flavor stock") });
  assert.equal(decision(workflowChange, { before: now }).apk, true);
  const apiDependency = update({ "package.json": '{"dependencies":{"@trpc/server":"2","react":"2"}}' });
  assert.equal(decision(apiDependency, { before: workflowChange }).apk, true);
  const transfer = update({ ".github/workflows/ci.yml": workflow.replace("stock.apk", "stock-new.apk") });
  assert.equal(decision(transfer, { before: apiDependency }).apk, true);
  const rollout = update({ "scripts/rollout.sh": "changed artifact policy" });
  assert.equal(decision(rollout, { before: transfer }).apk, true);
  assert.equal(decision(update({ "scripts/activate-release.sh": "changed pair activation" }), { before: rollout }).apk, true);
});

test("production release and dispatch retain only the real verified unchanged APK source", t => {
  const { old, git, update, decision } = repo(t);
  git("tag", "v2026.12.20-1", old);
  const mobile = update({ "mobile/lib/app.dart": "void main() { print('new'); }" });
  git("tag", "-am", "version", "v2026.12.20-2", mobile);
  const web = update({ "client/src/pages/admin/AdminMailbox.tsx": "new layout" });
  git("tag", "v2026.12.20-3", web); // scheduled target, not a previously deployed APK
  for (const event of ["release", "workflow_dispatch"]) {
    assert.equal(decision(web, { event, production: true, deployed: old }).apk, true);
    assert.deepEqual(decision(web, { event, production: true, deployed: mobile }),
      { apk: false, retained: mobile, reason: "no Android or mobile compatibility change" });
    assert.equal(decision(web, { event, production: true, deployed: "" }).apk, null);
    assert.equal(decision(web, { event, production: true, deployed: "", forced: true }).apk, true);
    assert.equal(decision(web, { event, production: true, deployed: mobile, forced: true }).apk, true);
    assert.equal(decision(web, { event, production: true, deployed: old, requireRetain: true }).apk, null);
    assert.equal(decision(web, { event, production: true, deployed: mobile, forced: true, requireRetain: true }).apk, null);
    assert.equal(decision(web, { event, production: true, deployed: mobile, requireRetain: true }).apk, false);
    assert.deepEqual(decision(web, { event, production: false }),
      { apk: false, retained: "", reason: "no Android or mobile compatibility change" });
  }
});

test("explicit retain_apk web-only deployment keeps the published APK pair even when mobile changed", t => {
  const { old, git, update, decision } = repo(t);
  git("tag", "v2026.12.20-1", old);
  const mobile = update({ "mobile/lib/app.dart": "void main() { print('new'); }" });
  git("tag", "-am", "version", "v2026.12.20-2", mobile);
  const web = update({ "client/src/pages/admin/AdminMailbox.tsx": "new layout" });
  const opts = { event: "workflow_dispatch", production: true, deployed: mobile, retainApk: true };
  assert.deepEqual(decision(web, opts),
    { apk: false, retained: mobile, reason: "explicit web-only deployment retaining the published APK pair" });
  // The older published binary really does predate the change under mobile/.
  assert.equal(decision(web, { ...opts, deployed: old }).retained, old);
  for (const conflict of [{ forced: true }, { requireRetain: true }, { production: false }, { event: "release" }]) {
    const result = decision(web, { ...opts, deployed: old, ...conflict });
    assert.equal(result.apk, null);
    assert.equal(result.retained, "");
  }
  assert.equal(decision(web, { ...opts, deployed: old, retainApk: false }).apk, true);
  // Without the explicit flag the mobile change still blocks a web-only release.
  assert.equal(decision(web, { ...opts, deployed: old, retainApk: false, requireRetain: true }).apk, null);
  // The flag never waives a missing or unverified deployed pair.
  assert.equal(decision(web, { ...opts, deployed: "" }).apk, null);
  assert.equal(decision(web, { ...opts, deployed: "000" }).apk, null);
  // It is a production-only path: a push/PR comparison is unchanged.
  assert.equal(decision(web, { before: old, retainApk: true }).apk, true);
});

test("first release, invalid hashes and divergent histories never waive Android validation", t => {
  const { old, update, decision, git } = repo(t);
  const web = update({ "client/src/pages/admin/AdminMailbox.tsx": "new layout" });
  git("tag", "v2026.12.20-1", web);
  assert.equal(decision(web, { event: "release" }).apk, null);
  assert.equal(decision(web, { event: "release", production: true, deployed: "000" }).apk, null);
  assert.equal(decision("HEAD").apk, null);
  assert.equal(decision(web, { before: "0".repeat(40) }).apk, null);
  git("checkout", "-qb", "unrelated", old);
  const other = update({ "docs/fixture.md": "other branch" });
  assert.equal(decision(web, { before: other }).apk, null);
  assert.equal(decision(web, { event: "release", production: true, deployed: other }).apk, null);
});

test("renaming a mobile input into a web-only path is still a native deletion", t => {
  const { update, decision } = repo(t);
  const now = update({ "mobile/lib/app.dart": null, "client/src/app.dart": "void main() {}" });
  assert.equal(decision(now).apk, true);
});

// Fixtures reproduce the tracked bytes, including the existing CRLF Compose
// file, independently of the developer's Windows checkout preferences.
function fixtureSource(path) {
  const text = readFileSync(new URL("../" + path, import.meta.url), "utf8");
  return path === "docker-compose.production.yml" ? text : text.replaceAll("\r\n", "\n");
}
const caddyOrigin = () => fixtureSource("Caddyfile.production");
// Use the exact previously reviewed file for historical retention checks.
// A change to attachment routing must be evaluated as a new compatibility change.
const mailboxCaddy = () => execFileSync(
  "git", ["cat-file", "blob", "4f33a677614a2996fd60e914095a68a8eee95fd1"],
  { cwd: new URL("../", import.meta.url), encoding: "utf8" },
);
const historicalAliasCaddy = () => execFileSync(
  "git", ["cat-file", "blob", "9aecf3c03ff42ef5ffd18710df6a7b9901c022b1"],
  { cwd: new URL("../", import.meta.url), encoding: "utf8" },
);

test("the production edge delegates neutral redirects to the app", () => {
  const block = caddyOrigin().split("semelsavunma.com, www.semelsavunma.com {\n")[1]?.split("\n}")[0];
  assert.ok(block);
  assert.match(block, /^  reverse_proxy app:3000$/m);
  assert.doesNotMatch(block, /informational_alias|\bredir\b/);
});

test("the exact informational redirect retains Android artifacts from either reviewed base", t => {
  const { git, update, decision } = repo(t);
  const config = historicalAliasCaddy();
  const mailboxCap = mailboxCaddy();
  const activeApkBase = mailboxCap.replace(/^# Apply only to Mailbox[\s\S]*?^}\n\n/m, "").replaceAll("  import mailbox_upload_limit\n","");
  const retained = update({"Caddyfile.production":activeApkBase});
  assert.equal(git("rev-parse",retained+":Caddyfile.production"),"c24e1059b0855e8bd73485b6831be051dd2e25d0");
  const previous = update({"Caddyfile.production":mailboxCap});
  assert.equal(git("rev-parse",previous+":Caddyfile.production"),"4f33a677614a2996fd60e914095a68a8eee95fd1");
  const staged = update({"Caddyfile.production":config});
  for (const baseline of [retained, previous]) {
    assert.equal(decision(staged, { event: "release", production: true, deployed: baseline, requireRetain: true }).apk,false);
  }
  const widened = update({"Caddyfile.production":config.replace("gizlilik-ve-guvenlik|","urunler|gizlilik-ve-guvenlik|")});
  assert.equal(decision(widened,{before:staged}).apk,true);
  assert.equal(decision(widened, { event: "release", production: true, deployed: retained, requireRetain: true }).apk,null);
});

test("only exact reviewed Mailbox upload limits retain Android artifacts", t => {
  const { git, update, decision } = repo(t);
  const newCaddy = mailboxCaddy();
  const oldCaddy = newCaddy.replace("max_size 7800000","max_size 3500000");
  assert.match(newCaddy, /mailbox_send path_regexp mailbox_send \^\/trpc\//);
  assert.equal(newCaddy.split(oldCaddy.replace("max_size 3500000","max_size 7800000")).length, 2);
  const source = update({"Caddyfile.production":oldCaddy});
  assert.equal(git("rev-parse",source+":Caddyfile.production"),"f7076fbaeb6302912c1a809ca5f27983f464a323");
  const upgraded = update({"Caddyfile.production":newCaddy});
  assert.equal(git("rev-parse",upgraded+":Caddyfile.production"),"4f33a677614a2996fd60e914095a68a8eee95fd1");
  assert.equal(decision(upgraded,{before:source}).apk,false);
  const nativeProxyChange = update({"Caddyfile.production":newCaddy.replace("mailbox[.]send","mobile[.]latest")});
  assert.equal(decision(nativeProxyChange,{before:upgraded}).apk,true);
  assert.equal(decision(nativeProxyChange,{before:source,requireRetain:true}).apk,null);
});

test("a new protected web drafting provider stays web-only; shared integration runtime edits do not", t => {
  const { update, decision } = repo(t);
  const webProvider = update({
    "server/services/cloud-mail-draft-routes.ts": "export const verifiedAdminOnlyProvider = 1;",
    "server/routers.ts": router.replace("  status: adminProcedure", "  cloudMailDraft: adminProcedure.mutation(() => null),\n  status: adminProcedure"),
  });
  assert.equal(decision(webProvider).apk, false);
  const sharedSettings = update({ "server/services/integration-settings.ts": "export const changedRuntime = true;" });
  assert.equal(decision(sharedSettings, { before: webProvider }).apk, true);
});

const reviewed55Blobs = new Map([
  ["server/routers.ts", "4d7145aa0a326ecba0e2ad3f3c59afb534af949a"],
  ["server/services/integration-settings.ts", "f3df94bc408c0904b792f9f03b94248d35af7281"],
  ["server/_core/index.ts", "df02a038f6523a71c2f80b9abd40e11931fc5470"],
  ["docker-compose.production.yml", "3b65e9ad3d0d4b87579bc4140dfd42306de2dc72"],
]);
const readHistoricalBlob = blob => execFileSync("git", ["cat-file", "blob", blob], {
  cwd: new URL("../", import.meta.url), encoding: "utf8",
});
function readReviewed55(path) {
  const blob = reviewed55Blobs.get(path);
  // #55 and its tree are ancestors of this lot. Resolve its exact fixtures
  // from Git history rather than accidentally retesting the newest admin edits.
  return blob
    ? readHistoricalBlob(blob)
    : fixtureSource(path);
}
test("exact monitoring integration keeps Android; any other shared/core/provider revision is guarded", t => {
  const { update, decision } = repo(t);
  const read = readReviewed55;
  const index = "server/_core/index.ts";
  const routers = "server/routers.ts";
  const compose = "docker-compose.production.yml";
  const registry = "server/services/integration-settings.ts";
  const provider = "server/sentry-monitoring-envelope.ts";
  const files = Object.fromEntries([
    index, routers, compose, registry, provider, "server/sentry-monitoring.ts",
    "server/sentry-monitoring-router.ts", "server/sentry-monitoring-store.ts",
    "server/admin-posthog-health.ts", "server/services/posthog-health.ts",
  ].map(path => [path, read(path)]));
  const baseline = update({
    [index]: files[index].replace(/^import \{ (?:startPosthogHealthWorker|enqueueSentrySignal) \}.+\n/gm, "")
      .replace(/    onError\(\{ error \}\) \{\n      if \(error\.code === "INTERNAL_SERVER_ERROR"\) enqueueSentrySignal\("apiInternal"\);\n    \},\n/, "")
      .replace('server.once("listening", startPosthogHealthWorker);\n', ""),
    [routers]: files[routers].replace(/^import \{ (?:posthogMonitoringRouter|sentryMonitoringRouter) \}.+\n/gm, "")
      .replace(/^  (?:posthogMonitoring: posthogMonitoringRouter|sentryMonitoring: sentryMonitoringRouter),\n/gm, ""),
    [compose]: files[compose].replace(/^      (?:SENTRY_MONITORING_EGRESS|SEMEL_POSTHOG_HEALTH_ALLOWED):[^\r\n]+\r?\n/gm, ""),
    [registry]: files[registry].replace(' | "monitoring.sentry" | "monitoring.posthog"', ""),
  });
  const staged = update(files);
  assert.equal(decision(staged, { before: baseline, requireRetain: true }).apk, false);
  for (const [path, source] of [
    [index, files[index].replace("apiInternal", "someOtherCode")],
    [routers, files[routers].replace("  auth: authRouter,", "  auth: adminRouter,")],
    [compose, files[compose].replace("SENTRY_MONITORING_EGRESS:-off", "SENTRY_MONITORING_EGRESS:-on")],
    [registry, files[registry] + "\nexport const unrelatedChange = true;\n"],
    [provider, files[provider] + "\nexport const unrelatedChange = true;\n"],
  ]) {
    assert.notEqual(source, files[path], path);
    const drift = update({ ...files, [path]: source });
    assert.equal(decision(drift, { before: baseline, requireRetain: true }).apk, null, path);
  }
});

test("only this exact internal editorial, signature, and inbound board lot retains the prior Android pair", t => {
  const { update, decision } = repo(t);
  const routers = "server/routers.ts";
  const registry = "server/services/integration-settings.ts";
  const storage = "server/admin-interface-labels-store.ts";
  const inbound = "server/admin-inbound-requests.ts";
  const files = Object.fromEntries([
    routers, registry, storage, inbound, "server/admin-interface-labels-router.ts",
    "shared/admin-interface-labels.ts", "shared/mailboxSignatures.ts", "shared/admin-inbound-requests.ts",
  ].map(path => [path, path === routers
    ? readHistoricalBlob("5a77bbf36c45b4911a98aae5a0353a0d9c4d400e")
    : path === registry
    // Freeze the registry reviewed with the inbound board, before catalogue.openai.
    ? readHistoricalBlob("3093602c4917bf549911fb9e2d9e5928336d6e1c")
    : fixtureSource(path)]));
  const inventoryRouter = fixtureSource(routers);
  const baseline = update({ [routers]: readReviewed55(routers), [registry]: readReviewed55(registry) });
  const reviewed = update(files);
  const production = { event: "release", production: true, deployed: baseline, requireRetain: true };
  assert.equal(decision(reviewed, production).apk, false);
  // A new service provider is not covered by the historical exception.
  const catalogue = update({ ...files, [registry]: readHistoricalBlob("8c16bb946e2aab050a3e9df15f48f70eccae6425") });
  assert.equal(decision(catalogue, production).apk, null);
  assert.equal(decision(catalogue, { ...production, requireRetain: false }).apk, true);
  const inventory = update({ ...files, [routers]: inventoryRouter });
  assert.equal(decision(inventory, production).apk, null);
  assert.equal(decision(inventory, { ...production, requireRetain: false }).apk, true);
  for (const [path, source] of [
    [routers, files[routers].replace("  inboundRequests: inboundRequestsRouter,", "  inboundRequests: authRouter,")],
    [registry, files[registry] + "\nexport const unauditedRegistryChange = true;\n"],
    [storage, files[storage] + "\nexport const unauditedStorageChange = true;\n"],
    [inbound, files[inbound] + "\nexport const unauditedInboundChange = true;\n"],
  ]) {
    assert.notEqual(source, files[path], path);
    const drift = update({ ...files, [path]: source });
    assert.equal(decision(drift, production).apk, null, path);
  }
});

test("the shorthand catalogue baseline requires both Android builds", t => {
  const { update, decision } = repo(t);
  const path = "server/routers.ts";
  const before = update({ [path]: readHistoricalBlob("b74fc72b753d2200bfdc7ce0124569ac4973e1d1") });
  const current = update({ [path]: fixtureSource(path) });
  assert.equal(decision(current, { before }).apk, true);
  assert.equal(decision(current, { before, requireRetain: true }).apk, null);
});

test("only byte-exact admin TED changes are allowed to retain mobile builds", t => {
  const { update, decision } = repo(t);
  const historical = {
    "server/_core/index.ts": "df02a038f6523a71c2f80b9abd40e11931fc5470",
    "server/routers.ts": "5a77bbf36c45b4911a98aae5a0353a0d9c4d400e",
    "docker-compose.production.yml": "3b65e9ad3d0d4b87579bc4140dfd42306de2dc72",
  };
  const baseline = update(Object.fromEntries(Object.entries(historical)
    .map(([path, blob]) => [path, readHistoricalBlob(blob)])));
  // Reproduce the reviewed transition, even after unrelated server changes.
  // The live entry point is checked separately against the same strict policy.
  const approved = {
    "server/_core/index.ts": "decc4edc5ba3036d0ae37ebef76e09231272e225",
    "server/routers.ts": "95a5b03d3723ffea65a31e1608d7050dc33df211",
    "docker-compose.production.yml": "a98d2bbe4fea62a3c4fe01abaade39ac56edba11",
    "server/admin-agriculture-ted.ts": "6ac7c5ac9e44c8630fe4702a4fb1580f5dd28cdb",
    "server/services/civilian-agriculture-ted.ts": "b8c82c8e9c4742374c5032e5bef881d89ef12413",
    "server/services/civilian-agriculture-ted-runner.ts": "7cd098bfdb432056c939c7dab828b01920691f28",
  };
  const files = Object.fromEntries(Object.entries(approved)
    .map(([path, blob]) => [path, readHistoricalBlob(blob)]));
  const reviewed = update(files);
  const opts = { event: "release", production: true, deployed: baseline, requireRetain: true };
  assert.equal(decision(reviewed, opts).apk, false);
  const entry = "server/_core/index.ts";
  const current = fixtureSource(entry);
  if (current !== files[entry]) {
    const changed = update({ ...files, [entry]: current });
    assert.equal(decision(changed, opts).apk, null);
    assert.equal(decision(changed, { ...opts, requireRetain: false }).apk, true);
  }
  const mounted = update({ ...files, "docker-compose.production.yml": fixtureSource("docker-compose.production.yml") });
  assert.equal(decision(mounted, opts).apk, null);
  assert.equal(decision(mounted, { ...opts, requireRetain: false }).apk, true);
  for (const [path, source] of Object.entries(files)) {
    // Changing any exact transition must preserve the conservative fallback.
    // Use meaningful shared router drift, not a comment removed by esbuild.
    const drifted = path === "server/routers.ts"
      ? source.replace("  auth: authRouter,", "  auth: adminRouter,")
      : source + "\n# unaudited content drift\n";
    assert.notEqual(drifted, source);
    const drift = update({ ...files, [path]: drifted });
    assert.equal(decision(drift, opts).apk, null, path);
  }
});

test("only the reviewed civilian TED weekday runner retains Android from existing or absent baselines", t => {
  const { old, update, decision } = repo(t);
  const path = "server/services/civilian-agriculture-ted-runner.ts";
  const previousSource = readHistoricalBlob("b5a9503fd947065db58d15dab08f512d4c8dc9c4");
  const scheduledSource = readHistoricalBlob("7cd098bfdb432056c939c7dab828b01920691f28");
  const previous = update({ [path]: previousSource });
  const scheduled = update({ [path]: scheduledSource });
  const production = { production: true, event: "release", requireRetain: true };
  assert.equal(decision(previous, { ...production, deployed: old }).apk, false);
  assert.equal(decision(scheduled, { ...production, deployed: old }).apk, false);
  assert.equal(decision(scheduled, { event: "pull_request", before: previous }).apk, false);
  const changed = update({ [path]: scheduledSource.replace("const ISTANBUL_HOUR = 5;", "const ISTANBUL_HOUR = 4;") });
  assert.notEqual(changed, scheduled);
  for (const base of [old, previous, scheduled]) {
    assert.equal(decision(changed, { event: "pull_request", before: base }).apk, true);
    assert.equal(decision(changed, { ...production, deployed: base }).apk, null);
  }
  const scheduledAgain = update({ [path]: scheduledSource });
  assert.equal(decision(scheduledAgain, { event: "pull_request", before: changed }).apk, true);
});

test("only the exact VDS preflight workflow and its helper retain the existing Android pair", t => {
  const { update, decision } = repo(t);
  const ci = ".github/workflows/ci.yml";
  const helper = "scripts/semel-docker-preflight.sh";
  const updated = execFileSync("git", ["cat-file", "blob", "94138d256019beddf0f3c6001e430571e498b99e"],
    { cwd: new URL("../", import.meta.url), encoding: "utf8" });
  const probe = fixtureSource(helper);
  const production = { event: "release", production: true, requireRetain: true };
  for (const blob of [
    "709baea4b3285086a07910e9792997af7487155d", "af0c0293568f1819b379d963ae42af4a83a471d5",
  ]) {
    const previous = execFileSync("git", ["cat-file", "blob", blob], {
      cwd: new URL("../", import.meta.url), encoding: "utf8",
    });
    const base = update({ [ci]: previous });
    const exact = update({ [ci]: updated, [helper]: probe });
    assert.equal(decision(exact, { ...production, deployed: base }).apk, false);
    const signing = update({ [ci]: fixtureSource(ci) });
    assert.equal(decision(signing, { ...production, deployed: base }).apk, null);
    assert.equal(decision(signing, { ...production, deployed: base, requireRetain: false }).apk, true);
    update({ [ci]: updated });
    const changed = update({ [helper]: probe + "\n# unaudited helper drift\n" });
    assert.equal(decision(changed, { ...production, deployed: base }).apk, null);
    const missing = update({ [helper]: null });
    assert.equal(decision(missing, { ...production, deployed: base }).apk, null);
    const revised = update({ [ci]: updated.replace("Fresh check on the same trusted mount", "Different unreviewed workflow"), [helper]: probe });
    assert.equal(decision(revised, { ...production, deployed: base }).apk, null);
    update({ [helper]: null });
  }
});

test("the .com cutover blocks web-only releases until Android is rebuilt", t => {
  const { git, update, decision } = repo(t);
  const serving = "server/_core/serve.ts";
  const seo = "server/seo.ts";
  const proxy = "Caddyfile.production";
  const source = fixtureSource;
  const readHistorical = blob => execFileSync("git", ["cat-file", "blob", blob], {
    cwd: new URL("../", import.meta.url), encoding: "utf8",
  });
  const oldCaddy = historicalAliasCaddy();
  const retained = update({ [serving]: readHistorical("2a7bddbeaf8da393c03370d4349d52364327e88f"), [proxy]: oldCaddy });
  // The original redirect's exception is byte-exact. A later contact edit
  // must not silently redefine which historical transition was reviewed.
  const approvedPolicy = readHistorical("b7192e660c2074b459eeb216a0605c866dc7c01e");
  const exact = update({ [serving]: source(serving), [seo]: approvedPolicy, [proxy]: mailboxCaddy() });
  const opts = { event: "release", production: true, deployed: retained, requireRetain: true };
  assert.notEqual(git("rev-parse", exact + ":" + serving), "113cce6ef1f155b5305050f351b87468fd0f2da2");
  const webOnly = decision(exact, opts);
  assert.equal(webOnly.apk, null);
  assert.match(webOnly.reason, /web-only release cannot build Android/);
  const protectedDownloads = update({ [proxy]: source(proxy) });
  assert.equal(decision(protectedDownloads, opts).apk, null);
  assert.equal(decision(protectedDownloads, {before:exact}).apk, true);
  const livePolicy = source(seo);
  if (livePolicy !== approvedPolicy) {
    const current = update({ [seo]: livePolicy, [proxy]: mailboxCaddy() });
    assert.equal(decision(current, opts).apk, null);
  }
  const otherPolicy = update({ [seo]: approvedPolicy + "\n// unreviewed path list\n", [proxy]: mailboxCaddy() });
  assert.equal(decision(otherPolicy, opts).apk, null);
  const otherRule = update({ [seo]: approvedPolicy, [serving]: source(serving) + "\n// unreviewed shared route\n" });
  assert.equal(decision(otherRule, opts).apk, null);
  const oldEdge = update({ [serving]: source(serving), [proxy]: oldCaddy });
  assert.equal(decision(oldEdge, opts).apk, null);
});
