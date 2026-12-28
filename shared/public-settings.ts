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
