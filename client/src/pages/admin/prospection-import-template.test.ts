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

describe("prospecting XLSX template", () => {
  it("ships an equivalent workbook with headers, fictional example and Instructions sheet", async () => {
    const { readFileSync } = await import("node:fs");
    const { default: readXlsxFile } = await import("read-excel-file/node");
    const path = new URL("../../../public/templates/prospection-import-modele.xlsx", import.meta.url);
    const buffer = readFileSync(path);
    expect(buffer.length).toBeGreaterThan(1000);
    const sheets = await readXlsxFile(buffer);
    expect(sheets.map((s) => s.sheet)).toEqual(["Contacts", "Instructions"]);
    const rows = sheets[0]!.data;
    expect(rows[0]).toEqual(["email", "owner_name", "interest", "qualification"]);
    expect(rows[1]?.[0]).toBe("demo@example.invalid");
    expect(rows[1]?.[3]).toBe("do_not_contact");
    expect(sheets[1]!.data.flat().join(" ")).toContain("2 Mo");
  });
});
