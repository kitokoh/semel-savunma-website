import { expect, test } from "vitest";
import { CONSENT_VERSION, readConsentFromCookie as parseConsent } from "@/lib/cookieConsent";
import { cookieConsentCopy, cookieConsentPresentation } from "./CookieConsent";
import { gizlilik } from "@/content/legal-gizlilik";
const now = Date.UTC(2026, 0, 2);
const choice = { version: CONSENT_VERSION, savedAt: now - 1000, analytics: false, marketing: false };
const cookie = (value: unknown) => "semel_cookie_consent=" + encodeURIComponent(JSON.stringify(value));
test("accept and reject are explicit equally versioned choices", () => {
  expect(parseConsent(cookie(choice), now)).toEqual(choice);
  expect(parseConsent(cookie({...choice,analytics:true,marketing:true}), now)).toMatchObject({analytics:true,marketing:true});
  expect(parseConsent(cookie({...choice,analytics:true,marketing:false}), now)).toMatchObject({analytics:true,marketing:false});
});
test("malformed, missing, future, stale and older policy choices are rejected", () => {
  for (const value of [{...choice,version:CONSENT_VERSION-1},{...choice,savedAt:now+1},{...choice,savedAt:now-180*86400000},{...choice,analytics:"yes"},null]) {
    expect(parseConsent(cookie(value), now)).toBeNull();
  }
  expect(parseConsent("", now)).toBeNull();
});
test("stored choice keeps a preference shortcut, while a fresh choice displays notice", () => {
  expect(cookieConsentPresentation(false,true,true)).toBe("shortcut");
  expect(cookieConsentPresentation(true,false,true)).toBe("notice");
});

test("analytics copy accurately describes the disabled provider in all six locales", () => {
  const disabledCopy = {
    tr: "devre dışı", fr: "désactivée", en: "disabled",
    ar: "معطّلة", ru: "отключена", uk: "вимкнена",
  };
  for (const [locale, disabled] of Object.entries(disabledCopy)) {
    const body = gizlilik[`body${locale[0].toUpperCase()}${locale.slice(1)}` as keyof typeof gizlilik];
    expect(Array.isArray(body)).toBe(true);
    expect(JSON.stringify(body)).toContain(disabled);
    expect(JSON.stringify(body)).not.toContain("Google Analytics");
    expect(cookieConsentCopy(locale).analyticsText).toContain(disabled);
    expect(cookieConsentCopy(locale).analyticsText).not.toContain("Google Analytics");
  }
});
