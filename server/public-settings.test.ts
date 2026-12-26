import { describe, expect, it } from "vitest";
import { normalizeVerificationCode, safeGoogleReviewUrl } from "../shared/public-settings";

describe("public verification settings", () => {
  it("accepts only simple verification codes and never markup", () => {
    expect(normalizeVerificationCode("  abcDEF123_-  ")).toBe("abcDEF123_-");
    expect(normalizeVerificationCode("")).toBe("");
    for (const bad of [
      'abc" /><script>alert(1)</script>',
      "abc def 12345",
      "abc<12345",
      "short",
      "a".repeat(201),
    ]) {
      expect(normalizeVerificationCode(bad)).toBeNull();
    }
  });

  it("accepts HTTPS Google review links only and rejects other hosts or credentials", () => {
    expect(safeGoogleReviewUrl("https://g.page/r/abc/review")).toBe("https://g.page/r/abc/review");
    expect(safeGoogleReviewUrl("https://maps.app.goo.gl/xyz")).toBe("https://maps.app.goo.gl/xyz");
    for (const bad of [
      "http://g.page/r/abc/review",
      "https://evil.example/r/abc",
      "https://google.com.evil.example/r/abc",
      "javascript:alert(1)",
      "https://user:pass@g.page/r/abc",
      "not a url",
    ]) {
      expect(safeGoogleReviewUrl(bad)).toBeNull();
    }
  });
});
