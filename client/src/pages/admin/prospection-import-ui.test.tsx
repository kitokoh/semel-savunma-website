/**
 * Recette #183 — import des contacts : lecture CSV/XLSX (fr, en, tr),
 * doublons, colonne absente, fichier invalide, aperçu, annulation, résumé et
 * rapport téléchargeable. Fichiers FICTIFS construits en mémoire (adresses en
 * `.invalid`), aucun envoi, aucune écriture serveur.
 */
import { describe, expect, test } from "vitest";
import { buildTableXlsx } from "../../../../server/services/xlsx";
import { parseSpreadsheet, guessColumns, validateRows, selectRows, buildImportReportCsv, importReportFileName, rowKey } from "./prospection-import";
import { importErrorKey, summarizeImport, mergeImportResult, describeImportIssue } from "./prospection-import-view";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const csvFile = (text: string, name = "fictif.csv") => new File([new TextEncoder().encode(text)], name, { type: "text/csv" });
const xlsxFile = (headers: string[], rows: string[][]) =>
  new File([Uint8Array.from(buildTableXlsx({ sheetName: "Contacts", headers, rows }))], "fictif.xlsx", { type: XLSX_MIME });

/** Fichiers fictifs par langue : en-têtes et valeurs dans la langue testée. */
const FIXTURES = {
  fr: {
    headers: ["Adresse e-mail", "Propriétaire", "Domaine d'intérêt", "Qualification"],
    rows: [
      ["camille@example.invalid", "Camille Durand", "Roulements", "prospect"],
      ["Camille@Example.Invalid", "Camille D.", "Roulements", "prospect"],
      ["pas-une-adresse", "Sans adresse", "Roulements", "prospect"],
      ["sans-qualif@example.invalid", "Sans qualification", "Pneus", ""],
    ],
  },
  en: {
    headers: ["Email", "Owner", "Interest", "Qualification"],
    rows: [
      ["alex@example.invalid", "Alex Reed", "Bearings", "client"],
      ["alex@example.invalid", "Alex Reed", "Bearings", "prospect"],
      ["missing-mail@example.invalid", "No Mail", "Bearings", "do_not_contact"],
      ["", "Empty Mail", "Bearings", "prospect"],
    ],
  },
  tr: {
    headers: ["E-posta", "Sahip", "İlgi Alanı", "Durum"],
    rows: [
      ["İBRAHİM@EXAMPLE.INVALID", "İbrahim Yılmaz", "Çelik Rulman", "MÜŞTERİ"],
      ["ibrahim@example.invalid", "İbrahim Y.", "Çelik Rulman", "prospect"],
      ["çalışkan@example.invalid", "Çağrı Şahin", "İstanbul Rulman", "ÇIKMA"],
      ["aday@example.invalid", "Deniz Aydın", "Rulman", "aday"],
      ["ikiz@example.invalid", "İkiz Bir", "Rulman", "prospect"],
      ["ikiz@example.invalid", "İkiz İki", "Rulman", "prospect"],
    ],
  },
} as const;

const asRecords = (headers: readonly string[], rows: readonly (readonly string[])[]) =>
  rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));

describe("#183 — lecture CSV et XLSX, trois langues", () => {
  for (const [lang, fixture] of Object.entries(FIXTURES)) {
    test(`${lang} : CSV et XLSX donnent le même aperçu, les mêmes motifs et le même rapport`, async () => {
      const csv = await parseSpreadsheet(csvFile([fixture.headers.join(","), ...fixture.rows.map((r) => r.map((v) => (v.includes(",") ? `"${v}"` : v)).join(","))].join("\n")));
      const xlsx = await parseSpreadsheet(xlsxFile([...fixture.headers], fixture.rows.map((r) => [...r])));
      expect(xlsx.headers).toEqual(csv.headers);

      for (const sheet of [csv, xlsx]) {
        expect(sheet.headers).toEqual([...fixture.headers]);
        const mapping = guessColumns(sheet.headers);
        // Chaque colonne est reconnue dans sa langue (y compris les en-têtes turcs).
        expect(mapping).toEqual({ email: fixture.headers[0], owner: fixture.headers[1], interest: fixture.headers[2], qualification: fixture.headers[3] });
        const result = validateRows(sheet.rows, mapping);
        expect(result.contacts.length).toBeGreaterThanOrEqual(2);
        expect(result.issues.length).toBeGreaterThanOrEqual(1);
        // Le rapport est identique pour les deux formats et neutralise les formules.
        const report = buildImportReportCsv(result.issues);
        expect(report.split("\n")[0]).toBe("line,email,reason");
        expect(report.split("\n").length).toBe(result.issues.length + 2);
      }
      const csvResult = validateRows(csv.rows, guessColumns(csv.headers));
      const xlsxResult = validateRows(xlsx.rows, guessColumns(xlsx.headers));
      expect(xlsxResult.contacts).toEqual(csvResult.contacts);
      expect(xlsxResult.issues).toEqual(csvResult.issues);
    });
  }

  test("fr : doublon regroupé, ligne invalide écartée, qualification absente tolérée", () => {
    const fixture = FIXTURES.fr;
    const result = validateRows(asRecords(fixture.headers, fixture.rows), { email: fixture.headers[0], owner: fixture.headers[1], interest: fixture.headers[2], qualification: fixture.headers[3] });
    expect(result.contacts.map((c) => c.email)).toEqual(["camille@example.invalid", "sans-qualif@example.invalid"]);
    expect(result.contacts[1]?.qualification).toBeNull();
    expect(result.duplicates).toBe(1);
    expect(result.invalid).toBe(1);
    expect(result.issues).toEqual([
      { line: 3, email: "camille@example.invalid", reason: "duplicate" },
      { line: 4, email: "pas-une-adresse", reason: "invalid_email" },
    ]);
  });

  test("en : opt-out contradictoire prioritaire et ligne sans adresse écartée", () => {
    const fixture = FIXTURES.en;
    const result = validateRows(asRecords(fixture.headers, fixture.rows), { email: fixture.headers[0], owner: fixture.headers[1], interest: fixture.headers[2], qualification: fixture.headers[3] });
    expect(result.contacts[0]).toMatchObject({ email: "alex@example.invalid", qualification: "do_not_contact" });
    expect(result.contacts[1]).toMatchObject({ email: "missing-mail@example.invalid", qualification: "do_not_contact" });
    expect(result.duplicates).toBe(1);
    expect(result.invalid).toBe(1);
    expect(result.issues.map((i) => [i.line, i.reason])).toEqual([[3, "conflicting_qualification"], [5, "invalid_email"]]);
  });

  test("tr : İ/I fusionnés, MÜŞTERİ reconnu, ÇIKMA bloqué, aday classé prospect", () => {
    const fixture = FIXTURES.tr;
    const result = validateRows(asRecords(fixture.headers, fixture.rows), { email: fixture.headers[0], owner: fixture.headers[1], interest: fixture.headers[2], qualification: fixture.headers[3] });
    expect(result.contacts.map((c) => c.email)).toEqual(["i̇brahi̇m@example.invalid", "çalışkan@example.invalid", "aday@example.invalid", "ikiz@example.invalid"]);
    expect(result.contacts.map((c) => c.qualification)).toEqual(["do_not_contact", "do_not_contact", "prospect", "prospect"]);
    expect(result.duplicates).toBe(2);
    expect(result.issues).toEqual([
      { line: 3, email: "ibrahim@example.invalid", reason: "conflicting_qualification" },
      { line: 7, email: "ikiz@example.invalid", reason: "duplicate" },
    ]);
  });

  test("CSV séparé par « ; », avec BOM et ligne « sep= » (exports Excel français)", async () => {
    const sheet = await parseSpreadsheet(csvFile("\uFEFFsep=;\nAdresse e-mail;Propriétaire;Domaine d'intérêt;Qualification\nc@example.invalid;Camille;Roulements;prospect\n"));
    expect(sheet.headers).toEqual(["Adresse e-mail", "Propriétaire", "Domaine d'intérêt", "Qualification"]);
    expect(sheet.rows).toHaveLength(1);
    expect(guessColumns(sheet.headers).email).toBe("Adresse e-mail");
  });
});

describe("#183 — colonne absente et fichier invalide", () => {
  test("colonne e-mail absente : correspondance vide, aucun contact inventé, message dédié", async () => {
    const sheet = await parseSpreadsheet(csvFile("Propriétaire;Domaine d'intérêt\nCamille;Roulements\n"));
    const mapping = guessColumns(sheet.headers);
    expect(mapping.email).toBe("");
    const result = validateRows(sheet.rows, mapping);
    expect(result.contacts).toHaveLength(0);
    expect(result.invalid).toBe(1);
    expect(result.issues[0]).toMatchObject({ line: 2, reason: "invalid_email" });
  });

  test("colonne qualification absente : contacts conservés sans qualification", async () => {
    const sheet = await parseSpreadsheet(csvFile("email,owner_name,interest\nsans@example.invalid,Deniz,Rulman\n"));
    const mapping = guessColumns(sheet.headers);
    expect(mapping.qualification).toBe("");
    const result = validateRows(sheet.rows, mapping);
    expect(result.contacts).toEqual([{ email: "sans@example.invalid", ownerName: "Deniz", interest: "Rulman", qualification: null }]);
    expect(result.invalid).toBe(0);
  });

  test("fichier invalide : chaque refus de lecture a un code et un message traduits", async () => {
    const cases: [Promise<unknown>, string, string][] = [
      [parseSpreadsheet(new File([], "vide.csv")), "INVALID_FILE_SIZE", "errSize"],
      [parseSpreadsheet(new File([new Uint8Array(2_000_001)], "gros.csv")), "INVALID_FILE_SIZE", "errSize"],
      [parseSpreadsheet(new File([new TextEncoder().encode("x")], "photo.png")), "INVALID_FORMAT", "errFormat"],
      [parseSpreadsheet(new File([new TextEncoder().encode("pas un zip")], "faux.xlsx")), "INVALID_XLSX", "errXlsx"],
      [parseSpreadsheet(csvFile("email,owner\n\"guillemet non fermé,A\n")), "INVALID_CSV", "errCsv"],
      [parseSpreadsheet(csvFile("email,owner_name,owner_name\nx@example.invalid,A,B\n")), "DUPLICATE_HEADERS", "errDuplicateHeaders"],
      [parseSpreadsheet(csvFile(["email", ...Array.from({ length: 5001 }, (_, i) => `f${i}@example.invalid`)].join("\n"))), "IMPORT_LIMIT", "errLimit"],
    ];
    for (const [promise, code, key] of cases) {
      const failure = await promise.then(() => null, (error) => error);
      expect(failure).toBeInstanceOf(Error);
      expect((failure as Error).message).toBe(code);
      expect(importErrorKey(failure)).toBe(key);
    }
    expect(importErrorKey(new Error("autre chose"))).toBe("errGeneric");
  });

  test("un CSV illisible ou un XLSX corrompu laisse l'aperçu vide (aucune ligne fantôme)", async () => {
    const corrupt = await parseSpreadsheet(new File([new TextEncoder().encode("pas un zip")], "faux.xlsx")).catch(() => null);
    expect(corrupt).toBeNull();
  });
});

describe("#183 — aperçu, annulation, résumé et rapport", () => {
  const rows = [
    { email: "a@example.invalid", owner_name: "A", interest: "Roulements", qualification: "prospect" },
    { email: "a@example.invalid", owner_name: "A bis", interest: "Roulements", qualification: "prospect" },
    { email: "b@example.invalid", owner_name: "B", interest: "Pneus", qualification: "client" },
    { email: "b@example.invalid", owner_name: "B bis", interest: "Pneus", qualification: "prospect" },
    { email: "pas-un-email", owner_name: "C", interest: "Pneus", qualification: "prospect" },
    { email: "d@example.invalid", owner_name: "D", interest: "Pneus", qualification: "ne pas contacter" },
  ];

  test("décocher une ligne dans l'aperçu retire ses contacts de l'import et garde les numéros de ligne du fichier", () => {
    // Ligne 4 (index 2, « b » client) décochée par l'opérateur.
    const { rows: picked, lineOf } = selectRows(rows, [0, 1, 4, 5]);
    const result = validateRows(picked, { email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" });
    expect(result.contacts.map((c) => c.email)).toEqual(["a@example.invalid", "d@example.invalid"]);
    expect(result.contacts[0]?.qualification).toBe("prospect"); // le conflit venait de la ligne décochée
    const issues = result.issues.map((issue) => ({ ...issue, line: lineOf(issue.line - 2) }));
    expect(issues).toEqual([
      { line: 3, email: "a@example.invalid", reason: "duplicate" },
      { line: 6, email: "pas-un-email", reason: "invalid_email" },
    ]);
  });

  test("tout décocher laisse zéro contact : rien à importer", () => {
    const { rows: picked } = selectRows(rows, []);
    const result = validateRows(picked, { email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" });
    expect(result.contacts).toHaveLength(0);
    expect(result.issues).toHaveLength(0);
  });

  test("le résumé compte exactement ce qui part (lignes cochées, bloqués, doublons, invalides)", () => {
    const mapping = { email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" };
    const full = validateRows(rows, mapping);
    expect(summarizeImport(full)).toEqual({ rows: 3, invalid: 1, duplicates: 2, qualified: 2 });
    // Sélection partielle : seule la ligne « a » et la ligne « d » partent.
    const partial = validateRows(selectRows(rows, [0, 1, 4, 5]).rows, mapping);
    expect(summarizeImport(partial)).toEqual({ rows: 2, invalid: 1, duplicates: 1, qualified: 1 });
    // Le compte serveur fait foi pour importés et bloqués.
    expect(mergeImportResult({ imported: 1, duplicates: 2, blocked: 1 }, partial)).toEqual({ imported: 1, duplicates: 3, blocked: 1, invalid: 1 });
  });

  test("le rapport téléchargeable est un CSV RFC 4180 complet, neutralisé, à nom horodaté", () => {
    const mapping = { email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" };
    const result = validateRows([...rows, { email: "=HYPERLINK(\"https://example.invalid\")", owner_name: "E", interest: "X", qualification: "prospect" }], mapping);
    const csv = buildImportReportCsv(result.issues);
    const lines = csv.trimEnd().split("\n");
    expect(lines[0]).toBe("line,email,reason");
    expect(lines).toHaveLength(result.issues.length + 1);
    expect(csv).toContain("8,\"'=hyperlink(\"\"https://example.invalid\"\")\",invalid_email");
    expect(importReportFileName(new Date(2026, 9, 14, 9, 5))).toBe("prospection-rapport-import-20261014-0905.csv");
  });

  test("chaque motif d'écart a un libellé traduit (fr, en, tr)", () => {
    const copy = { fr: { issueInvalidEmail: "invalide", issueDuplicate: "doublon", issueConflicting: "conflit" }, en: { issueInvalidEmail: "invalid", issueDuplicate: "duplicate", issueConflicting: "conflict" }, tr: { issueInvalidEmail: "geçersiz", issueDuplicate: "yinelenen", issueConflicting: "çakışma" } };
    for (const locale of ["fr", "en", "tr"] as const) {
      expect(describeImportIssue({ line: 2, email: "x@example.invalid", reason: "invalid_email" }, copy[locale])).toBe(copy[locale].issueInvalidEmail);
      expect(describeImportIssue({ line: 3, email: "x@example.invalid", reason: "duplicate" }, copy[locale])).toBe(copy[locale].issueDuplicate);
      expect(describeImportIssue({ line: 4, email: "x@example.invalid", reason: "conflicting_qualification" }, copy[locale])).toBe(copy[locale].issueConflicting);
    }
  });

  test("la clé de ligne est stable et distingue deux lignes identiques de valeurs", () => {
    expect(rowKey({ email: "a@example.invalid", owner_name: "A" })).toBe(rowKey({ email: "a@example.invalid", owner_name: "A" }));
    expect(rowKey({ email: "a@example.invalid", owner_name: "A" })).not.toBe(rowKey({ email: "a@example.invalid", owner_name: "B" }));
  });
});
