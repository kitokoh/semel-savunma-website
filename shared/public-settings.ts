/** Shared validation for public verification codes and Google review links. */

export const VERIFICATION_CODE_PATTERN = /^[A-Za-z0-9_-]{8,200}$/;

export function normalizeVerificationCode(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return "";
  return VERIFICATION_CODE_PATTERN.test(trimmed) ? trimmed : null;
}

const GOOGLE_REVIEW_HOSTS = new Set(["google.com", "www.google.com", "g.page", "maps.app.goo.gl"]);

export function safeGoogleReviewUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (!GOOGLE_REVIEW_HOSTS.has(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Liens de distribution de l'application client, choisis dans Admin → Réglages. */
export const MOBILE_STORE_SETTING_KEYS = ["mobile.playStoreUrl", "mobile.appStoreUrl"] as const;

const PLAY_STORE_HOSTS = new Set(["play.google.com"]);
const APP_STORE_HOSTS = new Set(["apps.apple.com", "itunes.apple.com"]);

export function safeMobileStoreUrl(
  value: string | null | undefined,
  store: "play" | "ios",
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const hosts = store === "play" ? PLAY_STORE_HOSTS : APP_STORE_HOSTS;
    if (!hosts.has(url.hostname)) return null;
    if (store === "play") {
      const ids = url.searchParams.getAll("id");
      if (url.pathname !== "/store/apps/details" || ids.length !== 1 || ids[0] !== "com.semelsavunma.client") return null;
    } else if (!/^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id[1-9]\d{5,13}\/?$/i.test(url.pathname)) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function resolveMobileStoreLinks(settings: Record<string, string | undefined> | undefined) {
  return {
    playStoreUrl: safeMobileStoreUrl(settings?.["mobile.playStoreUrl"], "play"),
    appStoreUrl: safeMobileStoreUrl(settings?.["mobile.appStoreUrl"], "ios"),
  };
}
