import { expect, it, vi } from "vitest";
import { getLatestRelease } from "./github-release";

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

  vi.unstubAllGlobals();
});
