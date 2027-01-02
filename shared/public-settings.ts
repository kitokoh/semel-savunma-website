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

/** Liens de distribution des applications Client et Stock, choisis dans Admin → Réglages. */
export const MOBILE_STORE_SETTING_KEYS = ["mobile.playStoreUrl", "mobile.appStoreUrl", "mobile.stockAppStoreUrl"] as const;
export const IOS_CLIENT_SETTING_KEY = "mobile.appStoreUrl";
export const IOS_STOCK_SETTING_KEY = "mobile.stockAppStoreUrl";

const PLAY_STORE_HOSTS = new Set(["play.google.com"]);
const APP_STORE_HOSTS = new Set(["apps.apple.com", "itunes.apple.com"]);
const TESTFLIGHT_HOSTS = new Set(["testflight.apple.com"]);

export type MobileIosStoreKind = "appStore" | "testFlight";

function parseIosUrl(value: string): { url: string; kind: MobileIosStoreKind } | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (url.search || url.hash) return null;
    if (APP_STORE_HOSTS.has(url.hostname)) {
      if (!/^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id[1-9]\d{5,13}\/?$/i.test(url.pathname)) return null;
      return { url: url.toString(), kind: "appStore" };
    }
    if (TESTFLIGHT_HOSTS.has(url.hostname)) {
      if (!/^\/join\/[A-Za-z0-9]{6,32}\/?$/.test(url.pathname)) return null;
      return { url: url.toString(), kind: "testFlight" };
    }
    return null;
  } catch {
    return null;
  }
}

export function iosStoreKind(value: string | null | undefined): MobileIosStoreKind | null {
  return value ? parseIosUrl(value)?.kind ?? null : null;
}

/** A country prefix, translated slug or trailing slash does not change an app. */
export function iosDestinationId(value: string | null | undefined): string | null {
  const parsed = value && parseIosUrl(value);
  if (!parsed) return null;
  const last = new URL(parsed.url).pathname.split("/").filter(Boolean).at(-1)!;
  return parsed.kind === "appStore" ? "app:" + last.slice(2) : "beta:" + last;
}

export function safeMobileStoreUrl(
  value: string | null | undefined,
  store: "play" | "ios",
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (store === "ios") return parseIosUrl(trimmed)?.url ?? null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return null;
    if (!PLAY_STORE_HOSTS.has(url.hostname)) return null;
    const ids = url.searchParams.getAll("id");
    if (url.pathname !== "/store/apps/details" || ids.length !== 1 || ids[0] !== "com.semelsavunma.client") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function resolveMobileStoreLinks(settings: Record<string, string | undefined> | undefined) {
  const iosClientUrl = safeMobileStoreUrl(settings?.[IOS_CLIENT_SETTING_KEY], "ios");
  const configuredStockUrl = safeMobileStoreUrl(settings?.[IOS_STOCK_SETTING_KEY], "ios");
  return {
    playStoreUrl: safeMobileStoreUrl(settings?.["mobile.playStoreUrl"], "play"),
    appStoreUrl: iosClientUrl,
    // Un lien déjà attribué au Client n'est jamais réutilisé pour Stock.
    stockAppStoreUrl: iosDestinationId(configuredStockUrl) !== iosDestinationId(iosClientUrl) ? configuredStockUrl : null,
  };
}
