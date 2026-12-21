import { afterEach, expect, it, vi } from "vitest";
import { getLatestRelease } from "./github-release";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
});

it("reads the latest public release without exposing deployment credentials", async () => {
  const sha = "a".repeat(40);
  const fetchMock = vi.fn().mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        tag_name: "v2026.12.16-8",
        html_url:
          "https://github.com/kitokoh/semel-savunma-website/releases/tag/v2026.12.16-8",
        published_at: "2026-12-16T13:00:00Z",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  ).mockResolvedValueOnce(Response.json({ ref: "refs/tags/v2026.12.16-8", object: { type: "commit", sha } }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(getLatestRelease()).resolves.toEqual({
    tag: "v2026.12.16-8",
    commit: sha,
    url: "https://github.com/kitokoh/semel-savunma-website/releases/tag/v2026.12.16-8",
    publishedAt: "2026-12-16T13:00:00Z",
  });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls[1][0]).toBe("https://api.github.com/repos/kitokoh/semel-savunma-website/git/ref/tags/v2026.12.16-8");
  expect(fetchMock.mock.calls[1][1]).not.toHaveProperty("headers.Authorization");
  expect(fetchMock.mock.calls[0][0]).toBe(
    "https://api.github.com/repos/kitokoh/semel-savunma-website/releases/latest",
  );
  expect(fetchMock.mock.calls[0][1]).not.toHaveProperty("headers.Authorization");

});

const name = "v2026.12.21-12";
const release = { tag_name: name, html_url: "https://github.com/kitokoh/semel-savunma-website/releases/tag/" + name };
it("reads the commit of an annotated release without following external links", async () => {
  const { getLatestRelease } = await import("./github-release");
  const object = { type:"tag", sha:"1".repeat(40), url:"https://example.org" };
  const commit = "b".repeat(40);
  const mock = vi.fn()
    .mockResolvedValueOnce(Response.json(release))
    .mockResolvedValueOnce(Response.json({ ref: "refs/tags/" + name, object }))
    .mockResolvedValueOnce(Response.json({ tag: name, sha: object.sha, object: {type:"commit", sha:commit} }));
  vi.stubGlobal("fetch", mock);
  await expect(getLatestRelease()).resolves.toMatchObject({tag:name, commit});
  expect(mock.mock.calls[2][0]).toBe("https://api.github.com/repos/kitokoh/semel-savunma-website/git/tags/" + object.sha);
  await expect(getLatestRelease()).resolves.toMatchObject({tag:name, commit});
  expect(mock).toHaveBeenCalledTimes(3);
});

it.each([
  { ref:"refs/heads/main", object:{ type:"commit", sha:"2".repeat(40) } },
  { ref:"refs/tags/" + name, object:{ type:"tag", sha:"../other" } },
  { ref:"refs/tags/" + name, object:{ type:"tree", sha:"2".repeat(40) } },
])("keeps a release visible without claiming a match on an invalid reference", async payload => {
  const { getLatestRelease } = await import("./github-release");
  const mock = vi.fn().mockResolvedValueOnce(Response.json(release)).mockResolvedValueOnce(Response.json(payload));
  vi.stubGlobal("fetch", mock);
  await expect(getLatestRelease()).resolves.toMatchObject({tag:name, commit:null});
  expect(mock).toHaveBeenCalledTimes(2);
});

it("keeps main and published releases independent and caches concurrent reads", async () => {
  const { getMainRevision, getLatestRelease } = await import("./github-release");
  const sha = "e".repeat(40);
  const mock = vi.fn()
    .mockResolvedValueOnce(Response.json({ ref: "refs/heads/main", object: { type: "commit", sha } }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", mock);
  await expect(Promise.all([getMainRevision(), getMainRevision()])).resolves.toEqual([sha, sha]);
  await expect(getLatestRelease()).resolves.toBeNull();
  await expect(getMainRevision()).resolves.toBe(sha);
  expect(mock).toHaveBeenCalledTimes(2);
  expect(mock.mock.calls[0][0]).toBe("https://api.github.com/repos/kitokoh/semel-savunma-website/git/ref/heads/main");
  expect(mock.mock.calls[0][1].headers).toEqual({
    Accept: "application/vnd.github+json", "User-Agent": "Semel-Savunma-Admin",
  });
});

it.each([
  null,
  { ref: "refs/heads/other", object: { type: "commit", sha: "f".repeat(40) } },
  { ref: "refs/heads/main", object: { type: "tag", sha: "a".repeat(40) } },
  { ref: "refs/heads/main", object: { type: "commit", sha: "abc" } },
])("rejects unexpected revisions and retries after the failure cache", async (payload) => {
  const { getMainRevision } = await import("./github-release");
  vi.useFakeTimers({ toFake: ["Date"] });
  const sha = "b".repeat(40);
  const mock = vi.fn()
    .mockResolvedValueOnce(Response.json(payload))
    .mockResolvedValueOnce(Response.json({ ref: "refs/heads/main", object: { type: "commit", sha } }));
  vi.stubGlobal("fetch", mock);
  await expect(getMainRevision()).resolves.toBeNull();
  await expect(getMainRevision()).resolves.toBeNull();
  vi.setSystemTime(Date.now() + 60_001);
  await expect(getMainRevision()).resolves.toBe(sha);
  expect(mock).toHaveBeenCalledTimes(2);
});

it("ignores release links for another repository", async () => {
  const { getLatestRelease } = await import("./github-release");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({
    tag_name: "v2026.12.21-10",
    html_url: "https://github.com/example/other/releases/tag/v2026.12.21-10",
  })));
  await expect(getLatestRelease()).resolves.toBeNull();
});
