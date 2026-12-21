const REPOSITORY = "kitokoh/semel-savunma-website";
const CACHE_MS = 5 * 60_000;

export type LatestRelease = {
  tag: string;
  url: string;
  publishedAt: string | null;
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
      !release.tag_name.trim() ||
      release.html_url !== `https://github.com/${REPOSITORY}/releases/tag/${encodeURIComponent(release.tag_name)}`
    ) {
      cached = { value: null, expiresAt: Date.now() + 60_000 };
      return null;
    }
    const value: LatestRelease = {
      tag: release.tag_name,
      url: release.html_url,
      publishedAt:
        typeof release.published_at === "string" ? release.published_at : null,
    };
    cached = { value, expiresAt: Date.now() + CACHE_MS };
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
  mainRequest = readMainRevision().then((sha) => {
    mainCache = { sha, expiresAt: Date.now() + (sha ? CACHE_MS : 60_000) };
    return sha;
  }).finally(() => { mainRequest = undefined; });
  return mainRequest;
}

async function readMainRevision(): Promise<string | null> {
  try {
    const response = await fetch(
      `https://api.github.com/repos/${REPOSITORY}/git/ref/heads/main`,
      {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "Semel-Savunma-Admin" },
        signal: AbortSignal.timeout(4_000),
      },
    );
    if (!response.ok) return null;
    const ref = await response.json() as { ref?: unknown; object?: { type?: unknown; sha?: unknown } } | null;
    const sha = ref?.object?.sha;
    return ref?.ref === "refs/heads/main" && ref.object?.type === "commit" &&
      typeof sha === "string" && /^[0-9a-f]{40}$/.test(sha) ? sha : null;
  } catch {
    return null;
  }
}
