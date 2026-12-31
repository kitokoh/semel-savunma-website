export const CONSENT_COOKIE = "semel_cookie_consent";
// Change this when optional purposes or providers change: old choices are asked again.
export const CONSENT_VERSION = 3;
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

export type Consent = {
  version: number;
  analytics: boolean;
  marketing: boolean;
  /** Date du choix, conservée comme preuve avec la version de la politique. */
  savedAt: number;
  /** Random, first-party receipt. Never the account ID. A general opt-in cannot create it. */
  activityReceipt?: string;
};

export function parseConsent(raw: string | null | undefined, now = Date.now()): Consent | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(decodeURIComponent(raw)) as Partial<Consent>;
    if (value.version !== CONSENT_VERSION) return null;
    if (typeof value.analytics !== "boolean" || typeof value.marketing !== "boolean") return null;
    if (!Number.isFinite(value.savedAt)) return null;
    const savedAt = value.savedAt as number;
    if (savedAt > now || now - savedAt >= CONSENT_MAX_AGE_SECONDS * 1000) return null;
    const receipt = value.activityReceipt;
    const linked = value.analytics && typeof receipt === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(receipt);
    return { version: CONSENT_VERSION, analytics: value.analytics, marketing: value.marketing, savedAt,
      ...(linked ? { activityReceipt: receipt } : {}) };
  } catch {
    return null;
  }
}

export function createConsent(choice: { analytics: boolean; marketing: boolean }, now = Date.now()): Consent {
  return { version: CONSENT_VERSION, analytics: choice.analytics === true, marketing: choice.marketing === true, savedAt: now };
}

export function consentCookieHeader(consent: Consent, secure: boolean): string {
  return `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(consent))}; Path=/; Max-Age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** Lit le cookie de preuve : version, choix et date. */
export function readConsentFromCookie(cookie: string, now = Date.now()): Consent | null {
  const raw = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE}=`))
    ?.slice(CONSENT_COOKIE.length + 1);
  return parseConsent(raw, now);
}
