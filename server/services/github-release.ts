const REPOSITORY = "kitokoh/semel-savunma-website";
const CACHE_MS = 5 * 60_000;

export type LatestRelease = {
  tag: string;
  url: string;
  publishedAt: string | null;
  commit: string | null;
};

let cached: { expiresAt: number; value: LatestRelease | null } | null = null;

/** Public GitHub metadata only; never used to deploy or authenticate. */
export async function getLatestRelease(): Promise<LatestRelease | null> {
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  try {
    const response = await fetch(
      `https://api.github.com/repos/${REPOSITORY}/releases/latest`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Semel-Savunma-Admin",
        },
        signal: AbortSignal.timeout(4_000),
      },
    );
    if (!response.ok) {
      cached = { value: null, expiresAt: Date.now() + 60_000 };
      return null;
    }
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object") {
      cached = { value: null, expiresAt: Date.now() + 60_000 };
      return null;
    }
    const release = payload as Record<string, unknown>;
    if (
      typeof release.tag_name !== "string" ||
      typeof release.html_url !== "string" ||
      !/^v\d{4}\.\d{2}\.\d{2}-[1-9]\d{0,14}$/.test(release.tag_name) ||
      release.draft === true || release.prerelease === true ||
      release.html_url !== `https://github.com/${REPOSITORY}/releases/tag/${encodeURIComponent(release.tag_name)}`
    ) {
      cached = { value: null, expiresAt: Date.now() + 60_000 };
      return null;
    }
    const value: LatestRelease = {
      tag: release.tag_name,
      url: release.html_url,
      commit: await readRevision(`tags/${release.tag_name}`),
      publishedAt:
        typeof release.published_at === "string" ? release.published_at : null,
    };
    cached = { value, expiresAt: Date.now() + (value.commit ? CACHE_MS : 60_000) };
    return value;
  } catch {
    cached = { value: null, expiresAt: Date.now() + 60_000 };
    return null;
  }
}

let mainCache: { expiresAt: number; sha: string | null } | undefined;
let mainRequest: Promise<string | null> | undefined;

// A public, read-only reference. A newer main commit need not have a release.
export async function getMainRevision(): Promise<string | null> {
  if (mainCache && mainCache.expiresAt > Date.now()) return mainCache.sha;
  if (mainRequest) return mainRequest;
  mainRequest = readRevision("heads/main").then((sha) => {
    mainCache = { sha, expiresAt: Date.now() + (sha ? CACHE_MS : 60_000) };
    return sha;
  }).finally(() => { mainRequest = undefined; });
  return mainRequest;
}

type GitObject = { type?: unknown; sha?: unknown };

async function readRevision(ref: "heads/main" | `tags/${string}`): Promise<string | null> {
  try {
    const base = `https://api.github.com/repos/${REPOSITORY}/git`;
    const options = {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "Semel-Savunma-Admin" },
      signal: AbortSignal.timeout(4_000),
    };
    const response = await fetch(`${base}/ref/${ref}`, options);
    if (!response.ok) return null;
    const data = await response.json() as { ref?: unknown; object?: GitObject } | null;
    if (data?.ref !== `refs/${ref}`) return null;
    let target = data.object;
    // An annotated tag points at a tag object, not the source commit.
    // Only follow the validated SHA at the same repository, never a URL from the payload.
    if (ref.startsWith("tags/") && target?.type === "tag" && typeof target.sha === "string" && /^[0-9a-f]{40}$/.test(target.sha)) {
      const annotated = await fetch(`${base}/tags/${target.sha}`, options);
      if (!annotated.ok) return null;
      const tag = await annotated.json() as { tag?: unknown; sha?: unknown; object?: GitObject } | null;
      if (tag?.sha !== target.sha || tag.tag !== ref.slice(5)) return null;
      target = tag.object;
    }
    return target?.type === "commit" && typeof target.sha === "string" &&
      /^[0-9a-f]{40}$/.test(target.sha) ? target.sha : null;
  } catch {
    return null;
  }
}
