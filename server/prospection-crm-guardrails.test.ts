import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { qualifyContact } from "./services/prospection-qualification";

const source = readFileSync(new URL("./prospection.ts", import.meta.url), "utf8");

describe("prospection civile — garde-fous CRM et consentement", () => {
  test("le rapprochement client n'expose ni commandes, ni prix, ni inventaire", () => {
    const context = source.slice(source.indexOf("async function loadQualificationContext"), source.indexOf("async function requireCampaign"));
    expect(context).toContain("users.email");
    expect(context).toContain("quoteRequests.email");
    expect(context).not.toMatch(/price|prix|inventoryBalances|orderItems/i);
  });

  test("la validation est humaine et refuse les qualifications bloquantes", () => {
    const block = source.slice(source.indexOf("approve:"), source.indexOf("approve:") + 1200);
    expect(block).toContain("approvedBy: ctx.user.id");
    expect(block).toContain('eq(prospectContacts.status, "drafted")');
    expect(block).toContain('"do_not_contact"');
  });

  test("la désinscription ajoute l'adresse aux exclusions", () => {
    const block = source.slice(source.indexOf("unsubscribe:"), source.indexOf("unsubscribe:") + 900);
    expect(block).toContain("prospectSuppressions");
    expect(block).toContain('qualification: "do_not_contact"');
  });

  test("un contact supprimé, désinscrit ou client n'est jamais envoyable", () => {
    for (const input of [
      { email: "a@example.invalid", suppressed: true },
      { email: "a@example.invalid", unsubscribedAt: new Date() },
      { email: "a@example.invalid", isCustomer: true },
      { email: "a@example.invalid", declared: "do_not_contact" },
    ]) {
      expect(qualifyContact(input).blocked).toBe(true);
    }
  });
});
