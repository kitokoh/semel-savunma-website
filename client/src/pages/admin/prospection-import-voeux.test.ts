/**
 * Lot #180 · Prospection · import d'une liste · fichier exemple pour les vœux
 * et bilan AVANT import.
 *
 * Fichiers FICTIFS uniquement (adresses en `.invalid`), construits en mémoire.
 * Aucun envoi, aucune écriture serveur, aucune dépendance réseau.
 *
 * Couverture : CSV et séparateurs (`,` `;` `sep=;` BOM), doublons, adresses
 * invalides, « ne pas contacter », et la règle « la qualification n'est jamais
 * un consentement ».
 */
import { describe, expect, test } from "vitest";
import { parseSpreadsheet, guessColumns, validateRows } from "./prospection-import";
import {
  VOEUVX_HEADERS,
  VOEUVX_LOCALES,
  buildVoeuxBilan,
  buildVoeuxSampleCsv,
  reviewVoeuxSample,
  voeuxCopy,
  voeuxSampleFileName,
} from "./prospection-import-voeux";

const csvFile = (text: string) => new File([new TextEncoder().encode(text)], voeuxSampleFileName(), { type: "text/csv" });

describe("#180 — fichier exemple pour les vœux", () => {
  test("le CSV exemple porte les en-têtes d'import et des données fictives en .invalid", () => {
    const csv = buildVoeuxSampleCsv();
    expect(csv.split("\n")[0]).toBe(VOEUVX_HEADERS.join(","));
    expect(csv).toContain("@example.invalid");
    expect(csv).not.toMatch(/@(?!example\.invalid)[a-z0-9-]+\.[a-z]{2,}/i);
    expect(voeuxSampleFileName()).toBe("prospection-voeux-modele.csv");
    expect(voeuxSampleFileName()).toMatch(/^[\x20-\x7e]+$/);
  });

  test("le fichier exemple est relu par l'import et couvre doublons, adresses invalides et ne pas contacter", async () => {
    const bilan = await reviewVoeuxSample("fr");
    expect(bilan.rows).toBe(7);
    // 4 contacts retenus : prospect, client, stop, et le conflit fusionné sur son
    // adresse d'origine (marqué « ne pas contacter ») ; le doublon est écarté.
    expect(bilan.kept).toBe(4);
    expect(bilan.duplicates).toBe(2);
    expect(bilan.invalid).toBe(1);
    // Deux adresses marquées « ne pas contacter » : la ligne stop et le conflit.
    expect(bilan.blocked).toBe(2);
    expect(bilan.toVerify).toBe(2);
    expect(bilan.issues.map((issue) => [issue.line, issue.reason])).toEqual([
      [5, "duplicate"],
      [6, "invalid_email"],
      [8, "conflicting_qualification"],
    ]);
    for (const issue of bilan.issues) expect(issue.label.trim()).toBeTruthy();
  });

  test("les séparateurs CSV sont acceptés : virgule, point-virgule, BOM et ligne sep=", async () => {
    const mapping = { email: "email", owner: "owner_name", interest: "interest", qualification: "qualification" };
    const comma = buildVoeuxSampleCsv();
    const semi = comma.replace(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/g, ";");
    const variants = [comma, semi, "\uFEFF" + semi, "sep=;\n" + semi, "\uFEFFsep=,\n" + comma];

    const expected = validateRows((await parseSpreadsheet(csvFile(comma))).rows, mapping);
    for (const variant of variants) {
      const sheet = await parseSpreadsheet(csvFile(variant));
      expect(sheet.headers).toEqual([...VOEUVX_HEADERS]);
      expect(guessColumns(sheet.headers)).toEqual(mapping);
      expect(sheet.rows).toHaveLength(7);
      const result = validateRows(sheet.rows, mapping);
      expect(result.contacts).toEqual(expected.contacts);
      expect(result.issues).toEqual(expected.issues);
      // Le bilan est identique quel que soit le séparateur du fichier.
      const bilan = await reviewVoeuxSample("fr", variant);
      expect([bilan.kept, bilan.blocked, bilan.toVerify, bilan.invalid, bilan.duplicates]).toEqual([4, 2, 2, 1, 2]);
    }
  });

  test("une adresse invalide est écartée avec sa ligne et son motif", async () => {
    const sheet = await parseSpreadsheet(csvFile("email,owner_name,interest,qualification\nok@example.invalid,Ok,Pneus,prospect\npas-une-adresse,Ko,Pneus,prospect\n"));
    const result = validateRows(sheet.rows, guessColumns(sheet.headers));
    expect(result.contacts.map((c) => c.email)).toEqual(["ok@example.invalid"]);
    expect(result.invalid).toBe(1);
    expect(result.issues).toEqual([{ line: 3, email: "pas-une-adresse", reason: "invalid_email" }]);
    const bilan = buildVoeuxBilan(result, "fr");
    expect(bilan.invalid).toBe(1);
    expect(bilan.issues[0]).toMatchObject({ line: 3, reason: "invalid_email" });
  });

  test("un doublon avec qualification différente bloque le contact (« ne pas contacter »)", async () => {
    const sheet = await parseSpreadsheet(csvFile(
      "email,owner_name,interest,qualification\n"
      + "doublon@example.invalid,Un,Roulements,client\n"
      + "DOUBLON@example.invalid,Deux,Roulements,prospect\n",
    ));
    const result = validateRows(sheet.rows, guessColumns(sheet.headers));
    expect(result.contacts).toHaveLength(1);
    expect(result.contacts[0]?.qualification).toBe("do_not_contact");
    expect(result.duplicates).toBe(1);
    expect(result.issues).toEqual([{ line: 3, email: "doublon@example.invalid", reason: "conflicting_qualification" }]);
    const bilan = buildVoeuxBilan(result, "fr");
    expect(bilan.blocked).toBe(1);
    expect(bilan.toVerify).toBe(0);
  });

  test("la qualification n'est jamais un consentement : client et prospect restent à vérifier", async () => {
    const sheet = await parseSpreadsheet(csvFile(
      "email,owner_name,interest,qualification\n"
      + "client@example.invalid,Client,Roulements,client\n"
      + "prospect@example.invalid,Prospect,Roulements,prospect\n"
      + "encours@example.invalid,Encours,Roulements,en cours\n"
      + "sansqualif@example.invalid,SansQualif,Roulements,\n",
    ));
    const result = validateRows(sheet.rows, guessColumns(sheet.headers));
    const bilan = buildVoeuxBilan(result, "fr");
    expect(bilan.kept).toBe(4);
    expect(bilan.blocked).toBe(0);
    expect(bilan.toVerify).toBe(4);
    expect(bilan.consentFromQualification).toBe(false);
    expect(bilan.sendsMail).toBe(false);
    expect(bilan.copy.noConsent.trim()).toBeTruthy();
    // Aucune adresse n'est promue « éligible » par sa qualification.
    expect(bilan.kept - bilan.blocked).toBe(bilan.toVerify);
  });

  test("le bilan avant import ne déclenche aucun envoi et garde la trace des lignes écartées", async () => {
    const bilan = await reviewVoeuxSample("fr");
    expect(bilan.sendsMail).toBe(false);
    expect(bilan.issues).toHaveLength(3);
    expect(bilan.issues.map((i) => i.line)).toEqual([5, 6, 8]);
    expect(bilan.issues.every((i) => typeof i.label === "string" && i.label.length > 0)).toBe(true);
  });
});

describe("#180 — six langues, dont l'arabe", () => {
  test("chaque langue a un jeu de libellés complet", () => {
    expect([...VOEUVX_LOCALES]).toEqual(["fr", "en", "tr", "ar", "ru", "uk"]);
    const seen = new Set<string>();
    for (const locale of VOEUVX_LOCALES) {
      const copy = voeuxCopy(locale);
      for (const value of [copy.title, copy.intro, copy.hint, copy.download, copy.rows, copy.eligible, copy.blocked, copy.invalid, copy.duplicates, copy.toVerify, copy.noConsent, copy.issues, copy.issueInvalidEmail, copy.issueDuplicate, copy.issueConflicting, copy.sampleNote]) {
        expect(typeof value).toBe("string");
        expect(value.trim().length).toBeGreaterThan(0);
      }
      expect(copy.dir).toBe(locale === "ar" ? "rtl" : "ltr");
      seen.add(copy.title);
    }
    // Six titres distincts : aucune langue ne retombe sur le français.
    expect(seen.size).toBe(6);
    expect(voeuxCopy("ar").title).toBe("ملف مثال للتهاني");
  });

  test("le bilan est rendu dans la langue demandée, arabe compris", async () => {
    for (const locale of VOEUVX_LOCALES) {
      const bilan = await reviewVoeuxSample(locale);
      expect(bilan.copy.dir).toBe(locale === "ar" ? "rtl" : "ltr");
      expect(bilan.issues.every((i) => i.label === bilan.copy.issueInvalidEmail || i.label === bilan.copy.issueDuplicate || i.label === bilan.copy.issueConflicting)).toBe(true);
      // Les comptes ne dépendent pas de la langue.
      expect([bilan.kept, bilan.blocked, bilan.toVerify, bilan.invalid, bilan.duplicates]).toEqual([4, 2, 2, 1, 2]);
    }
  });
});
