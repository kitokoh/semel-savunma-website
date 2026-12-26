import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guessColumns, mapRows } from "./prospection-import";

describe("prospecting CSV template", () => {
  it("uses importable headers and a blocked fictional example row", () => {
    const content = readFileSync(new URL("../../../public/templates/prospection-import-modele.csv", import.meta.url), "utf8").replace(/^\uFEFF/, "");
    const [headerLine, exampleLine] = content.trim().split(/\r?\n/);
    const headers = headerLine!.split(",");
    const values = exampleLine!.split(",");
    const row = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
    const mapping = guessColumns(headers);
    const result = mapRows([row], mapping);

    expect(mapping).toMatchObject({ email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" });
    expect(result.invalid).toBe(0);
    expect(result.contacts).toHaveLength(1);
    expect(result.contacts[0]?.email).toBe("demo@example.invalid");
    expect(result.contacts[0]?.qualification).toBe("do_not_contact");
  });
});
