import { describe, expect, it } from "vitest";
import {
  normalizeVerificationCode,
  resolveMobileStoreLinks,
  safeGoogleReviewUrl,
  safeMobileStoreUrl,
} from "./public-settings";

describe("public setting validation", () => {
  it("accepts only simple domain verification tokens", () => {
    expect(normalizeVerificationCode("  abcDEF123_-  ")).toBe("abcDEF123_-");
    expect(normalizeVerificationCode("short")).toBeNull();
    expect(normalizeVerificationCode('abc" /><script>')).toBeNull();
    expect(normalizeVerificationCode("")).toBe("");
  });

  it("allows HTTPS Google review destinations without credentials", () => {
    expect(safeGoogleReviewUrl("https://g.page/r/example")).toBe("https://g.page/r/example");
    expect(safeGoogleReviewUrl("http://google.com/review")).toBeNull();
    expect(safeGoogleReviewUrl("https://google.com@evil.example/review")).toBeNull();
    expect(safeGoogleReviewUrl("https://user@google.com/review")).toBeNull();
  });

  it("allows only HTTPS Play Store and App Store links chosen by the admin", () => {
    const play = "https://play.google.com/store/apps/details?id=com.semelsavunma.client";
    const ios = "https://apps.apple.com/app/semel-savunma/id6500000000";
    expect(safeMobileStoreUrl(play, "play")).toBe(play);
    expect(safeMobileStoreUrl(ios, "ios")).toBe(ios);
    expect(safeMobileStoreUrl("https://itunes.apple.com/app/id6500000000", "ios"))
      .toBe("https://itunes.apple.com/app/id6500000000");
    // Un lien d'un store ne peut pas être détourné vers un autre hôte ou une session http.
    expect(safeMobileStoreUrl(ios, "play")).toBeNull();
    expect(safeMobileStoreUrl(play, "ios")).toBeNull();
    expect(safeMobileStoreUrl("http://play.google.com/store/apps/details?id=x", "play")).toBeNull();
    expect(safeMobileStoreUrl("https://play.google.com.evil.test/app", "play")).toBeNull();
    expect(safeMobileStoreUrl("javascript:alert(1)", "play")).toBeNull();
    expect(safeMobileStoreUrl("", "play")).toBeNull();
    expect(safeMobileStoreUrl(play + "&id=other", "play")).toBeNull();
    expect(safeMobileStoreUrl(play.replace(".client", ".semel_stock"), "play")).toBeNull();
    expect(safeMobileStoreUrl("https://apps.apple.com/search", "ios")).toBeNull();
    expect(safeMobileStoreUrl("https://apps.apple.com/tr/app/semel/id6500000000", "ios")).toBeTruthy();
  });

  it("resolves both optional store links from public settings", () => {
    expect(resolveMobileStoreLinks(undefined)).toEqual({ playStoreUrl: null, appStoreUrl: null });
    expect(resolveMobileStoreLinks({
      "mobile.playStoreUrl": "https://play.google.com/store/apps/details?id=com.semelsavunma.client",
      "mobile.appStoreUrl": "https://evil.example/app",
    })).toEqual({
      playStoreUrl: "https://play.google.com/store/apps/details?id=com.semelsavunma.client",
      appStoreUrl: null,
    });
  });
});
