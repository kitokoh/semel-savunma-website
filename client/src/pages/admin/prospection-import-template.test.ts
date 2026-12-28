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

describe("prospecting import validation", () => {
  it("reports each skipped row with a line number and reason, and builds a CSV report", async () => {
    const { validateRows, buildImportReportCsv } = await import("./prospection-import");
    const mapping = { email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" };
    const rows = [
      { email: "a@example.invalid", owner_name: "A", interest: "x", qualification: "prospect" },
      { email: "not-an-email", owner_name: "B", interest: "x", qualification: "" },
      { email: "a@example.invalid", owner_name: "A", interest: "x", qualification: "prospect" },
      { email: "c@example.invalid", owner_name: "C", interest: "x", qualification: "inconnue" },
      { email: "d@example.invalid", owner_name: "D", interest: "x", qualification: "client" },
      { email: "d@example.invalid", owner_name: "D", interest: "x", qualification: "prospect" },
    ];
    const result = validateRows(rows, mapping);
    expect(result.contacts.map((c) => c.email)).toEqual(["a@example.invalid", "d@example.invalid"]);
    expect(result.contacts[1]?.qualification).toBe("do_not_contact");
    expect(result.invalid).toBe(2);
    expect(result.duplicates).toBe(2);
    expect(result.issues.map((i) => [i.line, i.reason])).toEqual([
      [3, "invalid_email"], [4, "duplicate"], [5, "invalid_email"], [7, "conflicting_qualification"],
    ]);
    const csv = buildImportReportCsv(result.issues);
    expect(csv.split("\n")[0]).toBe("line,email,reason");
    expect(csv).toContain("3,not-an-email,invalid_email");
  });

  it("neutralizes spreadsheet formulas in rejected email values", async () => {
    const { buildImportReportCsv } = await import("./prospection-import");
    const csv = buildImportReportCsv([
      { line: 2, email: "=HYPERLINK(\"https://example.invalid\")", reason: "invalid_email" },
      { line: 3, email: "  +SUM(1,2)", reason: "invalid_email" },
      { line: 4, email: "@example.invalid", reason: "invalid_email" },
    ]);
    expect(csv).toContain(`2,"'=HYPERLINK(""https://example.invalid"")",invalid_email`);
    expect(csv).toContain(`3,"'  +SUM(1,2)",invalid_email`);
    expect(csv).toContain("4,'@example.invalid,invalid_email");
  });
});
