import { afterEach, expect, it, vi } from "vitest";
import { getLatestRelease } from "./github-release";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetModules();
});

it("reads the latest public release without exposing deployment credentials", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        tag_name: "v2026.12.16-8",
        html_url:
          "https://github.com/kitokoh/semel-savunma-website/releases/tag/v2026.12.16-8",
        published_at: "2026-12-16T13:00:00Z",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
  vi.stubGlobal("fetch", fetchMock);

  await expect(getLatestRelease()).resolves.toEqual({
    tag: "v2026.12.16-8",
    url: "https://github.com/kitokoh/semel-savunma-website/releases/tag/v2026.12.16-8",
    publishedAt: "2026-12-16T13:00:00Z",
  });
  expect(fetchMock).toHaveBeenCalledOnce();
  expect(fetchMock.mock.calls[0][0]).toBe(
    "https://api.github.com/repos/kitokoh/semel-savunma-website/releases/latest",
  );
  expect(fetchMock.mock.calls[0][1]).not.toHaveProperty("headers.Authorization");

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
