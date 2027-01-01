import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dispatchConfigured, dispatchRelease, readDispatchResult, verifyReleaseSelection } from "./release-dispatch";

const network = vi.fn<typeof fetch>();
const repo = "kitokoh/semel-savunma-website";
const root = "https://api.github.com/repos/" + repo;
const target = { tag: "v2026.12.31-2", commit: "b".repeat(40) };
const release = { tag_name: target.tag, draft: false, prerelease: false };
const row = { action: "deploy", status: "running", commitSha: target.commit, tag: target.tag, detail: "github-run:255" };
const completed = {
  id: 255, path: ".github/workflows/ci.yml", repository: { full_name: repo },
  event: "workflow_dispatch", run_attempt: 1, head_sha: target.commit, status: "completed", conclusion: "success",
};
const json = (value: unknown) => Response.json(value);
const tagRef = (sha: string, type = "commit") => json({ ref: "refs/tags/" + target.tag, object: { sha, type } });

beforeEach(() => {
  vi.stubGlobal("fetch", network.mockReset());
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SEMEL_RELEASE_DISPATCH_TOKEN", "test-only");
  vi.stubEnv("COMMIT_SHA", "a".repeat(40));
  vi.stubEnv("APP_VERSION", "v2026.12.30-1");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("portal release order", () => {
  it.each([["NODE_ENV","development"],["COMMIT_SHA","local"],["SEMEL_RELEASE_DISPATCH_TOKEN"," "]])(
    "blocks both operations when %s is missing or disallowed", async (name, value) => {
      vi.stubEnv(name, value);
      expect(dispatchConfigured()).toBe(false);
      await expect(verifyReleaseSelection(target)).rejects.toThrow("RELEASE_DISPATCH_DISABLED");
      expect((await dispatchRelease(target)).status).toBe("failed");
      expect(network).not.toHaveBeenCalled();
    },
  );
  it.each([{ tag: "main" }, { tag: "v2026.12.31-1/../" }, { commit: "b" }, { commit: "a".repeat(40) }])(
    "rejects invalid or already installed target %o", async change => {
      await expect(verifyReleaseSelection({ ...target, ...change })).rejects.toThrow("RELEASE_NOT_ELIGIBLE");
      expect((await dispatchRelease({ ...target, ...change })).status).toBe("failed");
      expect(network).not.toHaveBeenCalled();
    },
  );
  it.each([
    { draft: true }, { prerelease: true }, { tag_name: "v2026.12.31-3" },
    { main: "c".repeat(40) }, { tagSha: "d".repeat(40) },
  ])("rejects moved or unpublished selections %o", async change => {
    network.mockResolvedValueOnce(json({ ...release, ...change }))
      .mockResolvedValueOnce(json({ sha: change.main ?? target.commit }))
      .mockResolvedValueOnce(tagRef(change.tagSha ?? target.commit));
    await expect(verifyReleaseSelection(target)).rejects.toThrow("RELEASE_NOT_ELIGIBLE");
    expect(network.mock.calls.every(([, args]) => args?.method === "GET")).toBe(true);
  });
  it.each([true, false])("checks both the annotation and its target for annotated tags, valid=%s", async valid => {
    const sha = "d".repeat(40);
    network.mockResolvedValueOnce(json(release)).mockResolvedValueOnce(json({ sha: target.commit }))
      .mockResolvedValueOnce(tagRef(sha, "tag"))
      .mockResolvedValueOnce(json({ sha, tag: valid ? target.tag : "other", object: { type: "commit", sha: target.commit } }));
    if (valid) await expect(verifyReleaseSelection(target)).resolves.toBeUndefined();
    else await expect(verifyReleaseSelection(target)).rejects.toThrow("RELEASE_NOT_ELIGIBLE");
    expect(network.mock.calls[3][0]).toBe(root + "/git/tags/" + sha);
  });
  it("checks the exact branch, tag and published release, then issues a single bound order", async () => {
    network.mockResolvedValueOnce(json(release)).mockResolvedValueOnce(json({ sha: target.commit }))
      .mockResolvedValueOnce(tagRef(target.commit)).mockResolvedValueOnce(json({ workflow_run_id: 255 }));
    await verifyReleaseSelection(target);
    expect(await dispatchRelease(target)).toEqual({ status: "running", detail: "github-run:255" });
    expect(network.mock.calls.map(([url]) => url)).toEqual([
      root + "/releases/latest", root + "/commits/heads/main", root + "/git/ref/tags/" + target.tag,
      root + "/actions/workflows/ci.yml/dispatches",
    ]);
    expect(network.mock.calls.every(([, args]) => args?.redirect === "error")).toBe(true);
    const post = network.mock.calls[3][1];
    expect(post?.method).toBe("POST");
    expect(JSON.parse(String(post?.body))).toEqual({
      ref: target.tag, inputs: { deploy_production: true, confirm_tag: target.tag, expected_commit: target.commit },
    });
    const workflow = readFileSync(".github/workflows/ci.yml", "utf8");
    expect(workflow).toContain('"$GITHUB_SHA" == "$EXPECTED_COMMIT"');
    expect(workflow).toContain('"$(git rev-parse origin/main)" == "$EXPECTED_COMMIT"');
  });
  it("does not retry the POST or return server details after refusal or uncertain delivery", async () => {
    network.mockResolvedValueOnce(new Response("internal details", { status: 403 }))
      .mockRejectedValueOnce(new Error("test-only"))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(json({ workflow_run_id: "unexpected" }))
      .mockResolvedValueOnce(new Response(null, { status: 502 }));
    expect(await dispatchRelease(target)).toEqual({ status: "failed", detail: "github-rejected" });
    for (let i = 0; i < 4; i++)
      expect(await dispatchRelease(target)).toEqual({ status: "requested", detail: "github-unconfirmed" });
    expect(network).toHaveBeenCalledTimes(5);
  });
  it("never polls an untrusted identifier or a terminal decision", async () => {
    for (const patch of [{detail:"github-run:12/3"}, {status:"failed"}, {action:"rollback"}])
      expect(await readDispatchResult({ ...row, ...patch })).toBeNull();
    expect(network).not.toHaveBeenCalled();
  });
  it.each([
    { id: 127 }, { event: "push" }, { path: "different" }, { run_attempt: 2 },
    { head_sha: "a".repeat(40) }, { status: "queued" }, { repository: { full_name: "other/repo" } },
  ])("does not release the lock on inconsistent response %o", async patch => {
    network.mockResolvedValueOnce(json({ ...completed, ...patch, conclusion: "failure" }));
    expect(await readDispatchResult(row)).toBeNull();
  });
  it("records a failed run and requires both the running tag and commit before confirming success", async () => {
    network.mockResolvedValueOnce(json({ ...completed, conclusion:"failure" }));
    expect(await readDispatchResult(row)).toBe("failed");
    network.mockImplementation(async () => json(completed));
    expect(await readDispatchResult(row)).toBeNull();
    vi.stubEnv("COMMIT_SHA", target.commit);
    expect(await readDispatchResult(row)).toBeNull();
    vi.stubEnv("APP_VERSION", target.tag);
    expect(await readDispatchResult(row)).toBe("succeeded");
    expect(network.mock.calls.every(([url]) => url === root + "/actions/runs/255")).toBe(true);
  });
});
