import { expect, test } from "vitest";
import {
  AGRICULTURAL_CSV_MAX_BYTES, DEMO_FIRMS,
  createAgriculturalDemoDraft, isSameAgriculturalDemoDraft, previewAgriculturalCsv,
  type DemoInput,
} from "./agricultural-review";

const header = "organization,email,evidence_url\n";
const row = "Demo Org,org@example.invalid,https://directory.example.invalid/org";
const input: DemoInput = {
  mode: "common", subject: "Synthetic draft", message: "Synthetic civil agricultural text.",
  signature: "Fixture team", comments: {},
};

test("CSV quoting, BOM and CRLF produce quarantined rows, never approved contacts", () => {
  const result = previewAgriculturalCsv("\uFEFForganization,email,evidence_url\r\n\"Example, \"\"Demo\"\"\",org@example.invalid,https://directory.example.invalid/org\r\n");
  expect(result).toEqual({
    state: "quarantined",
    rows: [{ organization: 'Example, "Demo"', email: "org@example.invalid", evidenceUrl: "https://directory.example.invalid/org" }],
  });
  if (result.state !== "quarantined") throw new Error("Fixture not quarantined");
  expect(Object.isFrozen(result.rows)).toBe(true);
  expect(Object.isFrozen(result.rows[0])).toBe(true);
  expect(createAgriculturalDemoDraft(input, result.rows[0].email)).toBeNull();
  expect(createAgriculturalDemoDraft(input, result.rows[0].organization)).toBeNull();
  expect(createAgriculturalDemoDraft(input, result.rows[0].evidenceUrl)).toBeNull();
});

test("quarantine parser rejects malformed or unsafe input, duplicate addresses and limits", () => {
  const cases: Array<[string, string]> = [
    ["company,email,evidence_url\n" + row, "header"],
    [header + '"unterminated,org@example.invalid,https://directory.example.invalid/org', "format"],
    [header + '"embedded\nnew line",org@example.invalid,https://directory.example.invalid/org', "format"],
    [header + "=cmd,org@example.invalid,https://directory.example.invalid/org", "fields"],
    [header + "Demo Org,org@example.invalid,javascript:alert(1)", "fields"],
    [header + "Demo Org,org@example.invalid,https://user:pass@directory.example.invalid/org", "fields"],
    [header + "Demo Org,org@example.invalid,https://directory.example.invalid/org?auth=fixture", "fields"],
    [header + row + "\nOther,ORG@example.invalid,https://directory.example.invalid/other", "duplicate"],
    [header + Array(26).fill(row).join("\n"), "rows"],
    ["é".repeat(AGRICULTURAL_CSV_MAX_BYTES), "size"],
  ];
  for (const [content, reason] of cases) {
    expect(previewAgriculturalCsv(content)).toMatchObject({ state: "rejected", reason });
  }
});

test("common signed drafts share only body/subject; personalized context stays per fixture", () => {
  const [first, second] = DEMO_FIRMS;
  const one = createAgriculturalDemoDraft(input, first.id)!;
  const two = createAgriculturalDemoDraft(input, second.id)!;
  expect(one.to).not.toBe(two.to);
  expect(one.to).toMatch(/@example\.invalid$/);
  expect(two.to).toMatch(/@example\.invalid$/);
  expect(one.body).toBe(two.body);
  expect(one.body).toMatch(/\n\nFixture team$/);
  const personal = { ...input, mode: "personalized", comments: { [first.id]: "Review only for A." } } as const;
  expect(createAgriculturalDemoDraft(personal, first.id)?.body).toContain("Review only for A.");
  expect(createAgriculturalDemoDraft(personal, second.id)?.body).not.toContain("Review only for A.");
  expect(createAgriculturalDemoDraft({ ...input, subject: "a\nb" }, first.id)).toBeNull();
  expect(createAgriculturalDemoDraft({ ...input, signature: "" }, first.id)).toBeNull();
});

test("approval matching is immutable and exact across recipient, subject, body and signature", () => {
  const [first, second] = DEMO_FIRMS;
  const original = createAgriculturalDemoDraft(input, first.id)!;
  expect(Object.isFrozen(original)).toBe(true);
  expect(isSameAgriculturalDemoDraft(original, createAgriculturalDemoDraft(input, first.id))).toBe(true);
  expect(isSameAgriculturalDemoDraft(original, createAgriculturalDemoDraft(input, second.id))).toBe(false);
  for (const edit of [{ subject: "New subject" }, { message: "New text" }, { signature: "New signature" }]) {
    expect(isSameAgriculturalDemoDraft(original, createAgriculturalDemoDraft({ ...input, ...edit }, first.id))).toBe(false);
  }
});
