import { describe, expect, test } from "vitest";
import { istanbulDayStart } from "./prospection";
import { renderProspectionHtml, sanitizeForProvider, templateDraft } from "./services/prospection-draft";
import { guessColumns, mapRows } from "../client/src/pages/admin/prospection-import";

describe("prospection — import", () => {
  test("devine les colonnes e-mail, propriétaire et domaine", () => {
    expect(guessColumns(["Adresse e-mail", "Propriétaire", "Domaine d'intérêt"])).toEqual({
      email: "Adresse e-mail", owner: "Propriétaire", interest: "Domaine d'intérêt", qualification: "",
    });
    expect(guessColumns(["Email", "Company", "Sector"])).toEqual({ email: "Email", owner: "Company", interest: "Sector", qualification: "" });
    expect(guessColumns(["Email", "Nom", "Secteur", "Statut"]).qualification).toBe("Statut");
  });

  test("déduplique et rejette les e-mails invalides", () => {
    const rows = [
      { mail: "A@Example.com", nom: "Alice", dom: "Pièces" },
      { mail: "a@example.com", nom: "Alice bis", dom: "Pièces" },
      { mail: "pas-un-email", nom: "Bob", dom: "X" },
      { mail: "bob@example.org", nom: "", dom: "" },
    ];
    const result = mapRows(rows, { email: "mail", owner: "nom", interest: "dom" });
    expect(result.contacts).toEqual([
      { email: "a@example.com", ownerName: "Alice", interest: "Pièces", qualification: null },
      { email: "bob@example.org", ownerName: null, interest: null, qualification: null },
    ]);
    expect(result.invalid).toBe(1);
    expect(result.duplicates).toBe(1);
  });
});

describe("prospection — rédaction", () => {
  test("le gabarit de repli personnalise propriétaire et domaine", () => {
    const draft = templateDraft({ ownerName: "Alice", interest: "roulements", locale: "fr" });
    expect(draft.provider).toBe("template");
    expect(draft.subject).toContain("roulements");
    expect(draft.body).toContain("Alice");
    expect(draft.body).toContain("roulements");
  });

  test("les identifiants sont retirés avant l'envoi à un fournisseur", () => {
    expect(sanitizeForProvider("Contact alice@example.com via https://example.com")).toBe("Contact via");
  });

  test("le HTML échappe le contenu et ajoute la mention de désinscription", () => {
    const html = renderProspectionHtml("Bonjour <script>alert(1)</script>\n\nSuite", "fr");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("STOP");
    expect(html).toContain('dir="ltr"');
    expect(renderProspectionHtml("مرحبا", "ar")).toContain('dir="rtl"');
  });
});

describe("prospection — garde-fou d'envoi", () => {
  test("sendApproved ne sélectionne que les contacts au statut approved", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync(new URL("./prospection.ts", import.meta.url), "utf8");
    const block = source.slice(source.indexOf("sendApproved:"), source.indexOf("sendApproved:") + 2400);
    expect(block).toContain('eq(prospectContacts.status, "approved")');
    expect(block).not.toContain('"drafted"');
    expect(block).not.toContain('"pending"');
  });
});

describe("prospection — limite quotidienne", () => {
  test("calcule le début du jour calendaire à Istanbul (UTC+3)", () => {
  // 2026-12-25 00:30 à Istanbul = 2026-12-24 21:30 UTC
  expect(istanbulDayStart(new Date("2026-12-24T21:30:00Z")).toISOString()).toBe("2026-12-24T21:00:00.000Z");
  // 2026-12-25 23:59 à Istanbul = 2026-12-25 20:59 UTC
  expect(istanbulDayStart(new Date("2026-12-25T20:59:00Z")).toISOString()).toBe("2026-12-24T21:00:00.000Z");
  // 2026-12-26 00:00 à Istanbul = 2026-12-25 21:00 UTC
  expect(istanbulDayStart(new Date("2026-12-25T21:00:00Z")).toISOString()).toBe("2026-12-25T21:00:00.000Z");
  });
});
