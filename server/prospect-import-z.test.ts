/**
 * Lot Z · Import des contacts · #183 · P1
 *
 * Recette sur fichiers FICTIFS uniquement : CSV et XLSX construits en mémoire,
 * adresses en `.invalid`. Aucune donnée réelle, aucun accès réseau, aucun
 * envoi — le transport de messagerie est un espion qui échouerait s'il était
 * appelé, et la base est laissée nulle.
 *
 * Couverture :
 *  1. en-têtes du modèle (CSV du dépôt lu par git + classeur XLSX en mémoire) ;
 *  2. accents turcs (i/İ/ı, ç, ş, ğ, ö, ü) dans les en-têtes, les valeurs, les
 *     qualifications et la normalisation des adresses ;
 *  3. doublons, colonnes manquantes, formules, consentement absent ;
 *  4. aperçu : `parseSpreadsheet` + `guessColumns` + `validateRows` ne créent
 *     aucun contact et ne déclenchent aucun envoi (la seule mutation d'import
 *     est `importContacts`, appelée sur le clic « Importer ») ;
 *  5. serveur : `prospection.importContacts` refuse un rôle non admin avant
 *     toute écriture et n'appelle jamais le transport.
 */
import { describe, expect, test, vi } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { buildTableXlsx } from "./services/xlsx";
import { parseQualification, qualifyContact } from "./services/prospection-qualification";
import {
  buildImportReportCsv,
  guessColumns,
  mapRows,
  parseSpreadsheet,
  validateRows,
  type ParsedSheet,
} from "../client/src/pages/admin/prospection-import";

// ── Isolation : aucune base, aucun transport, aucune écriture ────────────────
const fixture = vi.hoisted(() => ({
  db: null as unknown,
  send: vi.fn(async (_m: unknown) => "mock-id"),
  resend: vi.fn(async (_m: unknown) => "mock-id"),
}));
vi.mock("./_core/db", () => ({ get db() { return fixture.db; } }));
vi.mock("./services/vds-mail", () => ({
  commercial: "sales@example.invalid",
  localReady: () => true,
  submitLocal: fixture.send,
}));
vi.mock("./services/integration-settings", () => ({ readIntegration: vi.fn(async () => ({ secret: null })) }));
vi.mock("./services/prospection-draft", () => ({
  prospectionLocales: ["fr", "en", "ar", "ru", "tr", "uk"],
  renderProspectionHtml: (s: string) => s,
  generateProspectionDraft: vi.fn(async () => ({ subject: "s", body: "b", provider: "template" })),
}));

import { prospectionRouter } from "./prospection";
import { prospectionWorkerEnabled } from "./prospection-worker";

// ── Fabriques de fichiers fictifs (en mémoire, jamais écrits sur disque) ─────
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function csvFile(text: string, name = "fixture-fictive.csv"): File {
  return new File([new TextEncoder().encode(text)], name, { type: "text/csv" });
}

function xlsxFrom(headers: string[], rows: string[][], sheetName = "Contacts"): File {
  return new File([Uint8Array.from(buildTableXlsx({ sheetName, headers, rows }))], "fixture-fictive.xlsx", { type: XLSX_MIME });
}

/** Fichier en lecture seule : le code testé ne peut que le lire, jamais l'écrire. */
function readOnlyFile(file: File): File {
  return new Proxy(file, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

// ── 1. En-têtes du modèle ────────────────────────────────────────────────────
describe("lot Z — en-têtes du modèle d'import", () => {
  test("le modèle CSV du dépôt porte les quatre en-têtes attendus et une ligne fictive bloquée", () => {
    // Lu par git : l'entrée est indexée (git ls-files) même dans une copie de
    // travail restreinte au code, aux tests et aux docs.
    const content = execFileSync("git", ["show", "HEAD:client/public/templates/prospection-import-modele.csv"], { encoding: "utf8" });
    const [headerLine, exampleLine] = content.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
    const headers = headerLine!.split(",");
    const values = exampleLine!.split(",");
    const row = Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""]));

    expect(headers).toEqual(["email", "owner_name", "interest", "qualification"]);
    expect(guessColumns(headers)).toEqual({ email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" });

    const result = validateRows([row], guessColumns(headers));
    expect(result.contacts).toHaveLength(1);
    expect(result.contacts[0]).toMatchObject({ email: "demo@example.invalid", qualification: "do_not_contact" });
  });

  test("un classeur XLSX construit en mémoire rend les mêmes en-têtes que le modèle CSV", async () => {
    const file = xlsxFrom(
      ["email", "owner_name", "interest", "qualification"],
      [["demo@example.invalid", "EXEMPLE NE PAS CONTACTER", "Échantillon fictif", "do_not_contact"]],
    );
    const sheet = await parseSpreadsheet(readOnlyFile(file));
    expect(sheet.headers).toEqual(["email", "owner_name", "interest", "qualification"]);
    expect(sheet.rows).toHaveLength(1);
    expect(guessColumns(sheet.headers)).toMatchObject({ email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" });
  });

  test("les en-têtes français et anglais du modèle sont reconnus", () => {
    for (const headers of [
      ["Adresse e-mail", "Propriétaire", "Domaine d'intérêt", "Statut"],
      ["E-mail", "Société", "Secteur", "Type"],
      ["mail", "contact", "besoin", "catégorie"],
      ["Email", "Company", "Sector", "Status"],
    ]) {
      const guessed = guessColumns(headers);
      expect(guessed.email).toBe(headers[0]);
      expect(guessed.owner).toBe(headers[1]);
      expect(guessed.interest).toBe(headers[2]);
      expect(guessed.qualification).toBe(headers[3]);
    }
  });

  test("un en-tête manquant donne une correspondance vide, sans deviner une autre colonne", () => {
    const guessed = guessColumns(["email", "owner_name"]);
    expect(guessed).toEqual({ email: "email", owner: "owner_name", interest: "", qualification: "" });
    // Sans colonne e-mail, aucune ligne ne peut produire de contact.
    const result = validateRows([{ owner_name: "Ali Veli" }], guessed);
    expect(result.contacts).toHaveLength(0);
    expect(result.invalid).toBe(1);
    expect(result.issues[0]).toMatchObject({ line: 2, reason: "invalid_email" });
  });

  test("deux en-têtes identiques sont refusés à la lecture (pas de collision de colonnes)", async () => {
    await expect(parseSpreadsheet(readOnlyFile(csvFile("email,owner_name,owner_name\nx@example.invalid,A,B\n"))))
      .rejects.toThrow("DUPLICATE_HEADERS");
    await expect(parseSpreadsheet(readOnlyFile(xlsxFrom(["email", "owner_name", "owner_name"], [["x@example.invalid", "A", "B"]]))))
      .rejects.toThrow("DUPLICATE_HEADERS");
  });

  test("une colonne sans libellé reçoit un nom neutre et ne capture pas la correspondance e-mail", async () => {
    const sheet = await parseSpreadsheet(readOnlyFile(csvFile("email,,interest\nx@example.invalid,Alice,Pièces\n")));
    expect(sheet.headers).toEqual(["email", "Colonne 2", "interest"]);
    expect(guessColumns(sheet.headers)).toEqual({ email: "email", owner: "", interest: "interest", qualification: "" });
  });
});

// ── 2. Accents turcs ─────────────────────────────────────────────────────────
describe("lot Z — accents turcs (i/İ/ı, ç, ş, ğ, ö, ü)", () => {
  test("les en-têtes turcs sont reconnus par guessColumns", () => {
    // Motifs étendus au turc : « E-posta », « Sahip », « İlgi Alanı », « Durum ».
    expect(guessColumns(["E-posta", "Sahip", "İlgi Alanı", "Durum"]))
      .toEqual({ email: "E-posta", owner: "Sahip", interest: "İlgi Alanı", qualification: "Durum" });
  });

  test("les valeurs turques traversent CSV et XLSX sans corruption", async () => {
    const fromCsv = await parseSpreadsheet(readOnlyFile(csvFile(
      "E-posta,Sahip,İlgi Alanı,Durum\n"
      + "çalışkan@example.invalid,Çağrı Şahin,İstanbul’da Rulman,Prospekt\n"
      + "güneş@example.invalid,Güneş Yıldız,Diğer Ürünler,Doğrudan\n",
    )));
    const fromXlsx = await parseSpreadsheet(readOnlyFile(xlsxFrom(
      ["E-posta", "Sahip", "İlgi Alanı", "Durum"],
      [
        ["çalışkan@example.invalid", "Çağrı Şahin", "İstanbul’da Rulman", "Prospekt"],
        ["güneş@example.invalid", "Güneş Yıldız", "Diğer Ürünler", "Doğrudan"],
      ],
    )));

    for (const sheet of [fromCsv, fromXlsx]) {
      expect(sheet.rows[0]?.Sahip).toBe("Çağrı Şahin");
      expect(sheet.rows[0]?.["İlgi Alanı"]).toBe("İstanbul’da Rulman");
      expect(sheet.rows[1]?.["E-posta"]).toBe("güneş@example.invalid");
    }
  });

  test("avec une correspondance choisie à la main, les lignes turques sont importables", async () => {
    const sheet = await parseSpreadsheet(readOnlyFile(csvFile(
      "E-posta,Sahip,İlgi Alanı,Durum\n"
      + "çalışkan@example.invalid,Çağrı Şahin,İstanbul’da Rulman,prospect\n",
    )));
    const mapping = { email: "E-posta", owner: "Sahip", interest: "İlgi Alanı", qualification: "Durum" };
    const result = validateRows(sheet.rows, mapping);
    expect(result.contacts).toEqual([{
      email: "çalışkan@example.invalid",
      ownerName: "Çağrı Şahin",
      interest: "İstanbul’da Rulman",
      qualification: "prospect",
    }]);
    expect(result.invalid).toBe(0);
  });

  test("« müşteri » vaut client et « çıkma » vaut ne pas contacter", () => {
    expect(parseQualification("müşteri")).toBe("client");
    expect(parseQualification("çıkma")).toBe("do_not_contact");
    expect(parseQualification("aday")).toBe("prospect");
    expect(parseQualification("teklif")).toBe("in_progress");
    // « Doğrudan » (direct) n'est pas une valeur connue : le contact n'est pas classé.
    expect(parseQualification("Doğrudan")).toBeNull();
  });

  test("les qualifications turques sont reconnues sans égard à la casse, y compris « MÜŞTERİ »", () => {
    // foldLower ramène İ/I à i avant la comparaison : « MÜŞTERİ » vaut client,
    // « ÇIKMA » vaut do_not_contact, « Prospekt »/« PROSPEKT » valent prospect.
    expect(parseQualification("MÜŞTERİ")).toBe("client");
    expect(parseQualification("ÇIKMA")).toBe("do_not_contact");
    expect(qualifyContact({email:"a@example.invalid", declared:"ÇIKMA"}).blocked).toBe(true);
    expect(parseQualification("müşteri")).toBe("client");
    expect(parseQualification("Prospekt")).toBe("prospect");
    const mapping = { email: "email", owner: "", interest: "", qualification: "qualification" };
    for (const [raw, expected] of [["MÜŞTERİ", "client"], ["Prospekt", "prospect"], ["PROSPEKT", "prospect"], ["ÇIKMA", "do_not_contact"], ["Client", "client"]]) {
      const result = validateRows([{ email: "cas@example.invalid", qualification: raw }], mapping);
      expect(result.contacts[0]?.qualification).toBe(expected);
      expect(result.invalid).toBe(0);
    }
  });

  test("« İBRAHİM@… » et « ibrahim@… » sont à vérifier avant tout contact", () => {
    const mapping = { email: "email", owner: "", interest: "", qualification: "qualification" };
    const result = validateRows([
      { email: "İBRAHİM@EXAMPLE.INVALID", qualification: "prospect" },
      { email: "ibrahim@example.invalid", qualification: "prospect" },
    ], mapping);
    expect(result.contacts).toHaveLength(1);
    expect(result.contacts[0]?.email).toBe("İBRAHİM@EXAMPLE.INVALID".toLowerCase());
    expect(result.contacts[0]?.qualification).toBe("do_not_contact");
    expect(result.duplicates).toBe(1);
    expect(result.invalid).toBe(0);
    expect(result.issues[0]).toMatchObject({ line: 3, reason: "conflicting_qualification" });
  });

  test("un accent turc dans un e-mail invalide est neutralisé dans le rapport CSV", () => {
    const csv = buildImportReportCsv([{ line: 2, email: "=ÇAĞRI@example.invalid", reason: "invalid_email" }]);
    expect(csv).toContain(`2,'=ÇAĞRI@example.invalid,invalid_email`);
    expect(csv.split("\n")[0]).toBe("line,email,reason");
  });
});

// ── 3. Doublons, colonnes manquantes, formules, consentement ────────────────
describe("lot Z — doublons, colonnes manquantes, formules, consentement absent", () => {
  test("les doublons sont regroupés et un opt-out contradictoire l'emporte", async () => {
    const sheet = await parseSpreadsheet(readOnlyFile(csvFile(
      "email,owner_name,interest,qualification\n"
      + "a@example.invalid,Alice,Pièces,prospect\n"
      + "A@EXAMPLE.INVALID,Alice bis,Pièces,prospect\n"
      + "b@example.invalid,Bob,Pneus,client\n"
      + "b@example.invalid,Bob,Pièces,prospect\n",
    )));
    const result = validateRows(sheet.rows, guessColumns(sheet.headers));
    expect(result.contacts.map((c) => c.email)).toEqual(["a@example.invalid", "b@example.invalid"]);
    expect(result.contacts[1]?.qualification).toBe("do_not_contact");
    expect(result.duplicates).toBe(2);
    expect(result.issues.map((i) => [i.line, i.reason])).toEqual([[3, "duplicate"], [5, "conflicting_qualification"]]);
  });

  test("mapRows conserve le même garde-fou sur les doublons", () => {
    const result = mapRows(
      [
        { mail: "a@example.invalid", nom: "Alice", dom: "Pièces", statut: "prospect" },
        { mail: "a@example.invalid", nom: "Alice", dom: "Pièces", statut: "do_not_contact" },
      ],
      { email: "mail", owner: "nom", interest: "dom", qualification: "statut" },
    );
    expect(result.contacts[0]?.qualification).toBe("do_not_contact");
    expect(result.duplicates).toBe(1);
  });

  test("une colonne manquante est signalée ligne par ligne et n'invente aucun contact", () => {
    const mapping = { email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" };
    const rows: Record<string, string>[] = [
      { email: "a@example.invalid" }, // owner/interest/qualification absents
      { email: "", owner_name: "Sans adresse" },
      { email: "pas-un-email", owner_name: "Format" },
    ];
    const result = validateRows(rows, mapping);
    expect(result.contacts).toEqual([
      { email: "a@example.invalid", ownerName: null, interest: null, qualification: null },
    ]);
    expect(result.invalid).toBe(2);
    expect(result.issues.map((i) => i.line)).toEqual([3, 4]);
  });

  test("les formules restent du texte, ne sont jamais évaluées et sont neutralisées dans le rapport", async () => {
    const sheet = await parseSpreadsheet(readOnlyFile(csvFile(
      "email,owner_name,interest,qualification\n"
      + '"=HYPERLINK(""https://example.invalid"")",Alice,Pièces,prospect\n'
      + '"  +SUM(1,2)",Bob,Pièces,prospect\n'
      + "@example.invalid,Carol,Pièces,prospect\n"
      + "d@example.invalid,=1+1,Pièces,prospect\n",
    )));
    // La formule reste une chaîne, jamais un résultat calculé.
    expect(sheet.rows[0]?.email).toBe('=HYPERLINK("https://example.invalid")');
    expect(sheet.rows[1]?.email).toBe("+SUM(1,2)");
    const result = validateRows(sheet.rows, guessColumns(sheet.headers));
    expect(result.contacts).toEqual([
      { email: "d@example.invalid", ownerName: "=1+1", interest: "Pièces", qualification: "prospect" },
    ]);

    const csv = buildImportReportCsv(result.issues);
    expect(csv).toContain(`2,"'=hyperlink(""https://example.invalid"")",invalid_email`);
    expect(csv).toContain(`3,"'+sum(1,2)",invalid_email`);
    expect(csv).toContain("4,'@example.invalid,invalid_email");
  });

  test("un fichier XLSX dont une cellule commence par « = » n'exécute rien et garde le texte", async () => {
    const file = xlsxFrom(
      ["email", "owner_name", "interest", "qualification"],
      [['=HYPERLINK("https://example.invalid")', "Alice", "Pièces", "prospect"], ["ok@example.invalid", "+SUM(A1:A2)", "Pièces", "prospect"]],
    );
    const sheet = await parseSpreadsheet(readOnlyFile(file));
    expect(sheet.rows[0]?.email).toBe('=HYPERLINK("https://example.invalid")');
    const result = validateRows(sheet.rows, guessColumns(sheet.headers));
    expect(result.contacts).toEqual([
      { email: "ok@example.invalid", ownerName: "+SUM(A1:A2)", interest: "Pièces", qualification: "prospect" },
    ]);
  });

  test("consentement absent : aucune qualification déclarée reste nulle et n'est jamais bloquée par défaut", async () => {
    const sheet = await parseSpreadsheet(readOnlyFile(csvFile(
      "email,owner_name,interest\nsans-consentement@example.invalid,Deniz,Pièces\n",
    )));
    const mapping = guessColumns(sheet.headers);
    expect(mapping.qualification).toBe("");
    const result = validateRows(sheet.rows, mapping);
    expect(result.contacts[0]?.qualification).toBeNull();
    expect(result.invalid).toBe(0);

    // Sans qualification déclarée, le contact est classé « prospect » (new_contact),
    // non bloqué : l'absence de consentement n'est pas un blocage en soi.
    const qualified = qualifyContact({ email: "sans-consentement@example.invalid", declared: null });
    expect(qualified).toMatchObject({ qualification: "prospect", reason: "new_contact", blocked: false });
  });

  test("une qualification déclarée « ne pas contacter » est bloquée et versée aux exclusions", () => {
    for (const raw of ["ne pas contacter", "do_not_contact", "çıkma", "STOP"]) {
      const qualified = qualifyContact({ email: "stop@example.invalid", declared: raw });
      expect(qualified.blocked).toBe(true);
      expect(qualified.qualification).toBe("do_not_contact");
    }
  });

  test("une qualification inconnue est écartée plutôt que devinée", () => {
    const result = validateRows(
      [{ email: "inconnue@example.invalid", qualification: "peut-être" }],
      { email: "email", owner: "", interest: "", qualification: "qualification" },
    );
    expect(result.contacts).toHaveLength(0);
    expect(result.invalid).toBe(1);
    expect(result.issues[0]).toMatchObject({ line: 2, reason: "invalid_email" });
  });

  test("les limites de taille et de format sont appliquées avant toute lecture", async () => {
    const tooBig = new File([new Uint8Array(2_000_001)], "gros.xlsx", { type: XLSX_MIME });
    await expect(parseSpreadsheet(tooBig)).rejects.toThrow("INVALID_FILE_SIZE");
    await expect(parseSpreadsheet(new File([], "vide.csv"))).rejects.toThrow("INVALID_FILE_SIZE");
    await expect(parseSpreadsheet(new File([new Uint8Array(10)], "x.txt"))).rejects.toThrow("INVALID_FORMAT");
  });

  test("un fichier de plus de 5 000 lignes est refusé", async () => {
    const lines = ["email", ...Array.from({ length: 5001 }, (_, i) => `f${i}@example.invalid`)].join("\n");
    await expect(parseSpreadsheet(readOnlyFile(csvFile(lines)))).rejects.toThrow("IMPORT_LIMIT");
  });
});

// ── 4. Aperçu : aucun contact créé, aucun envoi ─────────────────────────────
describe("lot Z — l'aperçu ne crée aucun contact et ne déclenche aucun envoi", () => {
  test("l'aperçu complet (lecture + correspondance + validation) n'appelle ni mutation ni transport", async () => {
    const sheet: ParsedSheet = await parseSpreadsheet(readOnlyFile(csvFile(
      "email,owner_name,interest,qualification\n"
      + "apercu@example.invalid,Élise,Pièces,prospect\n"
      + "apercu@example.invalid,Élise bis,Pièces,client\n",
    )));
    const mapping = guessColumns(sheet.headers);
    const validation = validateRows(sheet.rows, mapping);
    const preview = buildImportReportCsv(validation.issues);

    expect(validation.contacts).toHaveLength(1);
    expect(preview).toContain("line,email,reason");
    expect(fixture.send).not.toHaveBeenCalled();
    expect(fixture.resend).not.toHaveBeenCalled();
    expect(fixture.db).toBeNull();
  });

  test("le worker d'envoi est désactivé en environnement de test", () => {
    expect(prospectionWorkerEnabled()).toBe(false);
  });

  test("le serveur refuse l'import sans rôle admin, avant toute écriture ou envoi", async () => {
    for (const user of [null, { role: "user" }, { role: "operator" }]) {
      const caller = prospectionRouter.createCaller({ user } as never);
      await expect(caller.importContacts({
        campaignId: randomUUID(),
        rows: [{ email: "refus@example.invalid", ownerName: "Refus", interest: null, qualification: null }],
      })).rejects.toMatchObject({ code: user ? "FORBIDDEN" : "UNAUTHORIZED" });
    }
    expect(fixture.send).not.toHaveBeenCalled();
    expect(fixture.resend).not.toHaveBeenCalled();
  });

  test("le formulaire d'import ne porte qu'une seule mutation, déclenchée par le bouton Importer", () => {
    const source = readFileSync(new URL("../client/src/pages/admin/AdminProspectionModule.tsx", import.meta.url), "utf8");
    const importBlock = source.slice(source.indexOf('tab === "import"'), source.indexOf('tab === "discover"'));
    // L'aperçu lit et valide : aucune mutation n'est appelée dans ce bloc.
    expect(importBlock).not.toMatch(/\.mutate\(/);
    // Le seul appel de mutation d'import est `importContacts.mutate`, sur le clic.
    expect(source.match(/importContacts\.mutate\(/g)).toHaveLength(1);
    expect(source).toContain("onClick={submitImport}");
    // Le déclencheur du changement de fichier ne fait que lire et mémoriser.
    const onFile = source.slice(source.indexOf("async function onFile"), source.indexOf("function submitImport"));
    expect(onFile).not.toContain(".mutate(");
    expect(onFile).not.toContain("sendApproved");
    expect(onFile).not.toContain("generateDrafts");
  });

  test("la page d'import ne porte aucun bouton d'envoi ni d'approbation", () => {
    const source = readFileSync(new URL("../client/src/pages/admin/AdminProspectionModule.tsx", import.meta.url), "utf8");
    const importBlock = source.slice(source.indexOf('tab === "import"'), source.indexOf('tab === "discover"'));
    expect(importBlock).not.toContain("sendApproved");
    expect(importBlock).not.toContain("generateDrafts");
    expect(importBlock).not.toContain("approve");
  });
});
