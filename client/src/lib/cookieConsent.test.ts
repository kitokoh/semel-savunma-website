import { describe, expect, it } from "vitest";
import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE_SECONDS,
  CONSENT_VERSION,
  consentCookieHeader,
  createConsent,
  parseConsent,
  readConsentFromCookie,
} from "./cookieConsent";

describe("cookie consent proof", () => {
  it("stores version, explicit choices and date in the consent cookie", () => {
    const saved = createConsent({ analytics: false, marketing: false }, 1_800_000_000_000);
    expect(saved).toEqual({ version: CONSENT_VERSION, analytics: false, marketing: false, savedAt: 1_800_000_000_000 });
    const header = consentCookieHeader(saved, true);
    expect(header).toContain(CONSENT_COOKIE + "=");
    expect(header).toContain("Max-Age=" + CONSENT_MAX_AGE_SECONDS);
    expect(header).toContain("SameSite=Lax");
    expect(header).toContain("; Secure");
    const cookie = header.split(";")[0];
    expect(readConsentFromCookie("app_session=keep; " + cookie, 1_800_000_000_000)).toEqual(saved);
  });

  it("rejects old policy versions, expired proof, future dates and malformed values", () => {
    const now = 1_800_000_000_000;
    const valid = createConsent({ analytics: true, marketing: false }, now);
    const encode = (value: unknown) => encodeURIComponent(JSON.stringify(value));
    expect(parseConsent(encode({ ...valid, version: CONSENT_VERSION - 1 }), now)).toBeNull();
    expect(parseConsent(encode({ ...valid, savedAt: now - CONSENT_MAX_AGE_SECONDS * 1000 }), now)).toBeNull();
    expect(parseConsent(encode({ ...valid, savedAt: now + 1 }), now)).toBeNull();
    expect(parseConsent(encode({ ...valid, analytics: "yes" }), now)).toBeNull();
    expect(parseConsent("not-json", now)).toBeNull();
    expect(parseConsent(encode(valid), now)).toEqual(valid);
  });

  it("treats refusal as a full choice and keeps optional measurement off unless explicitly accepted", () => {
    const refused = createConsent({ analytics: false, marketing: false }, 42);
    expect(refused.analytics).toBe(false);
    expect(refused.marketing).toBe(false);
    expect(parseConsent(encodeURIComponent(JSON.stringify(refused)), 42)?.analytics).toBe(false);
  });
});
