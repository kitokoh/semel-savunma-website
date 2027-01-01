import { TRPCError } from "@trpc/server";

const repo = "kitokoh/semel-savunma-website";
const base = "https://api.github.com/repos/" + repo;
const tagPattern = /^v\d{4}\.\d{2}\.\d{2}-[1-9]\d{0,14}$/;
const shaPattern = /^[0-9a-f]{40}$/;
const workflow = "ci.yml";
const runPattern = /^github-run:([1-9]\d{0,15})$/;

type Target = { tag: string; commit: string };
type Dispatch = { status: "running" | "failed" | "requested"; detail: string };

export function dispatchConfigured() {
  return process.env.NODE_ENV === "production" && shaPattern.test(process.env.COMMIT_SHA ?? "") &&
    !!process.env.SEMEL_RELEASE_DISPATCH_TOKEN?.trim();
}

function github(path: string, body?: object) {
  if (!dispatchConfigured()) throw new TRPCError({code:"PRECONDITION_FAILED",message:"RELEASE_DISPATCH_DISABLED"});
  return fetch(base + path, {
    method: body ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2026-03-10",
      "Content-Type": "application/json",
      "User-Agent": "Semel-Release-Control",
      Authorization: "Bearer " + process.env.SEMEL_RELEASE_DISPATCH_TOKEN!.trim(),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

// Resolve the tag itself, never a similarly named branch. Annotated tags
// have their own SHA, which is different from the release commit.
async function tagCommit(tag: string) {
  const response = await github("/git/ref/tags/" + tag);
  if (!response.ok) return null;
  const ref = await response.json();
  if (ref.ref !== "refs/tags/" + tag) return null;
  let object = ref.object;
  if (object?.type === "tag" && typeof object.sha === "string" && shaPattern.test(object.sha)) {
    const annotation = await github("/git/tags/" + object.sha);
    if (!annotation.ok) return null;
    const data = await annotation.json();
    if (data.tag !== tag || data.sha !== object.sha) return null;
    object = data.object;
  }
  return object?.type === "commit" ? object.sha : null;
}

// Uncached check for the exact selection before reserving a deployment.
// Tag resolution is checked again inside the workflow against expected_commit.
export async function verifyReleaseSelection(target: Target) {
  if (!dispatchConfigured()) throw new TRPCError({code:"PRECONDITION_FAILED",message:"RELEASE_DISPATCH_DISABLED"});
  if (tagPattern.test(target.tag) && shaPattern.test(target.commit) && target.commit !== process.env.COMMIT_SHA) {
    try {
      const [a,b,resolved] = await Promise.all([
        github("/releases/latest"), github("/commits/heads/main"), tagCommit(target.tag),
      ]);
      if(a.ok && b.ok && resolved === target.commit) {
        const [release,main] = await Promise.all([a.json(),b.json()]);
        if(release.tag_name === target.tag && release.draft === false && release.prerelease === false &&
            main.sha === target.commit) return;
      }
    } catch { /* Never forward GitHub errors or authorization headers to the browser. */ }
  }
  throw new TRPCError({code:"PRECONDITION_FAILED",message:"RELEASE_NOT_ELIGIBLE"});
}

export async function dispatchRelease(target: Target): Promise<Dispatch> {
  if(!dispatchConfigured() || !tagPattern.test(target.tag) || !shaPattern.test(target.commit) ||
      target.commit === process.env.COMMIT_SHA) return {status:"failed",detail:"release-invalid"};
  try {
    const response = await github("/actions/workflows/" + workflow + "/dispatches", {
      ref: target.tag, inputs:{deploy_production:true,confirm_tag:target.tag,expected_commit:target.commit},
    });
    if([400,401,403,404,422].includes(response.status)) return {status:"failed",detail:"github-rejected"};
    if(response.status === 200) {
      const data = await response.json();
      if(Number.isSafeInteger(data.workflow_run_id) && data.workflow_run_id > 0)
        return {status:"running",detail:"github-run:"+data.workflow_run_id};
    }
  } catch { /* A timeout can occur after GitHub has already started the job. */ }
  // Preserve the active unique lock until a human has reconciled the run.
  return {status:"requested",detail:"github-unconfirmed"};
}

export async function readDispatchResult(row:{status:string;action:string;detail:string|null;commitSha:string|null;tag:string|null}) {
  const run = row.detail?.match(runPattern)?.[1];
  if(!run || row.action!=="deploy" || row.status!=="running" || !dispatchConfigured() ||
     !row.commitSha || !row.tag || !tagPattern.test(row.tag) || !shaPattern.test(row.commitSha)) return null;
  try {
    const response = await github("/actions/runs/" + run);
    if (!response.ok) return null;
    const job = await response.json();
    if (String(job.id)!==run || job.event!=="workflow_dispatch" || job.run_attempt!==1 ||
        job.head_sha!==row.commitSha || job.repository?.full_name!==repo || job.path!==".github/workflows/"+workflow ||
        job.status!=="completed") return null;
    if(job.conclusion==="success") {
      // Do not report success on a server which is still serving the previous revision.
      return process.env.COMMIT_SHA===row.commitSha && process.env.APP_VERSION===row.tag ? "succeeded" as const : null;
    }
    if(["cancelled","failure","timed_out","action_required","startup_failure"].includes(job.conclusion))
      return "failed" as const;
  } catch { /* A temporary outage must not unlock a second deployment. */ }
  return null;
}
