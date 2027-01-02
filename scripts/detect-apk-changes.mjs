import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { transformSync } from "esbuild";

const SHA = /^[0-9a-f]{40}$/;
const releaseTag = /^v\d{4}\.\d{2}\.\d{2}-[1-9]\d*$/;
const workflow = ".github/workflows/ci.yml";
const router = "server/routers.ts";
const appDependencies = [
  "@hono/node-server", "@hono/trpc-server", "@neondatabase/serverless", "@trpc/server",
  "bcryptjs", "drizzle-orm", "hono", "jose", "pg", "superjson", "zod",
];
const adminRouterProps = new Set([
  "localMailDraftStatus", "cloudMailDraftStatus", "cloudMailProviderSettings",
  "updateCloudMailProvider", "mailDraftPreferences", "saveMailDraftPreferences",
  "cloudMailDraft", "localMailDraft", "productionBackupStatus", "setProductionBackupEnabled",
]);
const adminImports = new Set([
  "./mailbox", "./admin-communication", "./services/cloud-mail-draft", "./services/cloud-mail-draft-settings",
  "./services/local-mail-draft", "./services/mail-draft-preferences",
  "./services/production-backups", "../shared/mail-draft-preferences",
]);
// Exact reviewed transitions for this Mailbox extension. The shared
// Firebase credential reader keeps its default behavior; only the dedicated
// maildraft rows request tolerance. The proxy change is mailbox.send-only,
// and the compose change adds only drafting variables. Do not extend this
// exception to other revisions of any of these shared files.
// The deployed APK source has an older, already-reviewed workflow. Keep
// that byte-exact history edge, but require BOTH the reviewed workflow and
// its read-only helper. Any other edition requesting this helper fails closed.
const vdsPreflightHelper = "scripts/semel-docker-preflight.sh";
const vdsPreflightSource = "e6a04649708d14f78bcc055bbdb52f7bba06a32f";
const vdsPreflightWorkflow = "94138d256019beddf0f3c6001e430571e498b99e";
const vdsPreflightPriorWorkflows = new Set([
  "709baea4b3285086a07910e9792997af7487155d",
  "af0c0293568f1819b379d963ae42af4a83a471d5",
]);
const reviewedWebOnly = new Map([
  [workflow, [
    "709baea4b3285086a07910e9792997af7487155d", "af0c0293568f1819b379d963ae42af4a83a471d5",
  ]],
  ["scripts/rollout.sh", [
    "28263d986e96ec705f7876b6dca0680ba4fee7cf", "d0d71e0f625846bdad22de0d5ae9124073b184c1",
  ]],
  ["server/services/integration-settings.ts", [
    "82b9e5ad0daecd424c568696df5746670e15d0c9", "cf8a92ef39ab62b1af21be63190f84e6505018ee",
  ]],
  ["docker-compose.production.yml", [
    "fe1456f1f39cf15ccc6a398a6645593580db4b9d", "21b273d8d01d31775a5810d9f13beee7a0dd4f3e",
  ]],
]);
// Deployed APKs can still point to the older build revision, so compare
// either audited prior Caddy blob to the exact updated Mailbox-only cap.
const reviewedCaddyTransitions = new Set([
  // Remove the ineffective edge alias rules; the exact web handler below owns the redirects.
  "9aecf3c03ff42ef5ffd18710df6a7b9901c022b1:4f33a677614a2996fd60e914095a68a8eee95fd1",
  // Privacy/data-protection redirects on the secondary .com host only.
  "c24e1059b0855e8bd73485b6831be051dd2e25d0:9aecf3c03ff42ef5ffd18710df6a7b9901c022b1",
  "4f33a677614a2996fd60e914095a68a8eee95fd1:9aecf3c03ff42ef5ffd18710df6a7b9901c022b1",
  "c24e1059b0855e8bd73485b6831be051dd2e25d0:f7076fbaeb6302912c1a809ca5f27983f464a323",
  "c24e1059b0855e8bd73485b6831be051dd2e25d0:4f33a677614a2996fd60e914095a68a8eee95fd1",
  "f7076fbaeb6302912c1a809ca5f27983f464a323:4f33a677614a2996fd60e914095a68a8eee95fd1",
]);
// The latest integration-settings revision only extends the admin-only
// TypeScript provider union; shared Firebase/OAuth runtime code is unchanged.
const reviewedMailProviderTypeTransitions = new Set([
  "82b9e5ad0daecd424c568696df5746670e15d0c9:a90b5db0ff19ef745b2db42c7a9538c662da063d",
  "cf8a92ef39ab62b1af21be63190f84e6505018ee:a90b5db0ff19ef745b2db42c7a9538c662da063d",
]);
// An exact-byte review, not a general exemption for shared server paths.
// The public API wire behavior is unchanged: an internal error may enqueue one
// fixed code asynchronously; both external gates default off. New admin
// router namespaces and backend modules are pinned to these reviewed blobs.
const reviewedMonitoringTransitions = new Map([
  ["server/_core/index.ts", new Set([
    "49b680766ae3e26cf0e22aaba511059b1a97fd10:df02a038f6523a71c2f80b9abd40e11931fc5470",
  ])],
  ["server/routers.ts", new Set([
    "1b5f5d3110310dd337ac54b6f4d8a2a8c925e471:4d7145aa0a326ecba0e2ad3f3c59afb534af949a",
    "ce16019d11801ef5bb1a99d1593d149e616b3510:4d7145aa0a326ecba0e2ad3f3c59afb534af949a",
  ])],
  ["docker-compose.production.yml", new Set([
    "fe1456f1f39cf15ccc6a398a6645593580db4b9d:3b65e9ad3d0d4b87579bc4140dfd42306de2dc72",
    "21b273d8d01d31775a5810d9f13beee7a0dd4f3e:3b65e9ad3d0d4b87579bc4140dfd42306de2dc72",
  ])],
  ["server/services/integration-settings.ts", new Set([
    "82b9e5ad0daecd424c568696df5746670e15d0c9:f3df94bc408c0904b792f9f03b94248d35af7281",
    "a90b5db0ff19ef745b2db42c7a9538c662da063d:f3df94bc408c0904b792f9f03b94248d35af7281",
  ])],
  ["server/admin-posthog-health.ts", new Set([":e4e06500c8accc1ba85701a1cdfebf9b4d99841c"])],
  ["server/services/posthog-health.ts", new Set([":b916408f13ad33aa55be62ea7cdfa84c39fcdb3d"])],
  ["server/sentry-monitoring.ts", new Set([":46baa96c44e7b6fce5c61b609080328d3ac55389"])],
  ["server/sentry-monitoring-envelope.ts", new Set([":22014979d62b83d119e695219ad128a064c6aa72"])],
  ["server/sentry-monitoring-router.ts", new Set([":344f7b5e54f80cfceeb8539150a081ca1121934b"])],
  ["server/sentry-monitoring-store.ts", new Set([":fc7b9f66f5f16e3f49a9bbd3cb6cee8087b8614e"])],
]);
// Separately reviewed next admin lot, anchored to the retained APK, the
// currently published web source, or merged #55. Only these exact blobs
// register internal case/label endpoints or add isolated signature settings.
const reviewedAdminEditorialTransitions = new Map([
  ["server/routers.ts", new Set([
    "1b5f5d3110310dd337ac54b6f4d8a2a8c925e471:5a77bbf36c45b4911a98aae5a0353a0d9c4d400e",
    "ce16019d11801ef5bb1a99d1593d149e616b3510:5a77bbf36c45b4911a98aae5a0353a0d9c4d400e",
    "4d7145aa0a326ecba0e2ad3f3c59afb534af949a:5a77bbf36c45b4911a98aae5a0353a0d9c4d400e",
  ])],
  ["server/services/integration-settings.ts", new Set([
    "82b9e5ad0daecd424c568696df5746670e15d0c9:3093602c4917bf549911fb9e2d9e5928336d6e1c",
    "a90b5db0ff19ef745b2db42c7a9538c662da063d:3093602c4917bf549911fb9e2d9e5928336d6e1c",
    "f3df94bc408c0904b792f9f03b94248d35af7281:3093602c4917bf549911fb9e2d9e5928336d6e1c",
  ])],
  ["server/admin-interface-labels-router.ts", new Set([":250db2c3e2d1b4fa558d20af584df29050662e6c"])],
  ["server/admin-interface-labels-store.ts", new Set([":02d0adf8f091f08c65b345cb637a892d3dc98521"])],
  ["shared/admin-interface-labels.ts", new Set([":0136232d22926afc73141e20a307e0927b996713"])],
  ["shared/mailboxSignatures.ts", new Set([":50c0905d01dbcb44249aa771267251ac5fb51595"])],
  ["server/admin-inbound-requests.ts", new Set([":b43a04210d870bc06f33fef0e9cdd960a3f75053"])],
  ["shared/admin-inbound-requests.ts", new Set([":d9c9b958fb3ec681927513bb40ff7888affcc2e1"])],
]);
// This exact web-admin-only TED lot starts a default-off civil notice worker,
// registers only its admin namespace and passes one default-off environment
// flag. Keep both the current web base and the verified retained-APK base.
// Any future modification to these shared runtime files is classified anew.
const reviewedAgricultureTedTransitions = new Map([
  ["server/_core/index.ts", new Set([
    "49b680766ae3e26cf0e22aaba511059b1a97fd10:decc4edc5ba3036d0ae37ebef76e09231272e225",
    "df02a038f6523a71c2f80b9abd40e11931fc5470:decc4edc5ba3036d0ae37ebef76e09231272e225",
  ])],
  ["server/routers.ts", new Set([
    "1b5f5d3110310dd337ac54b6f4d8a2a8c925e471:95a5b03d3723ffea65a31e1608d7050dc33df211",
    "5a77bbf36c45b4911a98aae5a0353a0d9c4d400e:95a5b03d3723ffea65a31e1608d7050dc33df211",
  ])],
  ["docker-compose.production.yml", new Set([
    "fe1456f1f39cf15ccc6a398a6645593580db4b9d:a98d2bbe4fea62a3c4fe01abaade39ac56edba11",
    "3b65e9ad3d0d4b87579bc4140dfd42306de2dc72:a98d2bbe4fea62a3c4fe01abaade39ac56edba11",
  ])],
  ["server/admin-agriculture-ted.ts", new Set([":6ac7c5ac9e44c8630fe4702a4fb1580f5dd28cdb"])],
  ["server/services/civilian-agriculture-ted.ts", new Set([":b8c82c8e9c4742374c5032e5bef881d89ef12413"])],
  ["server/services/civilian-agriculture-ted-runner.ts", new Set([
    ":b5a9503fd947065db58d15dab08f512d4c8dc9c4",
    // Exact weekday Istanbul schedule; historical web and absent retained-APK baselines.
    "b5a9503fd947065db58d15dab08f512d4c8dc9c4:7cd098bfdb432056c939c7dab828b01920691f28",
    ":7cd098bfdb432056c939c7dab828b01920691f28",
  ])],
]);
const adminOnlyFiles = new Set([
  "server/admin-communication.ts", "server/admin-communication-probes.ts",
  "server/admin-communication-storage.ts", "server/admin-communication-worker.ts", "shared/admin-communication.ts",
  "server/mailbox.ts", "server/blog.ts", "server/blog-router.ts", "server/seo.ts",
  "server/services/local-mail-draft.ts", "server/services/cloud-mail-draft.ts",
  "server/services/cloud-mail-draft-settings.ts", "server/services/cloud-mail-draft-routes.ts",
  "server/services/mail-draft-preferences.ts",
  "server/services/production-backups.ts", "shared/mail-draft-preferences.ts",
  "shared/mailAI.ts", "shared/mailboxAttachments.ts", "shared/template-features.json",
]);

function runner(cwd) {
  return (...args) => execFileSync("git", args, {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 32 * 1024 * 1024,
  });
}
function isCommit(git, value) {
  if (!SHA.test(value ?? "") || /^0+$/.test(value)) return false;
  try { return git("rev-parse", "--verify", value + "^{commit}").trim() === value; }
  catch { return false; }
}
function isAncestor(git, a, b) {
  try { git("merge-base", "--is-ancestor", a, b); return true; }
  catch { return false; }
}
function previousRelease(git, current) {
  for (const tag of git("tag", "--merged", current, "--sort=-version:refname").trim().split("\n")) {
    if (!releaseTag.test(tag)) continue;
    const base = git("rev-parse", "--verify", "refs/tags/" + tag + "^{commit}").trim();
    if (base !== current && isCommit(git, base) && isAncestor(git, base, current)) return base;
  }
  return "";
}
function normalizeRouter(source) {
  return transformSync(source, { loader: "ts", format: "esm", logLevel: "silent" }).code;
}
function skipAdminProps(source, name, canSkip) {
  // esbuild emits simple property identifiers at exactly two spaces. Do
  // not try to project dynamic properties, spreads or multiline templates.
  const pattern = new RegExp("^const " + name + " = router\\(\\{\\n([\\s\\S]*?)^\\}\\);$", "gm");
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) return undefined;
  const match = matches[0];
  const body = match[1];
  if (body.includes(String.fromCharCode(96))) return undefined;
  const props = [...body.matchAll(/^  ([a-zA-Z_][a-zA-Z_0-9]*): /gm)];
  if (props[0]?.index !== 0 || body.split("\n").some(line =>
    /^  \S/.test(line) && !/^  (?:[a-zA-Z_][a-zA-Z_0-9]*: |[})\]])/.test(line))) return undefined;
  const kept = props.map((property, i) => {
    const chunk = body.slice(property.index, props[i + 1]?.index ?? body.length);
    return canSkip(property[1], chunk.slice(property[0].length)) ? "" : chunk;
  }).join("");
  const offset = match.index + match[0].indexOf(body);
  return source.slice(0, offset) + kept + source.slice(offset + body.length);
}
function routerProjection(source) {
  // Type-only edits do not enter the mobile protocol. Compare canonical JS
  // after removing only known, independently scoped admin Mailbox/backup
  // handlers. A parser failure or unfamiliar router shape forces Android.
  let projected = skipAdminProps(normalizeRouter(source), "integrationsRouter",
    (name, value) => adminRouterProps.has(name) && /^(adminProcedure|superAdminProcedure)\b/.test(value));
  if (!projected) return undefined;
  projected = skipAdminProps(projected, "appRouter", (name, value) =>
    (name === "mailbox" && /^mailboxRouter,?\s*$/.test(value)) ||
    (name === "communication" && /^adminCommunicationRouter,?\s*$/.test(value)));
  if (!projected) return undefined;
  const all = [...projected.matchAll(/^import \{ ([^\n]+) \} from "([^"\n]+)";$/gm)]
    .filter(match => adminImports.has(match[2]));
  const outsideImports = all.reduce((code, match) => code.replace(match[0], ""), projected);
  for (const match of all) {
    // Preserve any known import still referenced by a shared/mobile handler.
    const localNames = match[1].split(", ").map(item => item.split(" as ").at(-1));
    if (localNames.every(name => /^\w+$/.test(name) && !new RegExp("\\b" + name + "\\b").test(outsideImports))) {
      projected = projected.replace(match[0], "");
    }
  }
  return normalizeRouter(projected);
}

function androidRecipe(source) {
  const body = source.match(/^  build-android:\r?\n([\s\S]*?)(?=^  [\w-]+:\r?$|(?![\s\S]))/m)?.[1];
  const deploy = source.match(/^  deploy-vps:\r?\n([\s\S]*?)(?=^  [\w-]+:\r?$|(?![\s\S]))/m)?.[1];
  if (!body || !deploy || !/^    runs-on:/m.test(body) || !/^    steps:/m.test(body)) return undefined;
  // Keep the entire build recipe and runner environment, not just Flutter
  // files. Scheduling expressions for the Android job don't enter the APK.
  const build = body.replace(/^    (?:name|needs|if):[^\r\n]*(?:\r?\n)/gm, "");
  // A behavior change to APK artifact transfer, validation or activation is
  // mobile-related even if Android source stays the same. Unrelated web build
  // steps do not enter this projection.
  const publish = deploy.split(/\r?\n/).filter(line => /apk|android|keystore/i.test(line)).join("\n");
  return build.replaceAll("\r\n", "\n") + "\n" + publish;
}

function compatibilityChange(path, read, blob) {
  // 1c89067 used a shorthand appRouter property. Its baseline cannot be
  // projected by the strict parser. Always rebuild when leaving that router.
  if (path === router && blob(path, false) === "b74fc72b753d2200bfdc7ce0124569ac4973e1d1") return true;
  // This byte-exact change only redirects listed informational GET/HEAD URLs on the .com aliases.
  // Retain Android only with the corresponding known Caddy configuration
  // and the original SEO blob or its reviewed robots sitemap-only revision.
  if (path === "server/_core/serve.ts")
    return blob(path, false) !== "2a7bddbeaf8da393c03370d4349d52364327e88f" ||
      blob(path, true) !== "113cce6ef1f155b5305050f351b87468fd0f2da2" ||
      !["b7192e660c2074b459eeb216a0605c866dc7c01e", "5e6741598400d2505b8fa345183e48a8dead9c7a"].includes(blob("server/seo.ts", true)) ||
      blob("Caddyfile.production", true) !== "4f33a677614a2996fd60e914095a68a8eee95fd1";
  if (path === "Caddyfile.production")
    return !reviewedCaddyTransitions.has(blob(path, false) + ":" + blob(path, true));
  if (reviewedMonitoringTransitions.get(path)?.has(blob(path, false) + ":" + blob(path, true))) return false;
  if (reviewedAdminEditorialTransitions.get(path)?.has(blob(path, false) + ":" + blob(path, true))) return false;
  if (reviewedAgricultureTedTransitions.get(path)?.has(blob(path, false) + ":" + blob(path, true))) return false;
  if (path === vdsPreflightHelper) {
    return blob(path, false) !== "" || blob(path, true) !== vdsPreflightSource ||
      blob(workflow, true) !== vdsPreflightWorkflow;
  }
  if (path === workflow && (
    blob(path, false) === vdsPreflightWorkflow || blob(path, true) === vdsPreflightWorkflow ||
    read(path, true).includes(vdsPreflightHelper)
  )) {
    return !vdsPreflightPriorWorkflows.has(blob(path, false)) ||
      blob(path, true) !== vdsPreflightWorkflow || blob(vdsPreflightHelper, true) !== vdsPreflightSource;
  }
  const audited = reviewedWebOnly.get(path);
  if (audited && audited.every((expected, index) => expected === blob(path, !!index))) return false;
  if (path === "server/services/integration-settings.ts" &&
      reviewedMailProviderTypeTransitions.has(blob(path, false) + ":" + blob(path, true))) return false;
  if (path === workflow || path === router || path === "package.json") {
    const before = read(path, false);
    const after = read(path, true);
    let project;
    if (path === workflow) project = androidRecipe;
    if (path === router) project = routerProjection;
    if (path === "package.json") project = source => {
      const deps = JSON.parse(source).dependencies ?? {};
      return JSON.stringify(appDependencies.map(key => deps[key]));
    };
    const a = project(before);
    const b = project(after);
    if (a === undefined || b === undefined) throw new Error("Unsupported contract/build layout");
    return a !== b;
  }
  if (/^mobile\/(?:README\.md|ios\/)/.test(path)) return false;
  if (path.startsWith("mobile/")) return true;
  if (["scripts/activate-release.sh", "scripts/sign-android.sh", "scripts/android-artifact.mjs", "scripts/android_manifests.py"].includes(path)) return true;
  if (/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(path) || adminOnlyFiles.has(path)) return false;
  // The Flutter apps call the shared auth, data, inventory, support, storage,
  // media and push APIs. New/unclassified API or schema changes remain guarded.
  return /^(?:server\/|drizzle\/|shared\/|\.github\/workflows\/(?:android|mobile)[^/]*\.)/.test(path) || audited !== undefined;
}

export function decideApk({ cwd, current, before, event, deployed, production, forced, requireRetain, retainApk }) {
  const block = reason => ({ apk: null, retained: "", reason });
  const build = reason => requireRetain ? block("web-only release cannot build Android: " + reason)
    : { apk: true, retained: "", reason };
  const git = runner(cwd);
  try {
    if (!isCommit(git, current)) return block("invalid target revision");
    if (retainApk && (production || event === "workflow_dispatch") &&
        (!production || event !== "workflow_dispatch" || forced || requireRetain)) {
      return block("retain_apk requires an explicit production deployment without other Android options");
    }
    if (forced) return build("explicit Android rebuild");
    let base;
    if (production) {
      if (!["release", "workflow_dispatch"].includes(event) || !isCommit(git, deployed)) {
        return block("no verified deployed APK pair in repository history");
      }
      base = deployed;
    } else if (event === "release" || event === "workflow_dispatch") {
      base = previousRelease(git, current);
    } else if (event === "push" || event === "pull_request") {
      base = before;
    } else {
      return block("unrecognized CI event");
    }
    if (!isCommit(git, base) || !isAncestor(git, base, current)) return block("no valid prior release or event commit to compare");
    // Explicit web-only deployment: keep the already published APK pair even
    // when mobile/ changed. No Android build is triggered and no APK is
    // regenerated; the retained pair is re-verified on the VDS before and
    // after activation by the workflow.
    if (retainApk && production) {
      return { apk: false, retained: base, reason: "explicit web-only deployment retaining the published APK pair" };
    }
    const changes = git("diff", "--name-only", "--no-renames", "-z", base, current, "--").split("\0").filter(Boolean);
    const read = (path, target) => git("show", (target ? current : base) + ":" + path);
    const blob = (path, target) => {
      try { return git("rev-parse", "--verify", (target ? current : base) + ":" + path).trim(); }
      catch { return ""; }
    };
    if (changes.some(path => compatibilityChange(path, read, blob))) return build("native source or mobile compatibility change");
    return { apk: false, retained: production ? base : "", reason: "no Android or mobile compatibility change" };
  } catch {
    return block("comparison could not be verified");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = decideApk({
    cwd: process.cwd(), current: process.env.APK_CURRENT, before: process.env.APK_BEFORE,
    event: process.env.GITHUB_EVENT_NAME, deployed: process.env.APK_DEPLOYED,
    production: process.env.APK_PRODUCTION === "true", forced: process.env.APK_FORCE === "true",
    requireRetain: process.env.APK_REQUIRE_RETAIN === "true",
    retainApk: process.env.APK_RETAIN_APK === "true",
  });
  if (result.apk === null) {
    console.error("::error::Android decision could not be verified: " + result.reason +
      ". No APK will be compiled or replaced. Restore the verified APK pair or compare against a valid Git revision." +
      " For an intentional first publication or approved Android replacement, use force_android or [rebuild-android].");
    process.exitCode = 1;
  } else {
    console.error("Android decision: " + result.reason);
    console.log("apk=" + result.apk);
    console.log("retained=" + result.retained);
  }
}
