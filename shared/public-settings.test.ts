import { describe, expect, it } from "vitest";
import { normalizeVerificationCode, safeGoogleReviewUrl } from "./public-settings";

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
});
