import { describe, expect, it } from "vitest";
import {
  iosStoreKind,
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
    expect(resolveMobileStoreLinks(undefined)).toEqual({ playStoreUrl: null, appStoreUrl: null, stockAppStoreUrl: null });
    expect(resolveMobileStoreLinks({
      "mobile.playStoreUrl": "https://play.google.com/store/apps/details?id=com.semelsavunma.client",
      "mobile.appStoreUrl": "https://evil.example/app",
    })).toEqual({
      playStoreUrl: "https://play.google.com/store/apps/details?id=com.semelsavunma.client",
      appStoreUrl: null,
      stockAppStoreUrl: null,
    });
  });
});

describe("iOS distribution destinations", () => {
  const appStore = "https://apps.apple.com/app/semel-client/id6500000000";
  const stockTestFlight = "https://testflight.apple.com/join/AbCdEf123456";

  it("accepts only official HTTPS App Store or TestFlight links, clean and specific to one app", () => {
    expect(safeMobileStoreUrl(appStore, "ios")).toBe(appStore);
    expect(safeMobileStoreUrl("https://apps.apple.com/tr/app/semel-stock/id6500000001", "ios"))
      .toBe("https://apps.apple.com/tr/app/semel-stock/id6500000001");
    expect(safeMobileStoreUrl(stockTestFlight, "ios")).toBe(stockTestFlight);
    expect(iosStoreKind(appStore)).toBe("appStore");
    expect(iosStoreKind(stockTestFlight)).toBe("testFlight");
    expect(iosStoreKind("https://evil.example/app")).toBeNull();
  });

  it("refuses every other destination: foreign host, session http, credentials, query or fragment", () => {
    for (const bad of [
      "http://apps.apple.com/app/semel/id6500000000",
      "https://apps.apple.com.evil.test/app/id6500000000",
      "https://user:pass@apps.apple.com/app/id6500000000",
      "https://apps.apple.com:8443/app/id6500000000",
      "https://apps.apple.com/app/id6500000000?next=https://evil.example",
      "https://apps.apple.com/app/id6500000000#fragment",
      "https://apps.apple.com/search",
      "https://apps.apple.com/app/id123",
      "https://itunes.apple.com/app/id",
      "https://testflight.apple.com/join/",
      "https://testflight.apple.com/join/abc",
      "https://testflight.apple.com/join/AbCdEf123456/extra",
      "https://testflight.apple.com/join/AbCdEf123456?token=leak",
      "https://testflight.apple.com/app/AbCdEf123456",
      "https://testflight.apple.com.evil.test/join/AbCdEf123456",
      "https://play.google.com/store/apps/details?id=com.semelsavunma.client",
      "javascript:alert(1)",
      "",
    ]) {
      expect(safeMobileStoreUrl(bad, "ios")).toBeNull();
      expect(iosStoreKind(bad)).toBeNull();
    }
  });

  it("keeps the two iOS destinations optional and off by default", () => {
    expect(resolveMobileStoreLinks({})).toEqual({ playStoreUrl: null, appStoreUrl: null, stockAppStoreUrl: null });
    expect(resolveMobileStoreLinks({
      "mobile.playStoreUrl": "https://play.google.com/store/apps/details?id=com.semelsavunma.client",
    })).toEqual({
      playStoreUrl: "https://play.google.com/store/apps/details?id=com.semelsavunma.client",
      appStoreUrl: null,
      stockAppStoreUrl: null,
    });
  });

  it("never reuses the Client link for Stock and never leaks Stock into the Client role", () => {
    expect(resolveMobileStoreLinks({
      "mobile.appStoreUrl": appStore,
      "mobile.stockAppStoreUrl": "https://apps.apple.com/fr/app/stock/id6500000000/",
    }).stockAppStoreUrl).toBeNull();
    // Un seul lien configuré : celui du Client.
    expect(resolveMobileStoreLinks({ "mobile.appStoreUrl": appStore })).toEqual({
      playStoreUrl: null, appStoreUrl: appStore, stockAppStoreUrl: null,
    });
    // Un seul lien configuré : celui de Stock, que le Client ne voit jamais.
    expect(resolveMobileStoreLinks({ "mobile.stockAppStoreUrl": stockTestFlight })).toEqual({
      playStoreUrl: null, appStoreUrl: null, stockAppStoreUrl: stockTestFlight,
    });
    // Les deux liens officiels et distincts cohabitent.
    expect(resolveMobileStoreLinks({
      "mobile.appStoreUrl": appStore,
      "mobile.stockAppStoreUrl": stockTestFlight,
    })).toEqual({ playStoreUrl: null, appStoreUrl: appStore, stockAppStoreUrl: stockTestFlight });
    // Une valeur Stock non approuvée retombe sur l'indisponibilité, jamais sur le lien Client.
    expect(resolveMobileStoreLinks({
      "mobile.appStoreUrl": appStore,
      "mobile.stockAppStoreUrl": "https://evil.example/stock",
    })).toEqual({ playStoreUrl: null, appStoreUrl: appStore, stockAppStoreUrl: null });
  });
});
